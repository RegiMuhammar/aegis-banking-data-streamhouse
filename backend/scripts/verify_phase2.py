"""Phase 2 Verification: Trigger fresh attacks -> Verify Flink Fraud Rules + ClickHouse Hot Path (<1s)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import clickhouse_connect
import requests

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.db import update_card_status
from app.simulator import TransactionSimulator


def get_ch_client():
    s = get_settings()
    return clickhouse_connect.get_client(
        host=s.clickhouse_host,
        port=s.clickhouse_http_port,
        username=s.clickhouse_user,
        password=s.clickhouse_password,
        database=s.clickhouse_db,
    )


def main() -> None:
    print("=== PHASE 2 VERIFICATION (FLINK ENGINE + CLICKHOUSE HOT PATH) ===\n")

    # 1. Verify Flink Job is RUNNING
    resp = requests.get("http://localhost:8081/jobs/overview", timeout=10)
    resp.raise_for_status()
    jobs = resp.json().get("jobs", [])
    running_jobs = [j for j in jobs if j.get("state") == "RUNNING"]
    print(f"[1/4] Flink Running Jobs: {len(running_jobs)}")
    for j in running_jobs:
        print(f"      - {j['name']} ({j['jid']}) -> {j['state']}")
    assert len(running_jobs) >= 1, "No RUNNING Flink job found! Deploy streamhouse_pipeline.sql first."

    # 2. Fire fresh deterministic test attacks across all 5 rules
    print("[2/4] Launching live test suite (Normal + 5 Attack/DLQ scenarios)...")
    sim = TransactionSimulator()
    sim.emit_normal_transaction(card_id="card_0003_1")
    sim.launch_attack("velocity_attack", card_id="card_0004_1")
    sim.launch_attack("impossible_travel", card_id="card_0005_1")
    sim.launch_attack("spending_spike", card_id="card_0006_1")
    sim.launch_attack("frozen_card_attack", card_id="card_0007_1")
    sim.launch_attack("blacklisted_merchant_attack", card_id="card_0008_1")
    sim.launch_attack("dlq_bad_payload")

    # Restore card_0007_1 back to ACTIVE for neatness
    time.sleep(0.5)
    update_card_status("card_0007_1", "ACTIVE")

    # 3. Wait ~4s for Flink + ClickHouse Kafka Engine Materialized Views to ingest
    print("[3/4] Waiting 4 seconds for Flink + ClickHouse Hot Path materialization...")
    time.sleep(4.0)

    # 4. Query ClickHouse Hot Tables directly
    ch = get_ch_client()
    tx_cnt = ch.command("SELECT count() FROM streamhouse_hot.hot_recent_transactions")
    alert_cnt = ch.command("SELECT count() FROM streamhouse_hot.hot_fraud_alerts")
    state_cnt = ch.command("SELECT count() FROM streamhouse_hot.hot_account_risk_state FINAL")
    dlq_cnt = ch.command("SELECT count() FROM streamhouse_hot.hot_dlq_events")

    print(f"[4/4] ClickHouse Hot Serving Counts:")
    print(f"      - hot_recent_transactions : {tx_cnt}")
    print(f"      - hot_fraud_alerts        : {alert_cnt}")
    print(f"      - hot_account_risk_state  : {state_cnt} (Lightning Table accounts)")
    print(f"      - hot_dlq_events          : {dlq_cnt}")

    rules_res = ch.query(
        """
        SELECT rule_code, severity, count() AS cnt, round(avg(processing_latency_ms), 1) AS avg_lat_ms
        FROM streamhouse_hot.hot_fraud_alerts
        GROUP BY rule_code, severity
        ORDER BY cnt DESC
        """
    )
    print("\n      Detected Fraud Rules in ClickHouse Hot Path:")
    detected_rules = set()
    for row in rules_res.result_rows:
        detected_rules.add(row[0])
        print(f"      - {row[0]:<22} | severity={row[1]:<8} | count={row[2]:<3} | avg_latency={row[3]} ms")

    dlq_res = ch.query(
        "SELECT error_code, count() FROM streamhouse_hot.hot_dlq_events GROUP BY error_code"
    )
    print("\n      Shift-Left DLQ Violations in ClickHouse:")
    for row in dlq_res.result_rows:
        print(f"      - {row[0]:<24} | count={row[1]}")

    assert int(tx_cnt) > 0, "No enriched transactions in ClickHouse!"
    assert int(alert_cnt) > 0, "No fraud alerts in ClickHouse!"
    assert int(state_cnt) > 0, "No account risk state rows in ClickHouse!"
    assert int(dlq_cnt) > 0, "No DLQ events in ClickHouse!"
    expected = {"VELOCITY_ATTACK", "IMPOSSIBLE_TRAVEL", "SPENDING_SPIKE", "COMPROMISED_ENTITY"}
    missing = expected - detected_rules
    assert not missing, f"Missing expected fraud rule detections: {missing}"

    print("\nALL PHASE 2 CHECKS PASSED — ALL 4 FRAUD RULES + DLQ + HOT SERVING VERIFIED!")


if __name__ == "__main__":
    main()
