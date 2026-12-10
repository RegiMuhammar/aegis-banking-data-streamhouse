"""End-to-End Phase 1 Verification: Seeder -> Debezium CDC -> Redpanda + Schema Registry + 5 Attacks."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from confluent_kafka import Consumer

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.db import get_table_counts, update_card_status
from app.schemas import get_registered_subjects, register_transaction_schema
from app.seeder import seed_corebanking
from app.simulator import RAW_TX_TOPIC, TransactionSimulator


def consume_sample(topic: str, min_messages: int = 1, timeout_sec: float = 12.0) -> list[dict]:
    settings = get_settings()
    consumer = Consumer(
        {
            "bootstrap.servers": settings.kafka_bootstrap_servers,
            "group.id": f"verify-phase1-{int(time.time() * 1000)}",
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )
    consumer.subscribe([topic])
    collected: list[dict] = []
    deadline = time.time() + timeout_sec
    try:
        while time.time() < deadline and len(collected) < min_messages:
            msg = consumer.poll(0.5)
            if msg is None or msg.error():
                continue
            val = msg.value()
            if val:
                collected.append(json.loads(val.decode("utf-8")))
    finally:
        consumer.close()
    return collected


def main() -> None:
    print("=== PHASE 1 VERIFICATION ===\n")

    # 1. Register Data Contract in Redpanda Schema Registry
    print("[1/5] Registering JSON Schema contract in Redpanda Schema Registry...")
    reg = register_transaction_schema()
    subjects = get_registered_subjects()
    print(f"      Registered Schema ID: {reg} | Active subjects: {subjects}")
    assert "raw.payment.transactions-value" in subjects

    # 2. Seed Core Banking OLTP PostgreSQL
    print("[2/5] Seeding PostgreSQL Core Banking OLTP (50 customers, 40 merchants)...")
    seed_res = seed_corebanking(num_customers=50, num_merchants=40, reset=True)
    counts = get_table_counts()
    print(f"      PostgreSQL Counts: {counts}")
    assert counts["customers"] == 50
    assert counts["accounts"] == 50
    assert counts["cards"] >= 50
    assert counts["merchants"] == 40

    # 3. Verify Debezium CDC Snapshot & Live WAL Capture in Redpanda
    print("[3/5] Waiting for Debezium CDC events in Redpanda...")
    cdc_customers = consume_sample("cdc.corebanking.customers", min_messages=5, timeout_sec=15.0)
    cdc_merchants = consume_sample("cdc.corebanking.merchants", min_messages=5, timeout_sec=15.0)
    print(f"      Captured CDC samples -> customers: {len(cdc_customers)}, merchants: {len(cdc_merchants)}")
    assert len(cdc_customers) >= 5, "Debezium CDC did not emit customer events!"
    assert len(cdc_merchants) >= 5, "Debezium CDC did not emit merchant events!"

    # 4. Mutate a card status in Postgres and verify live CDC UPDATE arrives
    print("[4/5] Testing Live OLTP Mutation -> Debezium CDC (FREEZE card_0001_1)...")
    update_card_status("card_0001_1", "FROZEN")
    time.sleep(1.5)
    cdc_cards = consume_sample("cdc.corebanking.cards", min_messages=100, timeout_sec=6.0)
    frozen_events = [
        e for e in cdc_cards
        if e.get("op") == "u"
        and (e.get("after") or {}).get("card_id") == "card_0001_1"
        and (e.get("after") or {}).get("status") == "FROZEN"
    ]
    print(f"      Total CDC card events read: {len(cdc_cards)} | Live UPDATE(FROZEN) matches: {len(frozen_events)}")
    assert len(frozen_events) >= 1, "Live card FREEZE UPDATE not found in cdc.corebanking.cards!"
    # Restore card_0001_1 to ACTIVE for clean state
    update_card_status("card_0001_1", "ACTIVE")

    # 5. Run Normal Tx + All 5 Attack/DLQ Scenarios into Redpanda
    print("[5/5] Producing Normal Tx + 5 Attack/DLQ Scenarios to raw.payment.transactions...")
    sim = TransactionSimulator()
    sim.emit_normal_transaction(card_id="card_0001_1")
    scenarios = [
        "velocity_attack",
        "impossible_travel",
        "spending_spike",
        "blacklisted_merchant_attack",
        "dlq_bad_payload",
    ]
    total_emitted = 1
    for sc in scenarios:
        res = sim.launch_attack(sc, card_id="card_0002_1" if sc != "dlq_bad_payload" else None)
        total_emitted += res["events_emitted"]
        print(f"      Scenario '{sc:<28}' -> emitted {res['events_emitted']} event(s)")

    raw_msgs = consume_sample(RAW_TX_TOPIC, min_messages=total_emitted, timeout_sec=10.0)
    print(f"      Verified {len(raw_msgs)} messages persisted in Redpanda topic '{RAW_TX_TOPIC}'")
    assert len(raw_msgs) >= total_emitted

    print("\nALL PHASE 1 CHECKS PASSED!")


if __name__ == "__main__":
    main()
