"""End-to-End Integration Test Suite for Aegis Banking Data Streamhouse.

Verifies the live running stack:
  PostgreSQL OLTP -> Debezium CDC -> Redpanda (Schema Registry) ->
  Apache Flink (4 Fraud Rules + DLQ) -> Dual Serving (ClickHouse Hot + Iceberg Cold) ->
  FastAPI + LangGraph AI Fraud Investigation Copilot.
"""

from __future__ import annotations

import time
import httpx
import pytest

API_BASE = "http://localhost:8000"


@pytest.fixture(scope="module")
def client() -> httpx.Client:
    with httpx.Client(base_url=API_BASE, timeout=30.0) as c:
        yield c


def test_system_health_all_subsystems(client: httpx.Client) -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"

    svcs = data["services"]
    assert svcs["postgres"]["status"] == "healthy"
    assert svcs["redpanda_schema_registry"]["status"] == "healthy"
    assert svcs["redpanda_schema_registry"]["compatibility"] == "BACKWARD"
    expected_subjects = {
        "raw.payment.transactions-value",
        "curated.payment.enriched_transactions-value",
        "curated.risk.fraud_alerts-value",
        "curated.risk.account_live_state-value",
        "dlq.payment.transactions-value",
        "cdc.corebanking.customers-value",
        "cdc.corebanking.accounts-value",
        "cdc.corebanking.cards-value",
        "cdc.corebanking.merchants-value",
        "cdc.corebanking.fraud_case_actions-value",
    }
    assert expected_subjects.issubset(set(svcs["redpanda_schema_registry"]["subjects"]))
    assert svcs["flink"]["status"] == "healthy"
    running_names = {j["name"] for j in svcs["flink"]["running_jobs"]}
    assert "aegis-streamhouse-fraud-engine" in running_names
    assert "aegis-streamhouse-iceberg-tableflow" in running_names
    assert svcs["clickhouse_hot"]["status"] == "healthy"
    assert svcs["iceberg_cold"]["status"] == "healthy"


def test_schema_registry_validation_and_compatibility_endpoints(client: httpx.Client) -> None:
    list_resp = client.get("/api/v1/schemas")
    assert list_resp.status_code == 200
    body = list_resp.json()
    assert body["compatibility"] == "BACKWARD"
    assert body["subject_count"] >= 10

    # Valid payload passes live Schema Registry validation
    valid_payload = {
        "tx_id": "tx_valid_0001",
        "card_id": "card_0001_1",
        "account_id": "acc_0001",
        "merchant_id": "mch_0001",
        "amount": 125000.0,
        "currency": "IDR",
        "channel": "QRIS",
        "tx_city": "Jakarta",
        "tx_country": "ID",
        "tx_lat": -6.2088,
        "tx_lon": 106.8456,
        "event_time": "2026-01-01T10:00:00.000Z",
    }
    val_ok = client.post(
        "/api/v1/schemas/validate",
        json={"subject": "raw.payment.transactions-value", "payload": valid_payload},
    )
    assert val_ok.status_code == 200
    assert val_ok.json()["valid"] is True
    assert val_ok.json()["source"] == "redpanda_schema_registry"

    # Corrupt payload fails validation with explicit errors
    bad_payload = {**valid_payload, "amount": -500.0, "currency": "XXX"}
    val_bad = client.post(
        "/api/v1/schemas/validate",
        json={"subject": "raw.payment.transactions-value", "payload": bad_payload},
    )
    assert val_bad.status_code == 200
    assert val_bad.json()["valid"] is False
    assert len(val_bad.json()["errors"]) >= 2

    # Breaking schema change must be rejected by BACKWARD compatibility check
    compat_bad = client.post(
        "/api/v1/schemas/check-compatibility",
        json={
            "subject": "raw.payment.transactions-value",
            "schema": {
                "$schema": "http://json-schema.org/draft-07/schema#",
                "type": "object",
                "required": ["tx_id", "amount"],
                "properties": {"tx_id": {"type": "string"}, "amount": {"type": "string"}},
            },
        },
    )
    assert compat_bad.status_code == 200
    assert compat_bad.json()["is_compatible"] is False


def test_corebanking_oltp_and_iso_reference_data(client: httpx.Client) -> None:
    cards = client.get("/api/v1/corebanking/cards?limit=20").json()
    merchants = client.get("/api/v1/corebanking/merchants?limit=40").json()

    assert cards["count"] >= 20
    assert merchants["count"] >= 30
    # Verify real ISO 18245 MCC codes and high-risk tier tagging exist
    mccs = {m["mcc_code"] for m in merchants["merchants"]}
    assert len(mccs) >= 5
    assert any(m["mcc_risk_tier"] == "HIGH" for m in merchants["merchants"])
    assert any(m["is_blacklisted"] for m in merchants["merchants"])


