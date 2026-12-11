"""Hot Path Analytical & Operational Service (ClickHouse <1s Latency Layer)."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import clickhouse_connect

from .config import get_settings


def _get_client():
    s = get_settings()
    return clickhouse_connect.get_client(
        host=s.clickhouse_host,
        port=s.clickhouse_http_port,
        username=s.clickhouse_user,
        password=s.clickhouse_password,
        database=s.clickhouse_db,
        connect_timeout=5,
        send_receive_timeout=15,
    )


def _serialize_val(v: Any) -> Any:
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    return v


def _rows_to_dicts(result: Any) -> list[dict[str, Any]]:
    cols = list(result.column_names)
    return [{col: _serialize_val(val) for col, val in zip(cols, row)} for row in result.result_rows]


def get_hot_overview() -> dict[str, Any]:
    client = _get_client()
    try:
        tx_cnt = int(client.command("SELECT count() FROM streamhouse_hot.hot_recent_transactions"))
        alert_cnt = int(client.command("SELECT count() FROM streamhouse_hot.hot_fraud_alerts"))
        critical_cnt = int(
            client.command("SELECT count() FROM streamhouse_hot.hot_fraud_alerts WHERE severity = 'CRITICAL'")
        )
        high_cnt = int(
            client.command("SELECT count() FROM streamhouse_hot.hot_fraud_alerts WHERE severity = 'HIGH'")
        )
        acc_cnt = int(client.command("SELECT count() FROM streamhouse_hot.hot_account_risk_state FINAL"))
        dlq_cnt = int(client.command("SELECT count() FROM streamhouse_hot.hot_dlq_events"))

        # Live latency metrics (excluding historical replay outliers > 60s)
        lat_res = client.query(
            """
            SELECT
                round(avgIf(processing_latency_ms, processing_latency_ms < 60000), 1) AS avg_live_ms,
                round(quantileIf(0.95)(processing_latency_ms, processing_latency_ms < 60000), 1) AS p95_live_ms
            FROM streamhouse_hot.hot_recent_transactions
            """
        )
        lat_row = lat_res.result_rows[0] if lat_res.result_rows else (0, 0)
        avg_ms = float(lat_row[0]) if lat_row[0] == lat_row[0] else 0.0  # handle NaN
        p95_ms = float(lat_row[1]) if lat_row[1] == lat_row[1] else 0.0

        rules_res = client.query(
            """
            SELECT rule_code, severity, count() AS cnt
            FROM streamhouse_hot.hot_fraud_alerts
            GROUP BY rule_code, severity
            ORDER BY cnt DESC
            """
        )
        rule_breakdown = [
            {"rule_code": r[0], "severity": r[1], "count": int(r[2])}
            for r in rules_res.result_rows
        ]

        return {
            "total_transactions": tx_cnt,
            "total_alerts": alert_cnt,
            "critical_alerts": critical_cnt,
            "high_alerts": high_cnt,
            "monitored_accounts": acc_cnt,
            "dlq_events": dlq_cnt,
            "avg_live_latency_ms": avg_ms,
            "p95_live_latency_ms": p95_ms,
            "rule_breakdown": rule_breakdown,
        }
    finally:
        client.close()


def list_live_alerts(
    limit: int = 50,
    severity: str | None = None,
    rule_code: str | None = None,
) -> list[dict[str, Any]]:
    client = _get_client()
    try:
        where_parts: list[str] = []
        params: dict[str, Any] = {"limit": int(limit)}
        if severity:
            where_parts.append("severity = {severity:String}")
            params["severity"] = severity.upper()
        if rule_code:
            where_parts.append("rule_code = {rule_code:String}")
            params["rule_code"] = rule_code.upper()
        where_sql = f"WHERE {' AND '.join(where_parts)}" if where_parts else ""
        res = client.query(
            f"""
            SELECT *
            FROM streamhouse_hot.hot_fraud_alerts
            {where_sql}
            ORDER BY alert_time DESC
            LIMIT 1 BY alert_id
            LIMIT {{limit:UInt32}}
            """,
            parameters=params,
        )
        return _rows_to_dicts(res)
    finally:
        client.close()


def get_alert_by_id(alert_id: str) -> dict[str, Any] | None:
    client = _get_client()
    try:
        res = client.query(
            "SELECT * FROM streamhouse_hot.hot_fraud_alerts WHERE alert_id = {alert_id:String} LIMIT 1",
            parameters={"alert_id": alert_id},
        )
        rows = _rows_to_dicts(res)
        return rows[0] if rows else None
    finally:
        client.close()


def list_account_risk_states(limit: int = 50) -> list[dict[str, Any]]:
    client = _get_client()
    try:
        res = client.query(
            """
            SELECT *
            FROM streamhouse_hot.hot_account_risk_state FINAL
            ORDER BY max_risk_score DESC, updated_at DESC
            LIMIT {limit:UInt32}
            """,
            parameters={"limit": int(limit)},
        )
        return _rows_to_dicts(res)
    finally:
        client.close()


def get_account_hot_context(account_id: str) -> dict[str, Any]:
    """Sub-second Lightning Table lookup + recent tx + active alerts for an account."""
    client = _get_client()
    try:
        state_res = client.query(
            "SELECT * FROM streamhouse_hot.hot_account_risk_state FINAL WHERE account_id = {account_id:String} LIMIT 1",
            parameters={"account_id": account_id},
        )
        state_rows = _rows_to_dicts(state_res)

        tx_res = client.query(
            """
            SELECT *
            FROM streamhouse_hot.hot_recent_transactions
            WHERE account_id = {account_id:String}
            ORDER BY event_time DESC, processed_at DESC
            LIMIT 1 BY tx_id
            LIMIT 10
            """,
            parameters={"account_id": account_id},
        )

        alert_res = client.query(
            """
            SELECT *
            FROM streamhouse_hot.hot_fraud_alerts
            WHERE account_id = {account_id:String}
            ORDER BY alert_time DESC
            LIMIT 1 BY alert_id
            LIMIT 10
            """,
            parameters={"account_id": account_id},
        )

        return {
            "account_id": account_id,
            "source": "clickhouse_hot_serving",
            "live_risk_state": state_rows[0] if state_rows else None,
            "recent_transactions": _rows_to_dicts(tx_res),
            "recent_alerts": _rows_to_dicts(alert_res),
        }
    finally:
        client.close()


def list_recent_transactions(limit: int = 50, account_id: str | None = None) -> list[dict[str, Any]]:
    client = _get_client()
    try:
        if account_id:
            res = client.query(
                """
                SELECT *
                FROM streamhouse_hot.hot_recent_transactions
                WHERE account_id = {account_id:String}
                ORDER BY event_time DESC, processed_at DESC
                LIMIT 1 BY tx_id
                LIMIT {limit:UInt32}
                """,
                parameters={"account_id": account_id, "limit": int(limit)},
            )
        else:
            res = client.query(
                """
                SELECT *
                FROM streamhouse_hot.hot_recent_transactions
                ORDER BY event_time DESC, processed_at DESC
                LIMIT 1 BY tx_id
                LIMIT {limit:UInt32}
                """,
                parameters={"limit": int(limit)},
            )
        return _rows_to_dicts(res)
    finally:
        client.close()


def list_dlq_events(limit: int = 50) -> list[dict[str, Any]]:
    client = _get_client()
    try:
        res = client.query(
            """
            SELECT *
            FROM streamhouse_hot.hot_dlq_events
            ORDER BY rejected_at DESC
            LIMIT {limit:UInt32}
            """,
            parameters={"limit": int(limit)},
        )
        return _rows_to_dicts(res)
    finally:
        client.close()


def evolve_hot_schema_add_column(
    table_name: str,
    column_name: str,
    ch_type: str = "String",
) -> dict[str, Any]:
    """Metadata-only instant ClickHouse ADD COLUMN for online schema evolution."""
    allowed = {
        "enriched_transactions": "hot_recent_transactions",
        "fraud_alerts": "hot_fraud_alerts",
        "dlq_transactions": "hot_dlq_events",
    }
    ch_table = allowed.get(table_name)
    if not ch_table:
        raise ValueError(f"Unsupported hot table mapping: {table_name}")
    if not column_name.replace("_", "").isalnum():
        raise ValueError(f"Invalid column name: {column_name}")

    safe_type_map = {
        "STRING": "String",
        "VARCHAR": "String",
        "DOUBLE": "Float64",
        "BIGINT": "Int64",
        "INT": "Int32",
        "BOOLEAN": "UInt8",
    }
    resolved_type = safe_type_map.get(ch_type.upper(), "String")

    client = _get_client()
    try:
        client.command(
            f"ALTER TABLE streamhouse_hot.{ch_table} ADD COLUMN IF NOT EXISTS {column_name} {resolved_type}"
        )
        return {
            "status": "evolved",
            "table": f"streamhouse_hot.{ch_table}",
            "column_added": column_name,
            "type": resolved_type,
        }
    finally:
        client.close()
