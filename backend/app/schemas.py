"""Shift-Left Data Contracts & Redpanda Schema Registry integration (BACKWARD compatible).

Provides:
  - Complete JSON Schema (Draft-07) data contracts for all 10 Streamhouse & Debezium CDC topics
  - Idempotent registration and BACKWARD compatibility enforcement in Redpanda Schema Registry
  - TTL-cached live schema fetching + active Draft7Validator payload validation
  - Compatibility-checked online schema evolution (synchronized with Iceberg Cold + ClickHouse Hot)
"""

from __future__ import annotations

import copy
import json
import threading
import time
from typing import Any

import requests
from jsonschema import Draft7Validator

from .config import get_settings

SCHEMA_REGISTRY_CONTENT_TYPE = "application/vnd.schemaregistry.v1+json"
SCHEMA_CACHE_TTL_SEC = 60.0

# -----------------------------------------------------------------------------
# 1. Raw Payment Authorization Event Contract (Shift-Left Input)
# -----------------------------------------------------------------------------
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
        "tx_city": {"type": "string", "minLength": 1},
        "tx_country": {"type": "string", "minLength": 2, "maxLength": 4},
        "tx_lat": {"type": "number", "minimum": -90, "maximum": 90},
        "tx_lon": {"type": "number", "minimum": -180, "maximum": 180},
        "device_id": {"type": ["string", "null"]},
        "ip_address": {"type": ["string", "null"]},
        "event_time": {"type": "string", "minLength": 10},
        "simulation_tag": {"type": ["string", "null"]},
    },
    "additionalProperties": True,
}

# -----------------------------------------------------------------------------
# 2. Curated Streamhouse Output Contracts (Flink -> ClickHouse Hot & Iceberg Cold)
# -----------------------------------------------------------------------------
ENRICHED_TRANSACTION_JSON_SCHEMA_V1: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "CuratedEnrichedTransaction",
    "description": "Flink CDC-enriched and risk-scored payment transaction contract (v1)",
    "type": "object",
    "required": [
        "tx_id",
        "card_id",
        "account_id",
        "customer_id",
        "customer_name",
        "kyc_tier",
        "merchant_id",
        "merchant_name",
        "mcc_code",
        "mcc_risk_tier",
        "amount",
        "amount_idr",
        "currency",
        "channel",
        "tx_city",
        "tx_country",
        "tx_lat",
        "tx_lon",
        "card_status",
        "account_status",
        "daily_limit",
        "avg_tx_amount_30d",
        "merchant_blacklisted",
        "is_flagged",
        "risk_score",
        "event_time",
        "processed_at",
        "processing_latency_ms",
    ],
    "properties": {
        "tx_id": {"type": "string", "minLength": 4},
        "card_id": {"type": "string", "minLength": 4},
        "account_id": {"type": "string", "minLength": 4},
        "customer_id": {"type": "string"},
        "customer_name": {"type": "string"},
        "kyc_tier": {"type": "string", "enum": ["BASIC", "VERIFIED", "PRIORITY"]},
        "merchant_id": {"type": "string", "minLength": 4},
        "merchant_name": {"type": "string"},
        "mcc_code": {"type": "string"},
        "mcc_risk_tier": {"type": "string", "enum": ["STANDARD", "HIGH"]},
        "amount": {"type": "number", "exclusiveMinimum": 0},
        "amount_idr": {"type": "number", "exclusiveMinimum": 0},
        "currency": {"type": "string", "enum": ["IDR", "SGD", "USD", "MYR", "JPY", "GBP"]},
        "channel": {"type": "string", "enum": ["POS", "ECOM", "QRIS", "ATM", "TRANSFER"]},
        "tx_city": {"type": "string"},
        "tx_country": {"type": "string"},
        "tx_lat": {"type": "number", "minimum": -90, "maximum": 90},
        "tx_lon": {"type": "number", "minimum": -180, "maximum": 180},
        "card_status": {"type": "string"},
        "account_status": {"type": "string"},
        "daily_limit": {"type": "number"},
        "avg_tx_amount_30d": {"type": "number"},
        "merchant_blacklisted": {"type": "integer", "enum": [0, 1]},
        "is_flagged": {"type": "integer", "enum": [0, 1]},
        "risk_score": {"type": "integer", "minimum": 0, "maximum": 100},
        "event_time": {"type": "string"},
        "processed_at": {"type": "string"},
        "processing_latency_ms": {"type": "integer", "minimum": 0},
    },
    "additionalProperties": True,
}

