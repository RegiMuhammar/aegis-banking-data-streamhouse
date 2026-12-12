"""Unit tests for Redpanda Schema Registry contracts, active validation, producer headers, and evolution.

Runs fast and offline (without requiring Docker) to verify contract integrity and runtime wiring.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any
from unittest.mock import MagicMock, patch

import pytest
from jsonschema import Draft7Validator

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import schemas
from app.simulator import RAW_TX_SUBJECT, TransactionSimulator
from app.telemetry_bus import TelemetryBus


class _FakeResponse:
    def __init__(self, payload: dict[str, Any] | list[Any], status_code: int = 200) -> None:
        self._payload = payload
        self.status_code = status_code

    def json(self) -> Any:
        return self._payload

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            import requests

            err = requests.HTTPError(f"HTTP {self.status_code}")
            err.response = self  # type: ignore[assignment]
            raise err


def test_all_ten_contracts_are_valid_draft7_json_schemas() -> None:
    assert len(schemas.STREAMHOUSE_SCHEMA_CONTRACTS) == 10
    for subject, schema_dict in schemas.STREAMHOUSE_SCHEMA_CONTRACTS.items():
        Draft7Validator.check_schema(schema_dict)
        assert subject.endswith("-value")
        assert schema_dict["type"] == "object"


def test_raw_transaction_schema_accepts_valid_and_rejects_dlq_payloads() -> None:
    schemas.invalidate_schema_cache()
    registry_body = {
        "subject": RAW_TX_SUBJECT,
        "id": 7,
        "version": 1,
        "schemaType": "JSON",
        "schema": json.dumps(schemas.RAW_TRANSACTION_JSON_SCHEMA_V1),
    }
    valid_event = {
        "tx_id": "tx_1234567890ab",
        "card_id": "card_0001_1",
        "account_id": "acc_0001",
        "merchant_id": "mch_0001",
        "amount": 250000.0,
        "currency": "IDR",
        "channel": "QRIS",
        "tx_city": "Jakarta",
        "tx_country": "ID",
        "tx_lat": -6.2088,
        "tx_lon": 106.8456,
        "device_id": "dev_cust_0001_01",
        "ip_address": "103.40.12.1",
        "event_time": "2026-01-01T12:00:00.000Z",
        "simulation_tag": "NORMAL",
    }
    bad_event = {
        **valid_event,
        "card_id": "",
        "amount": -250000.0,
        "currency": "XXX",
        "channel": "INVALID_CH",
        "tx_lat": 999.0,
    }

    with patch("app.schemas.requests.get", return_value=_FakeResponse(registry_body)):
        ok = schemas.validate_event_against_registry(RAW_TX_SUBJECT, valid_event, raise_on_error=True)
        assert ok["valid"] is True
        assert ok["schema_id"] == 7
        assert ok["schema_version"] == 1
        assert ok["source"] == "redpanda_schema_registry"

        bad = schemas.validate_event_against_registry(RAW_TX_SUBJECT, bad_event, raise_on_error=False)
        assert bad["valid"] is False
        assert bad["schema_id"] == 7
        assert len(bad["errors"]) >= 4

        with pytest.raises(schemas.SchemaValidationError):
            schemas.validate_event_against_registry(RAW_TX_SUBJECT, bad_event, raise_on_error=True)


def test_producer_enforces_schema_and_attaches_registry_headers() -> None:
    schemas.invalidate_schema_cache()
    registry_body = {
        "subject": RAW_TX_SUBJECT,
        "id": 11,
        "version": 1,
        "schemaType": "JSON",
        "schema": json.dumps(schemas.RAW_TRANSACTION_JSON_SCHEMA_V1),
    }

    fake_producer = MagicMock()

    def _fake_produce(topic, key, value, headers=None, callback=None):
        fake_msg = MagicMock()
        fake_msg.topic.return_value = topic
        fake_msg.partition.return_value = 0
        fake_msg.offset.return_value = 42
        if callback:
            callback(None, fake_msg)

    fake_producer.produce.side_effect = _fake_produce

    with (
        patch("app.simulator.Producer", return_value=fake_producer),
        patch("app.schemas.requests.get", return_value=_FakeResponse(registry_body)),
    ):
        sim = TransactionSimulator()
        good_tx = {
            "tx_id": "tx_good_0001",
            "card_id": "card_0001_1",
            "account_id": "acc_0001",
            "merchant_id": "mch_0001",
            "amount": 75000.0,
            "currency": "IDR",
            "channel": "POS",
            "tx_city": "Jakarta",
            "tx_country": "ID",
            "tx_lat": -6.2088,
            "tx_lon": 106.8456,
            "event_time": "2026-01-01T12:00:00.000Z",
        }
        rec = sim._publish(good_tx)
        assert rec["schema_validation"]["valid"] is True
        assert rec["schema_validation"]["schema_id"] == 11

        call_kwargs = fake_producer.produce.call_args.kwargs
        hdrs = dict(call_kwargs["headers"])
        assert hdrs["x-schema-subject"] == RAW_TX_SUBJECT.encode("utf-8")
        assert hdrs["x-schema-id"] == b"11"
        assert hdrs["x-schema-version"] == b"1"
        assert hdrs["x-schema-valid"] == b"true"

        bad_tx = {**good_tx, "amount": -10.0}
        with pytest.raises(schemas.SchemaValidationError):
            sim._publish(bad_tx)

        # DLQ test mode allows publishing contract violation with x-schema-valid=false header
        dlq_rec = sim._publish(bad_tx, allow_contract_violation=True)
        assert dlq_rec["schema_validation"]["valid"] is False
        dlq_hdrs = dict(fake_producer.produce.call_args.kwargs["headers"])
        assert dlq_hdrs["x-schema-valid"] == b"false"
        assert "x-schema-errors" in dlq_hdrs


def test_evolve_registry_schema_checks_backward_compatibility_and_bumps_version() -> None:
    schemas.invalidate_schema_cache()
    subject = "curated.payment.enriched_transactions-value"
    v1_body = {
        "subject": subject,
        "id": 2,
        "version": 1,
        "schemaType": "JSON",
        "schema": json.dumps(schemas.ENRICHED_TRANSACTION_JSON_SCHEMA_V1),
    }

    evolved_schema_holder: dict[str, Any] = {}

    def _fake_get(url: str, timeout: int = 10):
        if evolved_schema_holder:
            return _FakeResponse(
                {
                    "subject": subject,
                    "id": 15,
                    "version": 2,
                    "schemaType": "JSON",
                    "schema": json.dumps(evolved_schema_holder["schema"]),
                }
            )
        return _FakeResponse(v1_body)

    def _fake_post(url: str, headers=None, json=None, timeout: int = 10):
        if "/compatibility/" in url:
            return _FakeResponse({"is_compatible": True})
        evolved_schema_holder["schema"] = __import__("json").loads(json["schema"])
        return _FakeResponse({"id": 15})

    with (
        patch("app.schemas.requests.get", side_effect=_fake_get),
        patch("app.schemas.requests.post", side_effect=_fake_post),
    ):
        res = schemas.evolve_registry_schema_add_column("enriched_transactions", "device_os", "STRING")
        assert res["status"] == "evolved"
        assert res["subject"] == subject
        assert res["version_before"] == 1
        assert res["version_after"] == 2
        assert res["is_compatible"] is True
        assert "device_os" in evolved_schema_holder["schema"]["properties"]
        assert "device_os" not in evolved_schema_holder["schema"]["required"]


def test_evolve_registry_schema_aborts_if_backward_incompatible() -> None:
    schemas.invalidate_schema_cache()
    subject = "curated.payment.enriched_transactions-value"
    v1_body = {
        "subject": subject,
        "id": 2,
        "version": 1,
        "schemaType": "JSON",
        "schema": json.dumps(schemas.ENRICHED_TRANSACTION_JSON_SCHEMA_V1),
    }
    with (
        patch("app.schemas.requests.get", return_value=_FakeResponse(v1_body)),
        patch("app.schemas.requests.post", return_value=_FakeResponse({"is_compatible": False, "messages": ["incompatible"]})),
    ):
        with pytest.raises(ValueError, match="BACKWARD check failed"):
            schemas.evolve_registry_schema_add_column("enriched_transactions", "device_os", "STRING")


def test_telemetry_bus_tracks_schema_validation_stats() -> None:
    bus = TelemetryBus()
    bus._record_schema_validation(
        "raw.payment.transactions",
        {"valid": True, "schema_id": 1, "schema_version": 1},
    )
    bus._record_schema_validation(
        "raw.payment.transactions",
        {"valid": False, "schema_id": 1, "schema_version": 1},
    )
    stats = bus.get_schema_validation_stats()
    assert stats["checked"] == 2
    assert stats["valid"] == 1
    assert stats["invalid"] == 1
    assert stats["by_topic"]["raw.payment.transactions"]["schema_id"] == 1
