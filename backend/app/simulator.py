"""Payment Transaction Generator & 5 Deterministic Fraud/DLQ Attack Simulator."""

from __future__ import annotations

import json
import math
import random
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from confluent_kafka import Producer

from .config import get_settings
from .db import (
    get_card_context,
    get_merchant,
    list_cards_with_context,
    list_merchants,
    set_merchant_blacklist,
    update_card_status,
)
from .reference_data import get_reference_data
from .schemas import validate_event_against_registry

RAW_TX_TOPIC = "raw.payment.transactions"
RAW_TX_SUBJECT = f"{RAW_TX_TOPIC}-value"
CHANNELS = ["QRIS", "POS", "ECOM", "ATM", "TRANSFER"]
PHYSICAL_CHANNELS = ["POS", "ATM", "QRIS"]


def utc_now_iso(offset_seconds: float = 0.0) -> str:
    dt = datetime.now(timezone.utc) + timedelta(seconds=offset_seconds)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


class TransactionSimulator:
    """Publishes realistic payment authorization events & targeted attack scenarios to Redpanda."""

    def __init__(self, on_event_emitted: Callable[[dict[str, Any]], None] | None = None) -> None:
        self.settings = get_settings()
        self.ref = get_reference_data()
        self.on_event_emitted = on_event_emitted
        self._producer = Producer(
            {
                "bootstrap.servers": self.settings.kafka_bootstrap_servers,
                "client.id": "aegis-payment-simulator",
                "acks": "all",
                "linger.ms": 5,
            }
        )
        self._bg_thread: threading.Thread | None = None
        self._stop_event = threading.Event()
        self.tps: float = 1.5
        self.dlq_ratio: float = 0.02
        self.total_sent: int = 0
        self.last_event_at: str | None = None

    @property
    def is_running(self) -> bool:
        return self._bg_thread is not None and self._bg_thread.is_alive()

    def _publish(
        self,
        event: dict[str, Any],
        key: str | None = None,
        allow_contract_violation: bool = False,
    ) -> dict[str, Any]:
        validation = validate_event_against_registry(
            RAW_TX_SUBJECT,
            event,
            raise_on_error=not allow_contract_violation,
        )
        tx_key = key if key is not None else str(event.get("card_id") or event.get("tx_id") or "unknown")
        headers: list[tuple[str, bytes]] = [
            ("x-schema-subject", RAW_TX_SUBJECT.encode("utf-8")),
            ("x-schema-source", str(validation["source"]).encode("utf-8")),
            ("x-schema-valid", b"true" if validation["valid"] else b"false"),
        ]
        if validation.get("schema_id") is not None:
            headers.append(("x-schema-id", str(validation["schema_id"]).encode("utf-8")))
        if validation.get("schema_version") is not None:
            headers.append(("x-schema-version", str(validation["schema_version"]).encode("utf-8")))
        if validation.get("errors"):
            headers.append(("x-schema-errors", "; ".join(validation["errors"][:3]).encode("utf-8")))

        meta: dict[str, Any] = {}

        def _cb(err: Any, msg: Any) -> None:
            if err is not None:
                meta["error"] = str(err)
            else:
                meta["topic"] = msg.topic()
                meta["partition"] = msg.partition()
                meta["offset"] = msg.offset()

        self._producer.produce(
            topic=RAW_TX_TOPIC,
            key=tx_key.encode("utf-8"),
            value=json.dumps(event).encode("utf-8"),
            headers=headers,
            callback=_cb,
        )
        self._producer.flush(timeout=5.0)
        if "error" in meta:
            raise RuntimeError(f"Kafka publish error: {meta['error']}")

        self.total_sent += 1
        self.last_event_at = utc_now_iso()
        record = {"event": event, "kafka": meta, "schema_validation": validation}
        if self.on_event_emitted:
            self.on_event_emitted(record)
        return record

    def _pick_active_card(self, card_id: str | None = None) -> dict[str, Any]:
        if card_id:
            ctx = get_card_context(card_id)
            if not ctx:
                raise ValueError(f"Card not found: {card_id}")
            return ctx
        cards = [c for c in list_cards_with_context(limit=100) if c["card_status"] == "ACTIVE" and c["account_status"] == "ACTIVE"]
        if not cards:
            raise RuntimeError("No active cards in PostgreSQL. Run Core Banking seeder first.")
        return random.choice(cards)

    def _pick_merchant(
        self,
        merchant_id: str | None = None,
        city: str | None = None,
        international: bool = False,
        blacklisted: bool | None = None,
    ) -> dict[str, Any]:
        if merchant_id:
            m = get_merchant(merchant_id)
            if not m:
                raise ValueError(f"Merchant not found: {merchant_id}")
            return m
        merchants = list_merchants(limit=100)
        if not merchants:
            raise RuntimeError("No merchants in PostgreSQL. Run Core Banking seeder first.")

        filtered = merchants
        if blacklisted is not None:
            filtered = [m for m in filtered if bool(m["is_blacklisted"]) == blacklisted]
        if international:
            filtered = [m for m in filtered if m["country"] != "ID"]
        elif city:
            same_city = [m for m in filtered if m["city"] == city]
            if same_city:
                filtered = same_city
        return random.choice(filtered or merchants)

    def build_normal_tx(self, card: dict[str, Any], merchant: dict[str, Any], tag: str = "NORMAL") -> dict[str, Any]:
        avg = float(card["avg_tx_amount_30d"])
        # Realistic log-normal spend centered below avg_tx_amount_30d
        raw_amount = avg * math.exp(random.gauss(-0.3, 0.45))
        amount_idr = max(15_000.0, min(raw_amount, float(card["daily_limit"]) * 0.45))
        amount_idr = round(amount_idr, -3)

        city_meta = self.ref.city_by_name.get(merchant["city"])
        currency = city_meta["currency"] if city_meta else "IDR"
        fx = self.ref.fx_to_idr.get(currency, 1.0)
        amount = round(amount_idr / fx, 2) if currency != "IDR" else amount_idr

        return {
            "tx_id": f"tx_{uuid.uuid4().hex[:12]}",
            "card_id": card["card_id"],
            "account_id": card["account_id"],
            "merchant_id": merchant["merchant_id"],
            "amount": amount,
            "currency": currency,
            "channel": random.choice(CHANNELS),
            "tx_city": merchant["city"],
            "tx_country": merchant["country"],
            "tx_lat": float(merchant["lat"]),
            "tx_lon": float(merchant["lon"]),
            "device_id": f"dev_{card['customer_id']}_01",
            "ip_address": f"103.{random.randint(10, 220)}.{random.randint(1, 254)}.{random.randint(1, 254)}",
            "event_time": utc_now_iso(),
            "simulation_tag": tag,
        }

    def emit_normal_transaction(self, card_id: str | None = None) -> dict[str, Any]:
        card = self._pick_active_card(card_id)
        merchant = self._pick_merchant(city=card["home_city"], blacklisted=False)
        tx = self.build_normal_tx(card, merchant, tag="NORMAL")
        return self._publish(tx)

    def launch_attack(
        self,
        scenario: str,
        card_id: str | None = None,
        merchant_id: str | None = None,
    ) -> dict[str, Any]:
        """Executes one of the 5 deterministic banking fraud / governance scenarios."""
        scenario = scenario.lower().strip()
        emitted: list[dict[str, Any]] = []
        cdc_actions: list[dict[str, Any]] = []

        if scenario == "velocity_attack":
            card = self._pick_active_card(card_id)
            merchants = list_merchants(limit=50)
            clean_merchants = [m for m in merchants if not m["is_blacklisted"] and m["country"] == "ID"] or merchants
            # 3 rapid micro card-testing probes + 3 escalating charges within ~1 second
            probe_amounts = [15_000.0, 20_000.0, 25_000.0, 450_000.0, 1_250_000.0, 2_800_000.0]
            for i, amt in enumerate(probe_amounts):
                m = clean_merchants[i % len(clean_merchants)]
                tx = self.build_normal_tx(card, m, tag="ATTACK_VELOCITY")
                tx["amount"] = amt
                tx["currency"] = "IDR"
                tx["channel"] = "ECOM"
                tx["event_time"] = utc_now_iso(offset_seconds=i * 0.15)
                emitted.append(self._publish(tx))
                time.sleep(0.15)

        elif scenario == "impossible_travel":
            card = self._pick_active_card(card_id)
            domestic_m = self._pick_merchant(city=card["home_city"], blacklisted=False)
            intl_m = self._pick_merchant(merchant_id=merchant_id, international=True, blacklisted=False)

            tx1 = self.build_normal_tx(card, domestic_m, tag="ATTACK_IMPOSSIBLE_TRAVEL_LEG1")
            tx1["channel"] = "POS"
            tx1["amount"] = 185_000.0
            tx1["currency"] = "IDR"
            tx1["event_time"] = utc_now_iso()
            emitted.append(self._publish(tx1))

            time.sleep(0.6)

            tx2 = self.build_normal_tx(card, intl_m, tag="ATTACK_IMPOSSIBLE_TRAVEL_LEG2")
            tx2["channel"] = "POS"
            tx2["event_time"] = utc_now_iso(offset_seconds=1.0)
            emitted.append(self._publish(tx2))

        elif scenario == "spending_spike":
            card = self._pick_active_card(card_id)
            merchant = self._pick_merchant(merchant_id=merchant_id, city=card["home_city"], blacklisted=False)
            spike_idr = max(
                float(card["daily_limit"]) * 1.35,
                float(card["avg_tx_amount_30d"]) * 5.0,
                3_500_000.0,
            )
            tx = self.build_normal_tx(card, merchant, tag="ATTACK_SPENDING_SPIKE")
            tx["amount"] = round(spike_idr, -4)
            tx["currency"] = "IDR"
            tx["channel"] = "TRANSFER"
            emitted.append(self._publish(tx))

        elif scenario == "frozen_card_attack":
            card = self._pick_active_card(card_id)
            if card["card_status"] == "ACTIVE":
                updated = update_card_status(card["card_id"], "FROZEN")
                cdc_actions.append({"table": "cards", "card_id": card["card_id"], "new_status": "FROZEN", "row": str(updated["card_id"])})
                time.sleep(2.0)  # Allow Debezium WAL CDC + Flink temporal join watermark to commit
            merchant = self._pick_merchant(merchant_id=merchant_id, city=card["home_city"], blacklisted=False)
            tx = self.build_normal_tx(card, merchant, tag="ATTACK_FROZEN_CARD")
            tx["amount"] = 1_750_000.0
            tx["currency"] = "IDR"
            emitted.append(self._publish(tx))

        elif scenario == "blacklisted_merchant_attack":
            card = self._pick_active_card(card_id)
            if merchant_id:
                merchant = self._pick_merchant(merchant_id=merchant_id)
                if not merchant["is_blacklisted"]:
                    set_merchant_blacklist(merchant["merchant_id"], True)
                    cdc_actions.append({"table": "merchants", "merchant_id": merchant["merchant_id"], "is_blacklisted": True})
                    time.sleep(2.0)
            else:
                merchant = self._pick_merchant(blacklisted=True)
            tx = self.build_normal_tx(card, merchant, tag="ATTACK_BLACKLISTED_MERCHANT")
            tx["amount"] = 4_200_000.0
            tx["currency"] = "IDR"
            tx["channel"] = "ECOM"
            emitted.append(self._publish(tx))

        elif scenario == "dlq_bad_payload":
            bad_1 = {
                "tx_id": f"tx_bad_{uuid.uuid4().hex[:8]}",
                "card_id": card_id or "card_0001_1",
                "account_id": "acc_0001",
                "merchant_id": "mch_0001",
                "amount": -250000.0,
                "currency": "XXX",
                "channel": "INVALID_CH",
                "tx_city": "Unknown",
                "tx_country": "XX",
                "tx_lat": 999.0,
                "tx_lon": 999.0,
                "device_id": "corrupt_device",
                "ip_address": "0.0.0.0",
                "event_time": utc_now_iso(),
                "simulation_tag": "DLQ_CONTRACT_VIOLATION_NEGATIVE_AMOUNT",
            }
            bad_2 = {
                "tx_id": f"tx_bad_{uuid.uuid4().hex[:8]}",
                "card_id": "",
                "account_id": "",
                "merchant_id": "mch_0001",
                "amount": 50000.0,
                "currency": "IDR",
                "channel": "POS",
                "tx_city": "Jakarta",
                "tx_country": "ID",
                "tx_lat": -6.2088,
                "tx_lon": 106.8456,
                "device_id": "missing_card_device",
                "ip_address": "10.0.0.1",
                "event_time": utc_now_iso(),
                "simulation_tag": "DLQ_CONTRACT_VIOLATION_MISSING_CARD",
            }
            emitted.append(self._publish(bad_1, key=bad_1["tx_id"], allow_contract_violation=True))
            emitted.append(self._publish(bad_2, key=bad_2["tx_id"], allow_contract_violation=True))

        else:
            raise ValueError(
                f"Unknown scenario '{scenario}'. Valid scenarios: "
                "velocity_attack, impossible_travel, spending_spike, "
                "frozen_card_attack, blacklisted_merchant_attack, dlq_bad_payload"
            )

        return {
            "scenario": scenario,
            "events_emitted": len(emitted),
            "cdc_actions": cdc_actions,
            "events": emitted,
        }

    def start_background(self, tps: float = 1.5, dlq_ratio: float = 0.02) -> dict[str, Any]:
        self.tps = max(0.2, min(tps, 20.0))
        self.dlq_ratio = max(0.0, min(dlq_ratio, 0.5))
        if self.is_running:
            return {"status": "already_running", "tps": self.tps, "dlq_ratio": self.dlq_ratio}
        self._stop_event.clear()

        def _loop() -> None:
            while not self._stop_event.is_set():
                try:
                    if random.random() < self.dlq_ratio:
                        self.launch_attack("dlq_bad_payload")
                    else:
                        self.emit_normal_transaction()
                except Exception:
                    pass
                self._stop_event.wait(1.0 / max(self.tps, 0.2))

        self._bg_thread = threading.Thread(target=_loop, name="aegis-tx-generator", daemon=True)
        self._bg_thread.start()
        return {"status": "started", "tps": self.tps, "dlq_ratio": self.dlq_ratio}

    def stop_background(self) -> dict[str, Any]:
        self._stop_event.set()
        if self._bg_thread and self._bg_thread.is_alive():
            self._bg_thread.join(timeout=3.0)
        return {"status": "stopped", "total_sent": self.total_sent}