FRAUD_ALERT_JSON_SCHEMA_V1: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "CuratedFraudAlert",
    "description": "Real-time stateful fraud alert contract emitted by Apache Flink (v1)",
    "type": "object",
    "required": [
        "alert_id",
        "tx_id",
        "card_id",
        "account_id",
        "customer_id",
        "customer_name",
        "merchant_id",
        "merchant_name",
        "mcc_code",
        "amount",
        "amount_idr",
        "currency",
        "channel",
        "tx_city",
        "tx_country",
        "rule_code",
        "rule_description",
        "risk_score",
        "severity",
        "evidence_json",
        "event_time",
        "alert_time",
        "processing_latency_ms",
    ],
    "properties": {
        "alert_id": {"type": "string", "minLength": 4},
        "tx_id": {"type": "string", "minLength": 4},
        "card_id": {"type": "string", "minLength": 4},
        "account_id": {"type": "string", "minLength": 4},
        "customer_id": {"type": "string"},
        "customer_name": {"type": "string"},
        "merchant_id": {"type": "string"},
        "merchant_name": {"type": "string"},
        "mcc_code": {"type": "string"},
        "amount": {"type": "number"},
        "amount_idr": {"type": "number"},
        "currency": {"type": "string"},
        "channel": {"type": "string"},
        "tx_city": {"type": "string"},
        "tx_country": {"type": "string"},
        "rule_code": {
            "type": "string",
            "enum": [
                "COMPROMISED_ENTITY",
                "IMPOSSIBLE_TRAVEL",
                "VELOCITY_ATTACK",
                "SPENDING_SPIKE",
            ],
        },
        "rule_description": {"type": "string"},
        "risk_score": {"type": "integer", "minimum": 0, "maximum": 100},
        "severity": {"type": "string", "enum": ["MEDIUM", "HIGH", "CRITICAL"]},
        "evidence_json": {"type": "string"},
        "event_time": {"type": "string"},
        "alert_time": {"type": "string"},
        "processing_latency_ms": {"type": "integer", "minimum": 0},
    },
    "additionalProperties": True,
}

ACCOUNT_LIVE_STATE_JSON_SCHEMA_V1: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "AccountLiveRiskState",
    "description": "Rolling 1-hour account risk state contract for ClickHouse ReplacingMergeTree (v1)",
    "type": "object",
    "required": [
        "account_id",
        "customer_id",
        "customer_name",
        "kyc_tier",
        "account_status",
        "daily_limit",
        "tx_count_window",
        "tx_amount_idr_window",
        "alert_count_window",
        "max_risk_score",
        "current_risk_level",
        "last_tx_id",
        "last_tx_city",
        "last_tx_time",
        "updated_at",
    ],
    "properties": {
        "account_id": {"type": "string"},
        "customer_id": {"type": "string"},
        "customer_name": {"type": "string"},
        "kyc_tier": {"type": "string"},
        "account_status": {"type": "string"},
        "daily_limit": {"type": "number"},
        "tx_count_window": {"type": "integer", "minimum": 0},
        "tx_amount_idr_window": {"type": "number", "minimum": 0},
        "alert_count_window": {"type": "integer", "minimum": 0},
        "max_risk_score": {"type": "integer", "minimum": 0, "maximum": 100},
        "current_risk_level": {"type": "string", "enum": ["LOW", "MEDIUM", "HIGH", "CRITICAL"]},
        "last_tx_id": {"type": "string"},
        "last_tx_city": {"type": "string"},
        "last_tx_time": {"type": "string"},
        "updated_at": {"type": "string"},
    },
    "additionalProperties": True,
}

DLQ_TRANSACTION_JSON_SCHEMA_V1: dict[str, Any] = {
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "DlqPaymentTransaction",
    "description": "Shift-left quarantined contract violation event routed to DLQ (v1)",
    "type": "object",
    "required": [
        "tx_id",
        "card_id",
        "account_id",
        "error_code",
        "error_reason",
        "raw_payload",
        "rejected_at",
    ],
    "properties": {
        "tx_id": {"type": "string"},
        "card_id": {"type": "string"},
        "account_id": {"type": "string"},
        "error_code": {"type": "string"},
        "error_reason": {"type": "string"},
        "raw_payload": {"type": "string"},
        "rejected_at": {"type": "string"},
    },
    "additionalProperties": True,
}

