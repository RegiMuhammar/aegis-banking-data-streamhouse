"""Aegis Banking Data Streamhouse — FastAPI Backend (REST + SSE Live Telemetry + LangGraph Copilot)."""

from __future__ import annotations

import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from iceberg_ops.maintenance import compact_iceberg_table, evolve_schema_add_column

from .clickhouse_service import (
    evolve_hot_schema_add_column,
    get_account_hot_context,
    get_hot_overview,
    list_account_risk_states,
    list_dlq_events,
    list_live_alerts,
    list_recent_transactions,
)
from .config import get_settings
from .copilot_agent import run_fraud_investigation
from .db import (
    get_table_counts,
    insert_fraud_case_action,
    list_cards_with_context,
    list_merchants,
    set_merchant_blacklist,
    update_account_limit,
    update_account_status,
    update_card_status,
)
from .iceberg_service import (
    compare_snapshots,
    get_account_cold_profile,
    get_table_metadata,
    list_lakehouse_overview,
    query_iceberg_table,
)
from .schemas import (
    check_compatibility,
    evolve_registry_schema_add_column,
    get_global_compatibility,
    get_latest_schema,
    get_registered_subjects,
    list_subject_summaries,
    register_all_streamhouse_schemas,
    validate_event_against_registry,
)
from .seeder import seed_corebanking
from .simulator import TransactionSimulator
from .telemetry_bus import TelemetryBus

telemetry = TelemetryBus()
simulator = TransactionSimulator()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        register_all_streamhouse_schemas(compatibility="BACKWARD")
    except Exception:
        pass
    telemetry.start()
    yield
    simulator.stop_background()
    telemetry.stop()


