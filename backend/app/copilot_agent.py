"""AI Fraud Investigation Copilot — LangGraph 4-Node StateGraph + Groq Inference API (with Fallback)."""

from __future__ import annotations

import json
import time
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from .clickhouse_service import get_account_hot_context, get_alert_by_id
from .config import get_settings
from .db import get_card_context
from .iceberg_service import get_account_cold_profile


class InvestigationState(TypedDict, total=False):
    alert_id: str | None
    account_id: str | None
    card_id: str | None
    alert: dict[str, Any] | None
    oltp_card_context: dict[str, Any] | None
    hot_context: dict[str, Any]
    cold_context: dict[str, Any]
    policy_assessment: dict[str, Any]
    agent_trace: list[dict[str, Any]]
    synthesis_mode: str
    model_used: str
    report: dict[str, Any]


def _node_fetch_hot_context(state: InvestigationState) -> InvestigationState:
    t0 = time.perf_counter()
    trace = list(state.get("agent_trace") or [])
    alert = None
    account_id = state.get("account_id")
    card_id = state.get("card_id")

    if state.get("alert_id"):
        alert = get_alert_by_id(state["alert_id"])
        if alert:
            account_id = alert.get("account_id") or account_id
            card_id = alert.get("card_id") or card_id

    if not account_id:
        raise ValueError("Either a valid alert_id or account_id is required for investigation.")

    hot_ctx = get_account_hot_context(account_id)
    oltp_card = get_card_context(card_id) if card_id else None
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)

    trace.append(
        {
            "node": "fetch_hot_context",
            "source": "ClickHouse Hot Serving (<1s) + PostgreSQL OLTP",
            "elapsed_ms": elapsed_ms,
            "summary": (
                f"Loaded live risk state ({(hot_ctx.get('live_risk_state') or {}).get('current_risk_level', 'N/A')}), "
                f"{len(hot_ctx.get('recent_transactions', []))} recent tx, "
                f"{len(hot_ctx.get('recent_alerts', []))} hot alerts."
            ),
        }
    )
    return {
        **state,
        "alert": alert,
        "account_id": account_id,
        "card_id": card_id,
        "oltp_card_context": oltp_card,
        "hot_context": hot_ctx,
        "agent_trace": trace,
    }


def _node_fetch_cold_context(state: InvestigationState) -> InvestigationState:
    t0 = time.perf_counter()
    trace = list(state.get("agent_trace") or [])
    account_id = str(state["account_id"])
    cold_ctx = get_account_cold_profile(account_id)
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)

    trace.append(
        {
            "node": "fetch_cold_context",
            "source": "Apache Iceberg Cold Lakehouse (DuckDB on MinIO)",
            "elapsed_ms": elapsed_ms,
            "summary": (
                f"Scanned Iceberg snapshot {cold_ctx.get('iceberg_tx_snapshot_id') or 'pending'}: "
                f"{cold_ctx['historical_tx_count']} historical tx, "
                f"{cold_ctx['historical_alert_count']} historical alerts, "
                f"cities={cold_ctx['distinct_cities'][:5]}."
            ),
        }
    )
    return {**state, "cold_context": cold_ctx, "agent_trace": trace}


def _node_evaluate_risk_policy(state: InvestigationState) -> InvestigationState:
    t0 = time.perf_counter()
    trace = list(state.get("agent_trace") or [])
    alert = state.get("alert") or {}
    hot_state = (state.get("hot_context") or {}).get("live_risk_state") or {}
    cold = state.get("cold_context") or {}

    rule_code = alert.get("rule_code") or "ACCOUNT_REVIEW"
    risk_score = int(alert.get("risk_score") or hot_state.get("max_risk_score") or 0)
    severity = alert.get("severity") or hot_state.get("current_risk_level") or "LOW"
    mcc = str(alert.get("mcc_code") or "")
    high_risk_mcc = mcc in {"4829", "5933", "6010", "6011", "6051", "7800", "7801", "7995"}

    if rule_code in {"IMPOSSIBLE_TRAVEL", "COMPROMISED_ENTITY", "VELOCITY_ATTACK"} or risk_score >= 85:
        recommended_action = "BLOCK_CARD"
        verdict = "CONFIRMED_HIGH_RISK_FRAUD"
    elif rule_code == "SPENDING_SPIKE" or risk_score >= 65:
        recommended_action = "ESCALATE"
        verdict = "SUSPICIOUS_REQUIRES_VERIFICATION"
    else:
        recommended_action = "UNDER_REVIEW"
        verdict = "LOW_TO_MODERATE_RISK"

    policy = {
        "verdict": verdict,
        "recommended_action": recommended_action,
        "risk_score": risk_score,
        "severity": severity,
        "rule_code": rule_code,
        "is_high_risk_mcc": high_risk_mcc,
        "repeat_offender_account": int(cold.get("historical_alert_count", 0)) >= 3,
        "audit_snapshot_ref": cold.get("iceberg_alert_snapshot_id") or cold.get("iceberg_tx_snapshot_id"),
    }
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    trace.append(
        {
            "node": "evaluate_risk_policy",
            "source": "Aegis Banking Risk & Compliance Policy Engine",
            "elapsed_ms": elapsed_ms,
            "summary": f"Policy verdict={verdict}, recommended_action={recommended_action}, high_risk_mcc={high_risk_mcc}.",
        }
    )
    return {**state, "policy_assessment": policy, "agent_trace": trace}