# -----------------------------------------------------------------------------
# 3. Debezium OLTP CDC Envelope Contracts (PostgreSQL WAL -> Redpanda)
# -----------------------------------------------------------------------------
def _debezium_envelope_schema(
    title: str,
    description: str,
    row_properties: dict[str, Any],
    row_required: list[str],
) -> dict[str, Any]:
    row_schema: dict[str, Any] = {
        "type": ["object", "null"],
        "required": row_required,
        "properties": row_properties,
        "additionalProperties": True,
    }
    return {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": title,
        "description": description,
        "type": "object",
        "required": ["op"],
        "properties": {
            "before": row_schema,
            "after": row_schema,
            "source": {"type": ["object", "null"]},
            "op": {"type": "string", "enum": ["c", "u", "d", "r", "t", "m"]},
            "ts_ms": {"type": ["integer", "null"]},
            "ts_us": {"type": ["integer", "null"]},
            "ts_ns": {"type": ["integer", "null"]},
            "transaction": {"type": ["object", "null"]},
        },
        "additionalProperties": True,
    }


CDC_CUSTOMERS_JSON_SCHEMA_V1 = _debezium_envelope_schema(
    title="CdcCorebankingCustomers",
    description="Debezium PostgreSQL WAL CDC envelope for public.customers (v1)",
    row_required=["customer_id", "full_name", "kyc_tier", "home_city", "home_country"],
    row_properties={
        "customer_id": {"type": "string"},
        "full_name": {"type": "string"},
        "email": {"type": ["string", "null"]},
        "phone": {"type": ["string", "null"]},
        "kyc_tier": {"type": "string"},
        "home_city": {"type": "string"},
        "home_country": {"type": "string"},
        "home_lat": {"type": ["number", "null"]},
        "home_lon": {"type": ["number", "null"]},
        "avg_tx_amount_30d": {"type": ["number", "null"]},
        "risk_status": {"type": ["string", "null"]},
        "created_at": {"type": ["string", "null"]},
        "updated_at": {"type": ["string", "null"]},
    },
)

CDC_ACCOUNTS_JSON_SCHEMA_V1 = _debezium_envelope_schema(
    title="CdcCorebankingAccounts",
    description="Debezium PostgreSQL WAL CDC envelope for public.accounts (v1)",
    row_required=["account_id", "customer_id", "account_number", "currency", "daily_limit", "status"],
    row_properties={
        "account_id": {"type": "string"},
        "customer_id": {"type": "string"},
        "account_number": {"type": "string"},
        "currency": {"type": "string"},
        "balance": {"type": ["number", "null"]},
        "daily_limit": {"type": "number"},
        "status": {"type": "string"},
        "created_at": {"type": ["string", "null"]},
        "updated_at": {"type": ["string", "null"]},
    },
)

CDC_CARDS_JSON_SCHEMA_V1 = _debezium_envelope_schema(
    title="CdcCorebankingCards",
    description="Debezium PostgreSQL WAL CDC envelope for public.cards (v1)",
    row_required=["card_id", "account_id", "card_number_masked", "card_network", "card_type", "status"],
    row_properties={
        "card_id": {"type": "string"},
        "account_id": {"type": "string"},
        "card_number_masked": {"type": "string"},
        "card_network": {"type": "string"},
        "card_type": {"type": "string"},
        "status": {"type": "string"},
        "created_at": {"type": ["string", "null"]},
        "updated_at": {"type": ["string", "null"]},
    },
)

CDC_MERCHANTS_JSON_SCHEMA_V1 = _debezium_envelope_schema(
    title="CdcCorebankingMerchants",
    description="Debezium PostgreSQL WAL CDC envelope for public.merchants (v1)",
    row_required=["merchant_id", "merchant_name", "mcc_code", "city", "country", "is_blacklisted"],
    row_properties={
        "merchant_id": {"type": "string"},
        "merchant_name": {"type": "string"},
        "mcc_code": {"type": "string"},
        "mcc_description": {"type": ["string", "null"]},
        "mcc_risk_tier": {"type": ["string", "null"]},
        "city": {"type": "string"},
        "country": {"type": "string"},
        "lat": {"type": ["number", "null"]},
        "lon": {"type": ["number", "null"]},
        "is_blacklisted": {"type": "boolean"},
        "created_at": {"type": ["string", "null"]},
        "updated_at": {"type": ["string", "null"]},
    },
)

