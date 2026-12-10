"""Shift-Left Data Contracts & Redpanda Schema Registry registration (BACKWARD compatible)."""

from __future__ import annotations

import json
from typing import Any

import requests

from .config import get_settings

# Version 1 Data Contract for raw.payment.transactions
RAW_TRANSACTION_JSON_SCHEMA_V1: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "RawPaymentTransaction",
    "description": "Shift-left payment authorization event contract (v1)",
    "type": "object",
    "required": [
        "tx_id",
        "card_id",
        "account_id",
        "merchant_id",
        "amount",
        "currency",
        "channel",
        "tx_city",
        "tx_country",
        "tx_lat",
        "tx_lon",
        "event_time",
    ],
    "properties": {
        "tx_id": {"type": "string", "minLength": 4},
        "card_id": {"type": "string", "minLength": 4},
        "account_id": {"type": "string", "minLength": 4},
        "merchant_id": {"type": "string", "minLength": 4},
        "amount": {"type": "number", "exclusiveMinimum": 0},
        "currency": {"type": "string", "enum": ["IDR", "SGD", "USD", "MYR", "JPY", "GBP"]},
        "channel": {"type": "string", "enum": ["POS", "ECOM", "QRIS", "ATM", "TRANSFER"]},
        "tx_city": {"type": "string"},
        "tx_country": {"type": "string", "minLength": 2, "maxLength": 4},
        "tx_lat": {"type": "number", "minimum": -90, "maximum": 90},
        "tx_lon": {"type": "number", "minimum": -180, "maximum": 180},
        "device_id": {"type": "string"},
        "ip_address": {"type": "string"},
        "event_time": {"type": "string"},
        "simulation_tag": {"type": "string"},
    },
    "additionalProperties": True,
}


def register_transaction_schema(
    subject: str = "raw.payment.transactions-value",
    schema_dict: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Registers the JSON Schema contract in Redpanda Schema Registry."""
    settings = get_settings()
    schema_obj = schema_dict or RAW_TRANSACTION_JSON_SCHEMA_V1
    url = f"{settings.schema_registry_url}/subjects/{subject}/versions"
    payload = {
        "schemaType": "JSON",
        "schema": json.dumps(schema_obj),
    }
    resp = requests.post(
        url,
        headers={"Content-Type": "application/vnd.schemaregistry.v1+json"},
        json=payload,
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def get_registered_subjects() -> list[str]:
    settings = get_settings()
    resp = requests.get(f"{settings.schema_registry_url}/subjects", timeout=10)
    resp.raise_for_status()
    return resp.json()