def _build_deterministic_report(state: InvestigationState) -> dict[str, Any]:
    alert = state.get("alert") or {}
    hot_state = (state.get("hot_context") or {}).get("live_risk_state") or {}
    recent_tx = (state.get("hot_context") or {}).get("recent_transactions") or []
    cold = state.get("cold_context") or {}
    policy = state.get("policy_assessment") or {}
    oltp = state.get("oltp_card_context") or {}

    customer_name = alert.get("customer_name") or hot_state.get("customer_name") or oltp.get("full_name") or "Customer"
    amount_idr = float(alert.get("amount_idr") or 0)
    rule_desc = alert.get("rule_description") or "Account risk profile elevated in live stream."

    findings = [
        f"Hot Path (<1s ClickHouse): {rule_desc}",
        (
            f"Live Account State: {hot_state.get('tx_count_window', len(recent_tx))} tx in current 1h window "
            f"(total IDR {int(hot_state.get('tx_amount_idr_window', 0)):,}, "
            f"max risk score {hot_state.get('max_risk_score', policy.get('risk_score', 0))}/100)."
        ),
        (
            f"Cold Lakehouse (Apache Iceberg): {cold.get('historical_tx_count', 0)} historical tx, "
            f"historical avg IDR {int(cold.get('historical_avg_idr', 0)):,}, "
            f"max IDR {int(cold.get('historical_max_idr', 0)):,}, "
            f"known cities: {', '.join(cold.get('distinct_cities') or ['N/A'])}."
        ),
    ]
    if policy.get("is_high_risk_mcc"):
        findings.append(f"Compliance Flag: Merchant uses High-Risk ISO 18245 MCC {alert.get('mcc_code')}.")
    if policy.get("repeat_offender_account"):
        findings.append(
            f"Historical Escalation: Account has {cold.get('historical_alert_count')} prior fraud alerts recorded in Iceberg."
        )

    return {
        "executive_summary": (
            f"Investigation for {customer_name} (Account {state.get('account_id')}) triggered by "
            f"{policy.get('rule_code')} [{policy.get('severity')}, score {policy.get('risk_score')}/100] "
            f"involving IDR {int(amount_idr):,} at {alert.get('merchant_name', 'N/A')} ({alert.get('tx_city', 'N/A')}). "
            f"Cross-referencing sub-second ClickHouse state with historical Apache Iceberg records supports verdict "
            f"{policy.get('verdict')}."
        ),
        "verdict": policy.get("verdict"),
        "recommended_action": policy.get("recommended_action"),
        "confidence": "HIGH" if int(policy.get("risk_score", 0)) >= 80 else "MEDIUM",
        "key_findings": findings,
        "next_steps": [
            f"Execute OLTP action '{policy.get('recommended_action')}' to immediately propagate via Debezium CDC to Flink.",
            "Contact cardholder via verified phone channel to confirm recent merchant activity.",
            f"Preserve Apache Iceberg audit snapshot ({policy.get('audit_snapshot_ref') or 'pending'}) for OJK/compliance dispute trail.",
        ],
        "audit_snapshot_id": policy.get("audit_snapshot_ref"),
    }