def test_live_cdc_frozen_card_triggers_compromised_entity(client: httpx.Client) -> None:
    cards = client.get("/api/v1/corebanking/cards?limit=30").json()["cards"]
    target = next(c for c in cards if c["card_status"] == "ACTIVE" and c["account_status"] == "ACTIVE")
    card_id = target["card_id"]

    try:
        # Launches frozen_card_attack: freezes card in Postgres WAL -> Debezium CDC -> Flink -> ClickHouse Hot
        atk = client.post(
            "/api/v1/simulate/attack",
            json={"scenario": "frozen_card_attack", "card_id": card_id},
        )
        assert atk.status_code == 200
        tx_id = atk.json()["events"][0]["event"]["tx_id"]

        # Wait up to 8s for Flink + ClickHouse Hot materialization
        found = None
        for _ in range(16):
            alerts = client.get("/api/v1/hot/alerts?limit=30&rule_code=COMPROMISED_ENTITY").json()["alerts"]
            found = next((a for a in alerts if a["tx_id"] == tx_id), None)
            if found:
                break
            time.sleep(0.5)

        assert found is not None, f"COMPROMISED_ENTITY alert not detected for live CDC frozen tx {tx_id}"
        assert found["severity"] == "CRITICAL"
        assert found["risk_score"] >= 85
    finally:
        # Restore card back to ACTIVE so test leaves clean state
        client.post(f"/api/v1/corebanking/cards/{card_id}/status", json={"status": "ACTIVE"})


def test_shift_left_dlq_contract_isolation(client: httpx.Client) -> None:
    before_cnt = client.get("/api/v1/hot/overview").json()["dlq_events"]
    res = client.post("/api/v1/simulate/attack", json={"scenario": "dlq_bad_payload"})
    assert res.status_code == 200
    assert res.json()["events_emitted"] == 2

    after_cnt = before_cnt
    for _ in range(12):
        after_cnt = client.get("/api/v1/hot/overview").json()["dlq_events"]
        if after_cnt >= before_cnt + 2:
            break
        time.sleep(0.5)

    assert after_cnt >= before_cnt + 2, "Expected at least 2 new Shift-Left DLQ records in ClickHouse"


def test_all_four_stateful_fraud_rules_detected_in_hot_serving(client: httpx.Client) -> None:
    overview = client.get("/api/v1/hot/overview").json()
    detected_rules = {r["rule_code"] for r in overview["rule_breakdown"]}
    expected = {"VELOCITY_ATTACK", "IMPOSSIBLE_TRAVEL", "SPENDING_SPIKE", "COMPROMISED_ENTITY"}
    missing = expected - detected_rules
    assert not missing, f"Missing detected fraud rules in ClickHouse Hot Path: {missing}"


def test_cold_iceberg_lakehouse_and_duckdb_time_travel(client: httpx.Client) -> None:
    overview = client.get("/api/v1/cold/overview").json()
    tables = {t["table"]: t for t in overview["tables"]}
    assert set(tables.keys()) == {"enriched_transactions", "fraud_alerts", "dlq_transactions"}

    tx_tbl = tables["enriched_transactions"]
    assert tx_tbl["exists"] is True
    assert tx_tbl["total_records"] > 0
    assert tx_tbl["snapshot_count"] >= 2

    snaps = tx_tbl["snapshots"]
    newest = snaps[0]["snapshot_id"]
    oldest = snaps[-1]["snapshot_id"]

    diff = client.get(
        f"/api/v1/cold/time-travel/enriched_transactions?snapshot_from={oldest}&snapshot_to={newest}"
    )
    assert diff.status_code == 200
    diff_data = diff.json()
    assert diff_data["rows_after"] >= diff_data["rows_before"]
    assert diff_data["rows_after"] == tx_tbl["total_records"]


def test_langgraph_copilot_fuses_hot_and_cold_context(client: httpx.Client) -> None:
    alerts = client.get("/api/v1/hot/alerts?limit=5").json()["alerts"]
    assert len(alerts) > 0
    target_alert = alerts[0]

    resp = client.post("/api/v1/copilot/investigate", json={"alert_id": target_alert["alert_id"]})
    assert resp.status_code == 200
    body = resp.json()

    nodes = [step["node"] for step in body["agent_trace"]]
    assert nodes == [
        "fetch_hot_context",
        "fetch_cold_context",
        "evaluate_risk_policy",
        "groq_synthesis",
    ]
    assert body["hot_context_summary"]["live_risk_state"] is not None
    assert body["cold_context_summary"]["source"] == "apache_iceberg_cold_lakehouse"
    assert body["report"]["verdict"]
    assert body["report"]["recommended_action"] in {
        "BLOCK_CARD",
        "FREEZE_ACCOUNT",
        "ESCALATE",
        "UNDER_REVIEW",
        "FALSE_POSITIVE",
    }