CDC_FRAUD_CASE_ACTIONS_JSON_SCHEMA_V1 = _debezium_envelope_schema(
    title="CdcCorebankingFraudCaseActions",
    description="Debezium PostgreSQL WAL CDC envelope for public.fraud_case_actions (v1)",
    row_required=["action_id", "alert_id", "tx_id", "account_id", "decision"],
    row_properties={
        "action_id": {"type": "string"},
        "alert_id": {"type": "string"},
        "tx_id": {"type": "string"},
        "account_id": {"type": "string"},
        "card_id": {"type": ["string", "null"]},
        "decision": {"type": "string"},
        "analyst_notes": {"type": ["string", "null"]},
        "actor": {"type": ["string", "null"]},
        "created_at": {"type": ["string", "null"]},
        "updated_at": {"type": ["string", "null"]},
    },
)

# Registry catalog mapping every Streamhouse & CDC topic value subject -> JSON Schema v1
STREAMHOUSE_SCHEMA_CONTRACTS: dict[str, dict[str, Any]] = {
    "raw.payment.transactions-value": RAW_TRANSACTION_JSON_SCHEMA_V1,
    "curated.payment.enriched_transactions-value": ENRICHED_TRANSACTION_JSON_SCHEMA_V1,
    "curated.risk.fraud_alerts-value": FRAUD_ALERT_JSON_SCHEMA_V1,
    "curated.risk.account_live_state-value": ACCOUNT_LIVE_STATE_JSON_SCHEMA_V1,
    "dlq.payment.transactions-value": DLQ_TRANSACTION_JSON_SCHEMA_V1,
    "cdc.corebanking.customers-value": CDC_CUSTOMERS_JSON_SCHEMA_V1,
    "cdc.corebanking.accounts-value": CDC_ACCOUNTS_JSON_SCHEMA_V1,
    "cdc.corebanking.cards-value": CDC_CARDS_JSON_SCHEMA_V1,
    "cdc.corebanking.merchants-value": CDC_MERCHANTS_JSON_SCHEMA_V1,
    "cdc.corebanking.fraud_case_actions-value": CDC_FRAUD_CASE_ACTIONS_JSON_SCHEMA_V1,
}

# Mapping from Iceberg/ClickHouse table names to Schema Registry subjects for online evolution
TABLE_TO_SUBJECT_MAP: dict[str, str] = {
    "enriched_transactions": "curated.payment.enriched_transactions-value",
    "fraud_alerts": "curated.risk.fraud_alerts-value",
    "dlq_transactions": "dlq.payment.transactions-value",
}

SQL_TO_JSON_SCHEMA_TYPE: dict[str, list[str]] = {
    "STRING": ["string", "null"],
    "VARCHAR": ["string", "null"],
    "DOUBLE": ["number", "null"],
    "BIGINT": ["integer", "null"],
    "INT": ["integer", "null"],
    "BOOLEAN": ["boolean", "null"],
}


class SchemaValidationError(ValueError):
    """Raised when an event payload violates its registered Redpanda Schema Registry contract."""

    def __init__(self, subject: str, errors: list[str], schema_id: int | None = None) -> None:
        self.subject = subject
        self.errors = errors
        self.schema_id = schema_id
        summary = "; ".join(errors[:3])
        super().__init__(f"Schema contract violation for '{subject}' (schema_id={schema_id}): {summary}")


# Thread-safe TTL cache: subject -> {id, version, schema, validator, fetched_at}
_cache_lock = threading.RLock()
_schema_cache: dict[str, dict[str, Any]] = {}


def invalidate_schema_cache(subject: str | None = None) -> None:
    """Clears cached schemas so subsequent validations immediately pick up newly evolved versions."""
    with _cache_lock:
        if subject:
            _schema_cache.pop(subject, None)
        else:
            _schema_cache.clear()


