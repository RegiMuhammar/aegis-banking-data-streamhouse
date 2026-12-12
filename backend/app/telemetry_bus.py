"""Real-Time Pipeline Flow Telemetry Bus: Redpanda Live Tap + Iceberg Watcher + Async SSE Fan-out."""

from __future__ import annotations

import asyncio
import json
import threading
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from typing import Any, AsyncIterator

from confluent_kafka import Consumer

from .config import get_settings
from .iceberg_service import MANAGED_TABLES, get_table_metadata
from .schemas import validate_event_against_registry

TAP_TOPICS = [
    "cdc.corebanking.cards",
    "cdc.corebanking.accounts",
    "cdc.corebanking.merchants",
    "raw.payment.transactions",
    "curated.payment.enriched_transactions",
    "curated.risk.fraud_alerts",
    "dlq.payment.transactions",
]


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


class TelemetryBus:
    """Captures live Streamhouse stage transitions and broadcasts structured logs to SSE clients."""

    def __init__(self, max_history: int = 250) -> None:
        self._history: deque[dict[str, Any]] = deque(maxlen=max_history)
        self._lock = threading.RLock()
        self._subscribers: list[tuple[asyncio.AbstractEventLoop, asyncio.Queue[dict[str, Any]]]] = []
        self._stop_event = threading.Event()
        self._kafka_thread: threading.Thread | None = None
        self._iceberg_thread: threading.Thread | None = None
        self._last_iceberg_snaps: dict[str, str | None] = {}
        self.stage_counts: dict[str, int] = {
            "OLTP_CDC": 0,
            "REDPANDA": 0,
            "FLINK_ENGINE": 0,
            "CLICKHOUSE_HOT": 0,
            "ICEBERG_COLD": 0,
            "DLQ": 0,
            "COPILOT": 0,
        }
        self.stage_last_seen: dict[str, str | None] = {k: None for k in self.stage_counts}
        self.schema_validation_stats: dict[str, Any] = {
            "checked": 0,
            "valid": 0,
            "invalid": 0,
            "by_topic": {},
        }

    def emit(
        self,
        stage: str,
        level: str,
        title: str,
        detail: str,
        tx_id: str | None = None,
        card_id: str | None = None,
        account_id: str | None = None,
        latency_ms: int | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        event = {
            "id": f"tr_{uuid.uuid4().hex[:10]}",
            "ts": _utc_now(),
            "stage": stage,
            "level": level,
            "tx_id": tx_id,
            "card_id": card_id,
            "account_id": account_id,
            "title": title,
            "detail": detail,
            "latency_ms": latency_ms,
            "metadata": metadata or {},
        }
        with self._lock:
            self._history.append(event)
            if stage in self.stage_counts:
                self.stage_counts[stage] += 1
                self.stage_last_seen[stage] = event["ts"]
            subs = list(self._subscribers)

        for loop, queue in subs:
            try:
                loop.call_soon_threadsafe(self._safe_put, queue, event)
            except RuntimeError:
                pass
        return event

    @staticmethod
    def _safe_put(queue: asyncio.Queue[dict[str, Any]], item: dict[str, Any]) -> None:
        if queue.full():
            try:
                queue.get_nowait()
            except asyncio.QueueEmpty:
                pass
        queue.put_nowait(item)

    def get_snapshot(self, limit: int = 80) -> dict[str, Any]:
        with self._lock:
            events = list(self._history)[-limit:]
            return {
                "stage_counts": dict(self.stage_counts),
                "stage_last_seen": dict(self.stage_last_seen),
                "schema_validation_stats": {
                    "checked": self.schema_validation_stats["checked"],
                    "valid": self.schema_validation_stats["valid"],
                    "invalid": self.schema_validation_stats["invalid"],
                    "by_topic": {k: dict(v) for k, v in self.schema_validation_stats["by_topic"].items()},
                },
                "events": events,
            }

    def get_schema_validation_stats(self) -> dict[str, Any]:
        with self._lock:
            return {
                "checked": self.schema_validation_stats["checked"],
                "valid": self.schema_validation_stats["valid"],
                "invalid": self.schema_validation_stats["invalid"],
                "by_topic": {k: dict(v) for k, v in self.schema_validation_stats["by_topic"].items()},
            }

    def _record_schema_validation(self, topic: str, validation: dict[str, Any]) -> None:
        with self._lock:
            self.schema_validation_stats["checked"] += 1
            if validation.get("valid"):
                self.schema_validation_stats["valid"] += 1
            else:
                self.schema_validation_stats["invalid"] += 1
            topic_stats = self.schema_validation_stats["by_topic"].setdefault(
                topic,
                {"checked": 0, "valid": 0, "invalid": 0, "schema_id": None, "schema_version": None},
            )
            topic_stats["checked"] += 1
            if validation.get("valid"):
                topic_stats["valid"] += 1
            else:
                topic_stats["invalid"] += 1
            if validation.get("schema_id") is not None:
                topic_stats["schema_id"] = validation["schema_id"]
            if validation.get("schema_version") is not None:
                topic_stats["schema_version"] = validation["schema_version"]

    async def subscribe(self) -> AsyncIterator[str]:
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=200)
        with self._lock:
            self._subscribers.append((loop, queue))
            initial = {
                "stage_counts": dict(self.stage_counts),
                "stage_last_seen": dict(self.stage_last_seen),
                "events": list(self._history)[-40:],
            }

        try:
            yield f"event: snapshot\ndata: {json.dumps(initial)}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"event: trace\ndata: {json.dumps(event)}\n\n"
                except asyncio.TimeoutError:
                    yield f"event: heartbeat\ndata: {json.dumps({'ts': _utc_now(), 'stage_counts': self.stage_counts})}\n\n"
        finally:
            with self._lock:
                self._subscribers = [(l, q) for l, q in self._subscribers if q is not queue]

    def start(self) -> None:
        if self._kafka_thread and self._kafka_thread.is_alive():
            return
        self._stop_event.clear()
        self._kafka_thread = threading.Thread(target=self._kafka_tap_loop, name="aegis-telemetry-kafka", daemon=True)
        self._iceberg_thread = threading.Thread(target=self._iceberg_watch_loop, name="aegis-telemetry-iceberg", daemon=True)
        self._kafka_thread.start()
        self._iceberg_thread.start()

    def stop(self) -> None:
        self._stop_event.set()

    def _kafka_tap_loop(self) -> None:
        settings = get_settings()
        consumer = Consumer(
            {
                "bootstrap.servers": settings.kafka_bootstrap_servers,
                "group.id": f"aegis-ui-telemetry-tap-{uuid.uuid4().hex[:6]}",
                "auto.offset.reset": "latest",
                "enable.auto.commit": False,
            }
        )
        consumer.subscribe(TAP_TOPICS)
        try:
            while not self._stop_event.is_set():
                msg = consumer.poll(0.4)
                if msg is None or msg.error():
                    continue
                topic = msg.topic()
                raw_val = msg.value()
                if not raw_val:
                    continue
                try:
                    payload = json.loads(raw_val.decode("utf-8"))
                except Exception:
                    continue
                headers_dict: dict[str, str] = {}
                for k, v in msg.headers() or []:
                    if v is not None:
                        headers_dict[k] = v.decode("utf-8", errors="replace") if isinstance(v, (bytes, bytearray)) else str(v)
                validation = validate_event_against_registry(f"{topic}-value", payload, raise_on_error=False)
                self._record_schema_validation(topic, validation)
                self._handle_kafka_message(
                    topic,
                    msg.partition(),
                    msg.offset(),
                    payload,
                    validation=validation,
                    headers=headers_dict,
                )
        finally:
            consumer.close()

    def _handle_kafka_message(
        self,
        topic: str,
        partition: int,
        offset: int,
        data: dict[str, Any],
        validation: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        schema_meta: dict[str, Any] = {}
        if validation:
            schema_meta = {
                "schema_subject": validation.get("subject"),
                "schema_id": validation.get("schema_id"),
                "schema_version": validation.get("schema_version"),
                "schema_valid": validation.get("valid"),
            }
            if validation.get("errors"):
                schema_meta["schema_errors"] = validation["errors"][:2]
        if headers and "x-schema-id" in headers and schema_meta.get("schema_id") is None:
            schema_meta["schema_id"] = headers["x-schema-id"]

        if topic.startswith("cdc.corebanking."):
            table = topic.split(".")[-1]
            op = data.get("op", "u")
            after = data.get("after") or {}
            entity_id = after.get("card_id") or after.get("account_id") or after.get("merchant_id") or "row"
            status_info = after.get("status") or (f"blacklisted={after.get('is_blacklisted')}" if "is_blacklisted" in after else "")
            limit_info = f"limit={after.get('daily_limit')}" if "daily_limit" in after else ""
            self.emit(
                stage="OLTP_CDC",
                level="INFO",
                title=f"Debezium CDC captured {table} (op={op})",
                detail=f"{entity_id} {status_info} {limit_info} -> {topic} [p{partition}@{offset}]".strip(),
                card_id=after.get("card_id"),
                account_id=after.get("account_id"),
                metadata={"topic": topic, "op": op, "table": table, **schema_meta},
            )

        elif topic == "raw.payment.transactions":
            tag = data.get("simulation_tag", "TX")
            schema_badge = (
                f"schema v{validation['schema_version']} OK"
                if validation and validation.get("valid") and validation.get("schema_version")
                else ("CONTRACT VIOLATION" if validation and not validation.get("valid") else "schema checked")
            )
            self.emit(
                stage="REDPANDA",
                level="WARN" if ("ATTACK" in tag or "DLQ" in tag or (validation and not validation.get("valid"))) else "INFO",
                title=f"Event ingested into Redpanda ({tag} · {schema_badge})",
                detail=(
                    f"{data.get('tx_id')} | {data.get('currency')} {data.get('amount')} "
                    f"@ {data.get('tx_city')} ({data.get('channel')}) [p{partition}@{offset}]"
                ),
                tx_id=data.get("tx_id"),
                card_id=data.get("card_id"),
                account_id=data.get("account_id"),
                metadata={"topic": topic, "partition": partition, "offset": offset, "tag": tag, **schema_meta},
            )

        elif topic == "curated.payment.enriched_transactions":
            flagged = int(data.get("is_flagged", 0)) == 1
            lat = int(data.get("processing_latency_ms", 0))
            self.emit(
                stage="FLINK_ENGINE",
                level="ALERT" if flagged else "INFO",
                title=f"Flink enriched & scored tx (score={data.get('risk_score')}, flagged={flagged})",
                detail=(
                    f"{data.get('customer_name')} | {data.get('merchant_name')} (MCC {data.get('mcc_code')}) | "
                    f"IDR {int(data.get('amount_idr', 0)):,} | card={data.get('card_status')}"
                ),
                tx_id=data.get("tx_id"),
                card_id=data.get("card_id"),
                account_id=data.get("account_id"),
                latency_ms=lat if lat < 60000 else None,
                metadata={"risk_score": data.get("risk_score"), "is_flagged": flagged, **schema_meta},
            )

        elif topic == "curated.risk.fraud_alerts":
            lat = int(data.get("processing_latency_ms", 0))
            self.emit(
                stage="CLICKHOUSE_HOT",
                level="ALERT",
                title=f"HOT ALERT [{data.get('severity')}] {data.get('rule_code')} (score={data.get('risk_score')})",
                detail=f"{data.get('rule_description')} | Materialized to ClickHouse Hot Path",
                tx_id=data.get("tx_id"),
                card_id=data.get("card_id"),
                account_id=data.get("account_id"),
                latency_ms=lat if lat < 60000 else None,
                metadata={
                    "alert_id": data.get("alert_id"),
                    "rule_code": data.get("rule_code"),
                    "severity": data.get("severity"),
                    **schema_meta,
                },
            )

        elif topic == "dlq.payment.transactions":
            self.emit(
                stage="DLQ",
                level="ERROR",
                title=f"Shift-Left DLQ Rejected ({data.get('error_code')})",
                detail=f"{data.get('tx_id')} | {data.get('error_reason')}",
                tx_id=data.get("tx_id"),
                card_id=data.get("card_id"),
                account_id=data.get("account_id"),
                metadata={"error_code": data.get("error_code"), **schema_meta},
            )

    def _iceberg_watch_loop(self) -> None:
        # Initialize baseline snapshot IDs
        for tbl in MANAGED_TABLES:
            try:
                m = get_table_metadata(tbl)
                self._last_iceberg_snaps[tbl] = m.get("current_snapshot_id")
            except Exception:
                self._last_iceberg_snaps[tbl] = None

        while not self._stop_event.is_set():
            self._stop_event.wait(6.0)
            if self._stop_event.is_set():
                break
            for tbl in MANAGED_TABLES:
                try:
                    m = get_table_metadata(tbl)
                    snap = m.get("current_snapshot_id")
                    prev = self._last_iceberg_snaps.get(tbl)
                    if snap and snap != prev:
                        self._last_iceberg_snaps[tbl] = snap
                        latest = m["snapshots"][0] if m.get("snapshots") else {}
                        self.emit(
                            stage="ICEBERG_COLD",
                            level="INFO",
                            title=f"Iceberg Cold Snapshot Committed ({tbl})",
                            detail=(
                                f"snapshot={snap} | +{latest.get('added_records', 0)} records "
                                f"(total={m.get('total_records', 0)}, files={m.get('total_data_files', 0)}) -> MinIO Parquet+ZSTD"
                            ),
                            metadata={"table": tbl, "snapshot_id": snap, "total_records": m.get("total_records", 0)},
                        )
                except Exception:
                    pass
