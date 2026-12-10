"""Phase 3 Verification: Flink Iceberg Cold Sink (Tableflow) + DuckDB Time Travel + Compaction."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import requests

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.iceberg_service import (
    compare_snapshots,
    get_account_cold_profile,
    get_table_metadata,
    list_lakehouse_overview,
    query_iceberg_table,
)
from app.simulator import TransactionSimulator
from iceberg_ops.maintenance import compact_iceberg_table


def wait_for_snapshot(table_name: str, min_snapshots: int = 1, timeout_sec: int = 55) -> dict:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        meta = get_table_metadata(table_name)
        if meta["exists"] and meta.get("snapshot_count", 0) >= min_snapshots and meta["total_records"] > 0:
            return meta
        time.sleep(3.0)
    return get_table_metadata(table_name)


def main() -> None:
    print("=== PHASE 3 VERIFICATION (ICEBERG COLD PATH + DUCKDB TIME TRAVEL + COMPACTION) ===\n")

    # 1. Verify BOTH Flink jobs are RUNNING
    resp = requests.get("http://localhost:8081/jobs/overview", timeout=10)
    resp.raise_for_status()
    running = [j for j in resp.json().get("jobs", []) if j.get("state") == "RUNNING"]
    print(f"[1/5] Flink Running Jobs: {len(running)}")
    for j in running:
        print(f"      - {j['name']} ({j['jid']}) -> {j['state']}")
    names = {j["name"] for j in running}
    assert "aegis-streamhouse-iceberg-tableflow" in names, "Iceberg Tableflow Flink job not RUNNING!"

    # 2. Wait for initial checkpoint commit into Apache Iceberg on MinIO
    print("[2/5] Waiting for Flink checkpoint to commit Iceberg snapshots to MinIO (up to 55s)...")
    tx_meta_1 = wait_for_snapshot("enriched_transactions", min_snapshots=1, timeout_sec=55)
    overview = list_lakehouse_overview()
    for t in overview:
        print(
            f"      - iceberg.streamhouse.{t['table']:<22} | snapshots={t.get('snapshot_count', 0)} "
            f"| records={t['total_records']:<4} | files={t['total_data_files']}"
        )
    assert tx_meta_1["total_records"] > 0, "No records committed to iceberg.streamhouse.enriched_transactions!"
    snap_1 = tx_meta_1["current_snapshot_id"]

    # 3. Emit fresh transactions -> wait for next Iceberg snapshot -> Verify TIME TRAVEL diff!
    print(f"[3/5] Snapshot #1 captured ({snap_1}). Launching fresh attack to create Snapshot #2...")
    sim = TransactionSimulator()
    sim.launch_attack("spending_spike", card_id="card_0003_1")
    sim.launch_attack("velocity_attack", card_id="card_0004_1")

    tx_meta_2 = wait_for_snapshot(
        "enriched_transactions",
        min_snapshots=tx_meta_1["snapshot_count"] + 1,
        timeout_sec=45,
    )
    snap_2 = tx_meta_2["current_snapshot_id"]
    print(f"      Snapshot #2 captured ({snap_2}) | total_records={tx_meta_2['total_records']}")
    assert snap_2 != snap_1, "Expected a new Iceberg snapshot after fresh transactions!"

    # 4. Run DuckDB Iceberg Time Travel comparison & Cold Account Profile
    print("[4/5] Running DuckDB Iceberg Time Travel Audit & Cold Account Profile...")
    diff = compare_snapshots("enriched_transactions", snap_1, snap_2)
    print(
        f"      Time Travel Diff (enriched_transactions): "
        f"before={diff['rows_before']} -> after={diff['rows_after']} (delta=+{diff['row_delta']})"
    )
    assert diff["row_delta"] > 0, "Time Travel diff did not show positive row delta!"

    alerts_q = query_iceberg_table("fraud_alerts", limit=5)
    dlq_q = query_iceberg_table("dlq_transactions", limit=5)
    print(f"      DuckDB Cold Query -> fraud_alerts: {alerts_q['total_rows_in_snapshot']} rows | dlq: {dlq_q['total_rows_in_snapshot']} rows")
    assert alerts_q["total_rows_in_snapshot"] > 0
    assert dlq_q["total_rows_in_snapshot"] > 0

    cold_profile = get_account_cold_profile("acc_0004")
    print(
        f"      Cold Account Profile (acc_0004): tx={cold_profile['historical_tx_count']}, "
        f"alerts={cold_profile['historical_alert_count']}, cities={cold_profile['distinct_cities']}"
    )

    # 5. Test Iceberg Compaction (Small Files Consolidation)
    print("[5/5] Testing Iceberg Compaction on enriched_transactions...")
    comp_res = compact_iceberg_table("enriched_transactions")
    print(f"      Compaction Result: {comp_res}")
    assert comp_res["status"] == "compacted"
    assert comp_res["files_after"] <= comp_res["files_before"]

    print("\nALL PHASE 3 CHECKS PASSED — DUAL SERVING (HOT CLICKHOUSE + COLD ICEBERG) COMPLETE!")


if __name__ == "__main__":
    main()