app = FastAPI(
    title="Aegis Banking Data Streamhouse API",
    version="1.0.0",
    description="Real-Time Payment Fraud Streamhouse: PostgreSQL CDC -> Redpanda -> Flink -> ClickHouse Hot & Iceberg Cold + LangGraph AI Copilot",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------------------------------------------------------------
# Request Models
# -----------------------------------------------------------------------------
class SeedRequest(BaseModel):
    num_customers: int = Field(default=50, ge=10, le=500)
    num_merchants: int = Field(default=40, ge=10, le=200)
    reset: bool = False


class GeneratorStartRequest(BaseModel):
    tps: float = Field(default=1.5, ge=0.2, le=15.0)
    dlq_ratio: float = Field(default=0.03, ge=0.0, le=0.5)


class AttackRequest(BaseModel):
    scenario: str
    card_id: str | None = None
    merchant_id: str | None = None


class CardStatusRequest(BaseModel):
    status: str


class AccountLimitRequest(BaseModel):
    daily_limit: float = Field(gt=0)


class AccountStatusRequest(BaseModel):
    status: str


class MerchantBlacklistRequest(BaseModel):
    is_blacklisted: bool


class CaseActionRequest(BaseModel):
    alert_id: str
    tx_id: str
    account_id: str
    card_id: str | None = None
    decision: str
    analyst_notes: str = ""
    actor: str = "fraud_analyst"
    apply_oltp_enforcement: bool = True


class InvestigateRequest(BaseModel):
    alert_id: str | None = None
    account_id: str | None = None
    card_id: str | None = None


class SchemaEvolveRequest(BaseModel):
    table_name: str = "enriched_transactions"
    column_name: str = "device_os"
    column_type: str = "STRING"


class SchemaValidateRequest(BaseModel):
    subject: str = "raw.payment.transactions-value"
    payload: dict[str, Any]


class SchemaCompatibilityRequest(BaseModel):
    subject: str = "raw.payment.transactions-value"
    schema_definition: dict[str, Any] = Field(alias="schema")
    version: str = "latest"

    model_config = {"populate_by_name": True}


# -----------------------------------------------------------------------------
# System Health & Status
# -----------------------------------------------------------------------------
@app.get("/api/v1/health")
def system_health() -> dict[str, Any]:
    s = get_settings()
    services: dict[str, Any] = {}

    try:
        services["postgres"] = {"status": "healthy", "counts": get_table_counts()}
    except Exception as e:
        services["postgres"] = {"status": "error", "error": str(e)}

    try:
        subjects = get_registered_subjects()
        compatibility = get_global_compatibility()
        summaries = list_subject_summaries()
        services["redpanda_schema_registry"] = {
            "status": "healthy",
            "compatibility": compatibility,
            "subject_count": len(subjects),
            "subjects": subjects,
            "subject_versions": {
                item["subject"]: {"id": item.get("id"), "version": item.get("version")}
                for item in summaries
                if "id" in item
            },
            "validation_stats": telemetry.get_schema_validation_stats(),
        }
    except Exception as e:
        services["redpanda_schema_registry"] = {"status": "error", "error": str(e)}

    try:
        r = requests.get("http://localhost:8081/jobs/overview", timeout=3)
        r.raise_for_status()
        running = [
            {"name": j["name"], "jid": j["jid"], "state": j["state"]}
            for j in r.json().get("jobs", [])
            if j.get("state") == "RUNNING"
        ]
        services["flink"] = {"status": "healthy" if running else "idle", "running_jobs": running}
    except Exception as e:
        services["flink"] = {"status": "error", "error": str(e)}

    try:
        services["clickhouse_hot"] = {"status": "healthy", "overview": get_hot_overview()}
    except Exception as e:
        services["clickhouse_hot"] = {"status": "error", "error": str(e)}

    try:
        r = requests.get(f"{s.iceberg_rest_external_uri}/v1/config", timeout=3)
        r.raise_for_status()
        services["iceberg_cold"] = {"status": "healthy", "tables": len(list_lakehouse_overview())}
    except Exception as e:
        services["iceberg_cold"] = {"status": "error", "error": str(e)}

    services["ai_copilot"] = {
        "mode": "groq_llm" if s.groq_api_key.strip() else "deterministic_fallback",
        "model": s.groq_model if s.groq_api_key.strip() else "rule-grounded-fallback",
        "groq_configured": bool(s.groq_api_key.strip()),
    }

    return {
        "status": "ok",
        "generator": {
            "running": simulator.is_running,
            "tps": simulator.tps,
            "dlq_ratio": simulator.dlq_ratio,
            "total_sent": simulator.total_sent,
        },
        "services": services,
    }


# -----------------------------------------------------------------------------
# Core Banking OLTP (PostgreSQL -> Debezium CDC)
# -----------------------------------------------------------------------------
@app.post("/api/v1/corebanking/seed")
def api_seed_corebanking(req: SeedRequest) -> dict[str, Any]:
    res = seed_corebanking(num_customers=req.num_customers, num_merchants=req.num_merchants, reset=req.reset)
    telemetry.emit(
        stage="OLTP_CDC",
        level="INFO",
        title="Core Banking OLTP Populated",
        detail=f"Seeded PostgreSQL ({res['counts']}) -> streaming to Debezium CDC",
        metadata=res["counts"],
    )
    return res


@app.get("/api/v1/corebanking/cards")
def api_list_cards(limit: int = Query(default=50, ge=1, le=200), search: str | None = None) -> dict[str, Any]:
    rows = list_cards_with_context(limit=limit, search=search)
    return {"count": len(rows), "cards": rows}


@app.get("/api/v1/corebanking/merchants")
def api_list_merchants(limit: int = Query(default=60, ge=1, le=200), blacklisted_only: bool = False) -> dict[str, Any]:
    rows = list_merchants(limit=limit, blacklisted_only=blacklisted_only)
    return {"count": len(rows), "merchants": rows}


@app.post("/api/v1/corebanking/cards/{card_id}/status")
def api_update_card_status(card_id: str, req: CardStatusRequest) -> dict[str, Any]:
    try:
        row = update_card_status(card_id, req.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not row:
        raise HTTPException(status_code=404, detail=f"Card {card_id} not found")
    telemetry.emit(
        stage="OLTP_CDC",
        level="WARN" if req.status.upper() != "ACTIVE" else "INFO",
        title=f"OLTP Mutation: Card {card_id} -> {req.status.upper()}",
        detail="Committed in PostgreSQL WAL; Debezium CDC propagating to Redpanda & Flink Temporal Join",
        card_id=card_id,
        account_id=row.get("account_id"),
    )
    return {"status": "updated", "card": row}


@app.post("/api/v1/corebanking/accounts/{account_id}/limit")
def api_update_account_limit(account_id: str, req: AccountLimitRequest) -> dict[str, Any]:
    row = update_account_limit(account_id, req.daily_limit)
    if not row:
        raise HTTPException(status_code=404, detail=f"Account {account_id} not found")
    telemetry.emit(
        stage="OLTP_CDC",
        level="INFO",
        title=f"OLTP Mutation: Account {account_id} limit -> IDR {int(req.daily_limit):,}",
        detail="Committed in PostgreSQL WAL; Flink dynamic limit enforcement updated via CDC",
        account_id=account_id,
    )
    return {"status": "updated", "account": row}


@app.post("/api/v1/corebanking/accounts/{account_id}/status")
def api_update_account_status(account_id: str, req: AccountStatusRequest) -> dict[str, Any]:
    try:
        row = update_account_status(account_id, req.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not row:
        raise HTTPException(status_code=404, detail=f"Account {account_id} not found")
    telemetry.emit(
        stage="OLTP_CDC",
        level="WARN" if req.status.upper() != "ACTIVE" else "INFO",
        title=f"OLTP Mutation: Account {account_id} -> {req.status.upper()}",
        detail="Committed in PostgreSQL WAL; propagating via Debezium CDC",
        account_id=account_id,
    )
    return {"status": "updated", "account": row}


@app.post("/api/v1/corebanking/merchants/{merchant_id}/blacklist")
def api_toggle_merchant_blacklist(merchant_id: str, req: MerchantBlacklistRequest) -> dict[str, Any]:
    row = set_merchant_blacklist(merchant_id, req.is_blacklisted)
    if not row:
        raise HTTPException(status_code=404, detail=f"Merchant {merchant_id} not found")
    telemetry.emit(
        stage="OLTP_CDC",
        level="WARN" if req.is_blacklisted else "INFO",
        title=f"OLTP Mutation: Merchant {row['merchant_name']} blacklist={req.is_blacklisted}",
        detail="Committed in PostgreSQL WAL; Debezium CDC updating Flink merchant lookup state",
    )
    return {"status": "updated", "merchant": row}


@app.post("/api/v1/corebanking/case-actions")
def api_record_case_action(req: CaseActionRequest) -> dict[str, Any]:
    action_row = insert_fraud_case_action(
        alert_id=req.alert_id,
        tx_id=req.tx_id,
        account_id=req.account_id,
        card_id=req.card_id,
        decision=req.decision,
        analyst_notes=req.analyst_notes,
        actor=req.actor,
    )
    enforcement = None
    if req.apply_oltp_enforcement:
        if req.decision.upper() == "BLOCK_CARD" and req.card_id:
            enforcement = update_card_status(req.card_id, "FROZEN")
        elif req.decision.upper() == "FREEZE_ACCOUNT":
            enforcement = update_account_status(req.account_id, "FROZEN")
    telemetry.emit(
        stage="OLTP_CDC",
        level="WARN",
        title=f"Analyst Decision: {req.decision.upper()} on {req.account_id}",
        detail=f"Alert {req.alert_id} recorded in PostgreSQL OLTP (enforcement={bool(enforcement)})",
        tx_id=req.tx_id,
        card_id=req.card_id,
        account_id=req.account_id,
    )
    return {"status": "recorded", "action": action_row, "enforcement": enforcement}


# -----------------------------------------------------------------------------
# Generator & Interactive Attack Simulator
# -----------------------------------------------------------------------------
@app.get("/api/v1/generator/status")
def api_generator_status() -> dict[str, Any]:
    return {
        "running": simulator.is_running,
        "tps": simulator.tps,
        "dlq_ratio": simulator.dlq_ratio,
        "total_sent": simulator.total_sent,
        "last_event_at": simulator.last_event_at,
    }


@app.post("/api/v1/generator/start")
def api_generator_start(req: GeneratorStartRequest) -> dict[str, Any]:
    return simulator.start_background(tps=req.tps, dlq_ratio=req.dlq_ratio)


@app.post("/api/v1/generator/stop")
def api_generator_stop() -> dict[str, Any]:
    return simulator.stop_background()


@app.post("/api/v1/generator/normal")
def api_emit_normal(card_id: str | None = None) -> dict[str, Any]:
    try:
        return simulator.emit_normal_transaction(card_id=card_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/v1/simulate/attack")
def api_launch_attack(req: AttackRequest) -> dict[str, Any]:
    try:
        return simulator.launch_attack(
            scenario=req.scenario,
            card_id=req.card_id,
            merchant_id=req.merchant_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# -----------------------------------------------------------------------------
# Dual Serving: HOT PATH (ClickHouse <1s)
# -----------------------------------------------------------------------------
@app.get("/api/v1/hot/overview")
def api_hot_overview() -> dict[str, Any]:
    return get_hot_overview()


@app.get("/api/v1/hot/alerts")
def api_hot_alerts(
    limit: int = Query(default=50, ge=1, le=200),
    severity: str | None = None,
    rule_code: str | None = None,
) -> dict[str, Any]:
    rows = list_live_alerts(limit=limit, severity=severity, rule_code=rule_code)
    return {"count": len(rows), "alerts": rows}


@app.get("/api/v1/hot/accounts")
def api_hot_accounts(limit: int = Query(default=50, ge=1, le=200)) -> dict[str, Any]:
    rows = list_account_risk_states(limit=limit)
    return {"count": len(rows), "accounts": rows}


@app.get("/api/v1/hot/accounts/{account_id}")
def api_hot_account_context(account_id: str) -> dict[str, Any]:
    return {
        "hot": get_account_hot_context(account_id),
        "cold": get_account_cold_profile(account_id),
    }


@app.get("/api/v1/hot/transactions")
def api_hot_transactions(limit: int = Query(default=50, ge=1, le=200), account_id: str | None = None) -> dict[str, Any]:
    rows = list_recent_transactions(limit=limit, account_id=account_id)
    return {"count": len(rows), "transactions": rows}


@app.get("/api/v1/hot/dlq")
def api_hot_dlq(limit: int = Query(default=50, ge=1, le=200)) -> dict[str, Any]:
    rows = list_dlq_events(limit=limit)
    return {"count": len(rows), "events": rows}


# -----------------------------------------------------------------------------
# Dual Serving: COLD PATH (Apache Iceberg on MinIO / S3 + DuckDB Time Travel)
# -----------------------------------------------------------------------------
@app.get("/api/v1/cold/overview")
def api_cold_overview() -> dict[str, Any]:
    return {"tables": list_lakehouse_overview()}


@app.get("/api/v1/cold/tables/{table_name}")
def api_cold_query(
    table_name: str,
    limit: int = Query(default=40, ge=1, le=200),
    snapshot_id: str | None = None,
    account_id: str | None = None,
) -> dict[str, Any]:
    try:
        meta = get_table_metadata(table_name)
        data = query_iceberg_table(table_name, limit=limit, snapshot_id=snapshot_id, account_id=account_id)
        return {"metadata": meta, "query": data}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/v1/cold/time-travel/{table_name}")
def api_cold_time_travel(table_name: str, snapshot_from: str, snapshot_to: str) -> dict[str, Any]:
    try:
        return compare_snapshots(table_name, snapshot_from, snapshot_to)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/v1/cold/compact/{table_name}")
def api_cold_compact(table_name: str) -> dict[str, Any]:
    try:
        res = compact_iceberg_table(table_name)
        telemetry.emit(
            stage="ICEBERG_COLD",
            level="INFO",
            title=f"Iceberg Compaction Complete ({table_name})",
            detail=f"Small files compacted: {res.get('files_before')} -> {res.get('files_after')} files ({res.get('records_preserved')} rows preserved)",
            metadata=res,
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/v1/schemas")
def api_list_schemas() -> dict[str, Any]:
    """Lists all registered Redpanda Schema Registry subjects, versions, and live validation stats."""
    try:
        compatibility = get_global_compatibility()
        summaries = list_subject_summaries()
        return {
            "compatibility": compatibility,
            "subject_count": len(summaries),
            "subjects": summaries,
            "validation_stats": telemetry.get_schema_validation_stats(),
        }
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Redpanda Schema Registry unavailable: {e}")


@app.get("/api/v1/schemas/{subject}")
def api_get_schema_detail(subject: str) -> dict[str, Any]:
    """Returns the latest registered JSON Schema contract for a specific subject."""
    try:
        entry = get_latest_schema(subject, force_refresh=True)
        return {
            "subject": entry["subject"],
            "id": entry["id"],
            "version": entry["version"],
            "schema_type": entry["schema_type"],
            "schema": entry["schema"],
        }
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 502
        raise HTTPException(status_code=404 if code == 404 else 502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@app.post("/api/v1/schemas/register-all")
def api_register_all_schemas() -> dict[str, Any]:
    """Idempotently registers all 10 Streamhouse & Debezium CDC JSON Schema contracts."""
    try:
        return register_all_streamhouse_schemas(compatibility="BACKWARD")
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@app.post("/api/v1/schemas/validate")
def api_validate_payload(req: SchemaValidateRequest) -> dict[str, Any]:
    """Validates an arbitrary JSON payload against a live Redpanda Schema Registry subject."""
    return validate_event_against_registry(req.subject, req.payload, raise_on_error=False)


@app.post("/api/v1/schemas/check-compatibility")
def api_check_schema_compatibility(req: SchemaCompatibilityRequest) -> dict[str, Any]:
    """Tests whether a candidate JSON Schema satisfies BACKWARD compatibility in Redpanda Schema Registry."""
    try:
        return check_compatibility(req.subject, req.schema_definition, version=req.version)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/v1/schema/evolve")
def api_schema_evolve(req: SchemaEvolveRequest) -> dict[str, Any]:
    """Zero-downtime end-to-end schema evolution across Schema Registry (BACKWARD), Iceberg (Cold) & ClickHouse (Hot)."""
    try:
        reg_res = evolve_registry_schema_add_column(req.table_name, req.column_name, req.column_type)
        ice_res = evolve_schema_add_column(req.table_name, req.column_name, req.column_type)
        ch_res = evolve_hot_schema_add_column(req.table_name, req.column_name, req.column_type)
        telemetry.emit(
            stage="ICEBERG_COLD",
            level="INFO",
            title=f"Zero-Downtime Schema Evolution: +{req.column_name} ({req.column_type})",
            detail=(
                f"Verified BACKWARD in Schema Registry ({reg_res.get('subject')} v{reg_res.get('version_after') or reg_res.get('version')}) "
                f"& applied to Iceberg ({req.table_name}) + ClickHouse Hot"
            ),
            metadata={"schema_registry": reg_res, "iceberg": ice_res, "clickhouse": ch_res},
        )
        return {
            "status": "evolved",
            "schema_registry": reg_res,
            "iceberg": ice_res,
            "clickhouse": ch_res,
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# -----------------------------------------------------------------------------
# Live Pipeline Telemetry & SSE Stream
# -----------------------------------------------------------------------------
@app.get("/api/v1/telemetry/snapshot")
def api_telemetry_snapshot(limit: int = Query(default=80, ge=1, le=250)) -> dict[str, Any]:
    return telemetry.get_snapshot(limit=limit)


@app.get("/api/v1/stream/logs")
async def api_stream_logs():
    return StreamingResponse(
        telemetry.subscribe(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# -----------------------------------------------------------------------------
# AI Fraud Investigation Copilot (LangGraph + Groq Inference API)
# -----------------------------------------------------------------------------
@app.post("/api/v1/copilot/investigate")
def api_copilot_investigate(req: InvestigateRequest) -> dict[str, Any]:
    try:
        res = run_fraud_investigation(
            alert_id=req.alert_id,
            account_id=req.account_id,
            card_id=req.card_id,
        )
        telemetry.emit(
            stage="COPILOT",
            level="INFO",
            title=f"AI Copilot Verdict: {(res.get('report') or {}).get('verdict')} ({res.get('synthesis_mode')})",
            detail=(
                f"Account {res.get('account_id')} | Recommended: {(res.get('report') or {}).get('recommended_action')} "
                f"| Nodes executed: {len(res.get('agent_trace') or [])}"
            ),
            account_id=res.get("account_id"),
            card_id=res.get("card_id"),
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