def set_global_compatibility(level: str = "BACKWARD") -> dict[str, Any]:
    """Sets the global Schema Registry compatibility level via Confluent/Redpanda REST API."""
    settings = get_settings()
    resp = requests.put(
        f"{settings.schema_registry_url}/config",
        headers={"Content-Type": SCHEMA_REGISTRY_CONTENT_TYPE},
        json={"compatibility": level.upper()},
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json()


def get_global_compatibility() -> str:
    """Returns the active global compatibility level from Redpanda Schema Registry."""
    settings = get_settings()
    resp = requests.get(f"{settings.schema_registry_url}/config", timeout=10)
    resp.raise_for_status()
    data = resp.json()
    return str(data.get("compatibilityLevel") or data.get("compatibility") or "UNKNOWN")


def register_schema(subject: str, schema_dict: dict[str, Any]) -> dict[str, Any]:
    """Registers a JSON Schema contract under the given subject in Redpanda Schema Registry."""
    Draft7Validator.check_schema(schema_dict)
    settings = get_settings()
    url = f"{settings.schema_registry_url}/subjects/{subject}/versions"
    payload = {
        "schemaType": "JSON",
        "schema": json.dumps(schema_dict),
    }
    resp = requests.post(
        url,
        headers={"Content-Type": SCHEMA_REGISTRY_CONTENT_TYPE},
        json=payload,
        timeout=10,
    )
    resp.raise_for_status()
    invalidate_schema_cache(subject)
    return resp.json()


def register_transaction_schema(
    subject: str = "raw.payment.transactions-value",
    schema_dict: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Registers the raw payment transaction JSON Schema contract in Redpanda Schema Registry."""
    return register_schema(subject, schema_dict or RAW_TRANSACTION_JSON_SCHEMA_V1)


def register_all_streamhouse_schemas(compatibility: str = "BACKWARD") -> dict[str, Any]:
    """Enforces global compatibility and registers all 10 Streamhouse & CDC topic schemas."""
    compat_res = set_global_compatibility(compatibility)
    registered: dict[str, dict[str, Any]] = {}
    for subject, schema_dict in STREAMHOUSE_SCHEMA_CONTRACTS.items():
        reg = register_schema(subject, schema_dict)
        latest = get_latest_schema(subject, force_refresh=True)
        registered[subject] = {
            "id": reg.get("id", latest.get("id")),
            "version": latest.get("version", 1),
        }
    return {
        "compatibility": compat_res.get("compatibility", compatibility),
        "count": len(registered),
        "subjects": registered,
    }


def get_registered_subjects() -> list[str]:
    settings = get_settings()
    resp = requests.get(f"{settings.schema_registry_url}/subjects", timeout=10)
    resp.raise_for_status()
    return sorted(resp.json())


def get_latest_schema(subject: str, force_refresh: bool = False) -> dict[str, Any]:
    """Fetches and caches the latest registered JSON Schema + compiled Draft7Validator from Redpanda."""
    now = time.monotonic()
    if not force_refresh:
        with _cache_lock:
            cached = _schema_cache.get(subject)
            if cached and (now - cached["fetched_at"]) < SCHEMA_CACHE_TTL_SEC:
                return cached

    settings = get_settings()
    resp = requests.get(
        f"{settings.schema_registry_url}/subjects/{subject}/versions/latest",
        timeout=10,
    )
    resp.raise_for_status()
    body = resp.json()
    schema_dict = json.loads(body["schema"]) if isinstance(body.get("schema"), str) else body["schema"]
    entry = {
        "subject": body.get("subject", subject),
        "id": int(body["id"]),
        "version": int(body["version"]),
        "schema_type": body.get("schemaType", "JSON"),
        "schema": schema_dict,
        "validator": Draft7Validator(schema_dict),
        "fetched_at": now,
    }
    with _cache_lock:
        _schema_cache[subject] = entry
    return entry


def list_subject_summaries() -> list[dict[str, Any]]:
    """Returns metadata summaries for all subjects currently registered in Redpanda Schema Registry."""
    summaries: list[dict[str, Any]] = []
    for subject in get_registered_subjects():
        try:
            entry = get_latest_schema(subject)
            schema_obj = entry["schema"]
            summaries.append(
                {
                    "subject": subject,
                    "id": entry["id"],
                    "version": entry["version"],
                    "schema_type": entry["schema_type"],
                    "title": schema_obj.get("title", subject),
                    "description": schema_obj.get("description", ""),
                    "property_count": len(schema_obj.get("properties", {})),
                    "required_fields": schema_obj.get("required", []),
                }
            )
        except Exception as exc:
            summaries.append({"subject": subject, "error": str(exc)})
    return summaries


def check_compatibility(
    subject: str,
    candidate_schema: dict[str, Any],
    version: str = "latest",
) -> dict[str, Any]:
    """Runs Redpanda Schema Registry compatibility validation against a registered subject version."""
    Draft7Validator.check_schema(candidate_schema)
    settings = get_settings()
    url = f"{settings.schema_registry_url}/compatibility/subjects/{subject}/versions/{version}"
    resp = requests.post(
        url,
        headers={"Content-Type": SCHEMA_REGISTRY_CONTENT_TYPE},
        json={"schemaType": "JSON", "schema": json.dumps(candidate_schema)},
        timeout=10,
    )
    resp.raise_for_status()
    data = resp.json()
    return {
        "subject": subject,
        "version": version,
        "is_compatible": bool(data.get("is_compatible", False)),
        "messages": data.get("messages", []),
    }


def validate_event_against_registry(
    subject: str,
    payload: dict[str, Any],
    raise_on_error: bool = False,
) -> dict[str, Any]:
    """Validates an event payload against the live schema fetched from Redpanda Schema Registry.

    Falls back to the bundled local contract only if the Schema Registry is temporarily unreachable,
    recording `source` accurately so callers and telemetry know whether validation came live from Registry.
    """
    schema_id: int | None = None
    schema_version: int | None = None
    source = "redpanda_schema_registry"

    try:
        entry = get_latest_schema(subject)
        validator: Draft7Validator = entry["validator"]
        schema_id = entry["id"]
        schema_version = entry["version"]
    except Exception:
        local_schema = STREAMHOUSE_SCHEMA_CONTRACTS.get(subject)
        if local_schema is None:
            return {
                "valid": True,
                "subject": subject,
                "schema_id": None,
                "schema_version": None,
                "source": "unregistered",
                "errors": [],
            }
        validator = Draft7Validator(local_schema)
        source = "local_fallback"

    errors: list[str] = []
    for err in sorted(validator.iter_errors(payload), key=lambda e: list(e.absolute_path)):
        path = ".".join(str(p) for p in err.absolute_path) or "$"
        errors.append(f"{path}: {err.message}")

    result = {
        "valid": len(errors) == 0,
        "subject": subject,
        "schema_id": schema_id,
        "schema_version": schema_version,
        "source": source,
        "errors": errors,
    }
    if raise_on_error and errors:
        raise SchemaValidationError(subject=subject, errors=errors, schema_id=schema_id)
    return result


def evolve_registry_schema_add_column(
    table_name: str,
    column_name: str,
    col_type: str = "STRING",
) -> dict[str, Any]:
    """Evolves the corresponding Redpanda Schema Registry subject with a BACKWARD-compatible optional field.

    Performs a pre-flight compatibility check against Redpanda Schema Registry before registering
    the new schema version.
    """
    subject = TABLE_TO_SUBJECT_MAP.get(table_name)
    if not subject:
        raise ValueError(f"Unsupported table for Schema Registry evolution: {table_name}")
    if not column_name.replace("_", "").isalnum():
        raise ValueError(f"Invalid column name: {column_name}")

    # Ensure the baseline v1 schema is registered first
    try:
        current = get_latest_schema(subject, force_refresh=True)
    except requests.HTTPError as exc:
        if exc.response is not None and exc.response.status_code == 404:
            base = STREAMHOUSE_SCHEMA_CONTRACTS[subject]
            register_schema(subject, base)
            current = get_latest_schema(subject, force_refresh=True)
        else:
            raise

    candidate = copy.deepcopy(current["schema"])
    props = candidate.setdefault("properties", {})
    if column_name in props:
        return {
            "status": "already_exists",
            "subject": subject,
            "column": column_name,
            "schema_id": current["id"],
            "version": current["version"],
        }

    json_types = SQL_TO_JSON_SCHEMA_TYPE.get(col_type.upper(), ["string", "null"])
    # Optional property (not added to `required`) guarantees BACKWARD compatibility
    props[column_name] = {
        "type": json_types,
        "description": f"Added online via zero-downtime schema evolution ({col_type.upper()})",
    }

    compat = check_compatibility(subject, candidate, version="latest")
    if not compat["is_compatible"]:
        raise ValueError(
            f"Schema evolution rejected by Redpanda Schema Registry (BACKWARD check failed for {subject}): "
            f"{compat.get('messages') or 'incompatible schema change'}"
        )

    reg = register_schema(subject, candidate)
    updated = get_latest_schema(subject, force_refresh=True)
    return {
        "status": "evolved",
        "subject": subject,
        "column_added": column_name,
        "json_type": json_types,
        "is_compatible": True,
        "schema_id_before": current["id"],
        "schema_id_after": reg.get("id", updated["id"]),
        "version_before": current["version"],
        "version_after": updated["version"],
    }
