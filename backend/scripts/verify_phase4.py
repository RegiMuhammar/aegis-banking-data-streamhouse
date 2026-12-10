"""Phase 4 Verification: FastAPI REST, Live SSE Telemetry Tap, Dual Serving & LangGraph Copilot."""

from __future__ import annotations

import time
import requests

BASE = "http://localhost:8000"


def main() -> None:
    print("=== PHASE 4 VERIFICATION (FASTAPI + TELEMETRY BUS + LANGGRAPH COPILOT) ===\n")

    # 1. Health check
    r = requests.get(f"{BASE}/api/v1/health", timeout=15)
    r.raise_for_status()
    health = r.json()
    print("[1/5] System Health:")
    for svc, info in health["services"].items():
        print(f"      - {svc:<26}: {info.get('status') or info.get('mode')}")
    assert health["status"] == "ok"

    # 2. Core Banking Clickable Tables
    cards = requests.get(f"{BASE}/api/v1/corebanking/cards?limit=5", timeout=10).json()
    merchants = requests.get(f"{BASE}/api/v1/corebanking/merchants?limit=5", timeout=10).json()
    print(f"[2/5] Core Banking Tables -> cards sample: {cards['count']} | merchants sample: {merchants['count']}")
    assert cards["count"] > 0 and merchants["count"] > 0
    target_card = next((c for c in cards["cards"] if c["card_status"] == "ACTIVE"), cards["cards"][0])

    # 3. Trigger live attack via API & verify Telemetry Bus captured full pipeline flow
    print(f"[3/5] Triggering 'impossible_travel' via API on {target_card['card_id']} ({target_card['full_name']})...")
    atk = requests.post(
        f"{BASE}/api/v1/simulate/attack",
        json={"scenario": "impossible_travel", "card_id": target_card["card_id"]},
        timeout=15,
    )
    atk.raise_for_status()
    time.sleep(3.5)

    snap = requests.get(f"{BASE}/api/v1/telemetry/snapshot?limit=30", timeout=10).json()
    print(f"      Live Telemetry Stage Counts: {snap['stage_counts']}")
    assert snap["stage_counts"]["REDPANDA"] > 0, "Telemetry tap missed Redpanda event!"
    assert snap["stage_counts"]["FLINK_ENGINE"] > 0, "Telemetry tap missed Flink enriched event!"
    assert snap["stage_counts"]["CLICKHOUSE_HOT"] > 0, "Telemetry tap missed Hot Alert event!"

    # 4. Dual Serving endpoints (Hot Alerts + Cold Overview)
    alerts = requests.get(f"{BASE}/api/v1/hot/alerts?limit=5", timeout=10).json()
    cold = requests.get(f"{BASE}/api/v1/cold/overview", timeout=10).json()
    print(f"[4/5] Dual Serving -> Hot alerts returned: {alerts['count']} | Cold Iceberg tables: {len(cold['tables'])}")
    assert alerts["count"] > 0 and len(cold["tables"]) == 3

    # 5. LangGraph AI Fraud Investigation Copilot (4-Node Hot + Cold + Fallback/Groq)
    top_alert = alerts["alerts"][0]
    print(f"[5/5] Running LangGraph AI Copilot on alert {top_alert['alert_id']} ({top_alert['rule_code']})...")
    inv = requests.post(
        f"{BASE}/api/v1/copilot/investigate",
        json={"alert_id": top_alert["alert_id"]},
        timeout=30,
    )
    inv.raise_for_status()
    res = inv.json()
    print(f"      Mode    : {res['synthesis_mode']} ({res['model_used']})")
    print(f"      Verdict : {res['report']['verdict']} | Action: {res['report']['recommended_action']}")
    print(f"      Nodes   : {[n['node'] for n in res['agent_trace']]}")
    assert len(res["agent_trace"]) == 4
    assert res["report"]["verdict"]

    print("\nALL PHASE 4 CHECKS PASSED!")


if __name__ == "__main__":
    main()