def _node_groq_synthesis(state: InvestigationState) -> InvestigationState:
    t0 = time.perf_counter()
    trace = list(state.get("agent_trace") or [])
    settings = get_settings()

    if not settings.groq_api_key.strip():
        report = _build_deterministic_report(state)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        trace.append(
            {
                "node": "groq_synthesis",
                "source": "Deterministic Fallback Analyst (GROQ_API_KEY not set)",
                "elapsed_ms": elapsed_ms,
                "summary": "Generated structured banking investigation report using rule-grounded Hot + Cold fallback.",
            }
        )
        return {
            **state,
            "synthesis_mode": "deterministic_fallback",
            "model_used": "rule-grounded-fallback (set GROQ_API_KEY in .env for Groq LLM)",
            "report": report,
            "agent_trace": trace,
        }

    # Live Groq Inference API via LangChain-Groq
    try:
        from langchain_groq import ChatGroq

        llm = ChatGroq(
            model=settings.groq_model,
            api_key=settings.groq_api_key.strip(),
            temperature=0.1,
            max_tokens=2048,
            model_kwargs={"response_format": {"type": "json_object"}},
        )
        context_blob = {
            "alert": state.get("alert"),
            "hot_live_state": (state.get("hot_context") or {}).get("live_risk_state"),
            "hot_recent_tx_count": len((state.get("hot_context") or {}).get("recent_transactions") or []),
            "cold_iceberg_profile": state.get("cold_context"),
            "policy_assessment": state.get("policy_assessment"),
        }
        prompt = (
            "You are a Senior Banking Fraud Investigator at Aegis Bank. "
            "Analyze the combined HOT (sub-second ClickHouse) and COLD (historical Apache Iceberg) evidence below. "
            "Respond ONLY with valid JSON containing keys: "
            "executive_summary (string), verdict (string), recommended_action (BLOCK_CARD|FREEZE_ACCOUNT|ESCALATE|UNDER_REVIEW|FALSE_POSITIVE), "
            "confidence (HIGH|MEDIUM|LOW), key_findings (array of 3-5 concise strings), next_steps (array of 3 concise strings), "
            "audit_snapshot_id (string or null).\n\n"
            f"EVIDENCE JSON:\n{json.dumps(context_blob, default=str)}"
        )
        resp = llm.invoke(prompt)
        content = str(resp.content).strip()
        # Extract JSON object cleanly even if wrapped in markdown fences or preamble
        start_idx = content.find("{")
        end_idx = content.rfind("}")
        if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
            content = content[start_idx : end_idx + 1]
        report = json.loads(content)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        trace.append(
            {
                "node": "groq_synthesis",
                "source": f"Groq Inference API ({settings.groq_model})",
                "elapsed_ms": elapsed_ms,
                "summary": f"Synthesized AI investigation verdict={report.get('verdict')} via Groq LLM.",
            }
        )
        return {
            **state,
            "synthesis_mode": "groq_llm",
            "model_used": settings.groq_model,
            "report": report,
            "agent_trace": trace,
        }
    except Exception as exc:
        report = _build_deterministic_report(state)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        trace.append(
            {
                "node": "groq_synthesis",
                "source": "Deterministic Fallback (Groq API error fallback)",
                "elapsed_ms": elapsed_ms,
                "summary": f"Groq call fell back cleanly ({type(exc).__name__}); returned deterministic report.",
            }
        )
        return {
            **state,
            "synthesis_mode": "deterministic_fallback",
            "model_used": f"fallback ({type(exc).__name__})",
            "report": report,
            "agent_trace": trace,
        }


def _build_copilot_graph():
    graph = StateGraph(InvestigationState)
    graph.add_node("fetch_hot_context", _node_fetch_hot_context)
    graph.add_node("fetch_cold_context", _node_fetch_cold_context)
    graph.add_node("evaluate_risk_policy", _node_evaluate_risk_policy)
    graph.add_node("groq_synthesis", _node_groq_synthesis)

    graph.add_edge(START, "fetch_hot_context")
    graph.add_edge("fetch_hot_context", "fetch_cold_context")
    graph.add_edge("fetch_cold_context", "evaluate_risk_policy")
    graph.add_edge("evaluate_risk_policy", "groq_synthesis")
    graph.add_edge("groq_synthesis", END)
    return graph.compile()


COPILOT_GRAPH = _build_copilot_graph()


def run_fraud_investigation(
    alert_id: str | None = None,
    account_id: str | None = None,
    card_id: str | None = None,
) -> dict[str, Any]:
    result = COPILOT_GRAPH.invoke(
        {
            "alert_id": alert_id,
            "account_id": account_id,
            "card_id": card_id,
            "agent_trace": [],
        }
    )
    return {
        "alert_id": result.get("alert_id"),
        "account_id": result.get("account_id"),
        "card_id": result.get("card_id"),
        "synthesis_mode": result.get("synthesis_mode"),
        "model_used": result.get("model_used"),
        "report": result.get("report"),
        "policy_assessment": result.get("policy_assessment"),
        "hot_context_summary": {
            "live_risk_state": (result.get("hot_context") or {}).get("live_risk_state"),
            "recent_tx_count": len((result.get("hot_context") or {}).get("recent_transactions") or []),
            "recent_alert_count": len((result.get("hot_context") or {}).get("recent_alerts") or []),
        },
        "cold_context_summary": result.get("cold_context"),
        "agent_trace": result.get("agent_trace"),
    }
