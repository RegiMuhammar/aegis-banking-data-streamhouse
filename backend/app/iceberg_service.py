"""Cold Path Analytical Service: Apache Iceberg REST Catalog + DuckDB Time Travel & Audit."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import duckdb
import requests

from .config import get_settings

ICEBERG_NAMESPACE = "streamhouse"
MANAGED_TABLES = ["enriched_transactions", "fraud_alerts", "dlq_transactions"]


def _ms_to_iso(ts_ms: int | None) -> str | None:
    if not ts_ms:
        return None
    return datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def get_duckdb_s3_conn() -> duckdb.DuckDBPyConnection:
    """Creates a DuckDB connection configured for MinIO (local) or AWS S3 (production)."""
    settings = get_settings()
    conn = duckdb.connect(":memory:")
    conn.execute("INSTALL httpfs; LOAD httpfs;")
    conn.execute("INSTALL iceberg; LOAD iceberg;")

    endpoint_raw = settings.s3_external_endpoint.strip()
    if endpoint_raw:
        parsed = urlparse(endpoint_raw)
        endpoint_host = parsed.netloc or parsed.path
        use_ssl = parsed.scheme == "https"
        url_style = "path" if settings.s3_path_style_access else "vhost"
        conn.execute(
            f"""
            CREATE SECRET aegis_s3 (
                TYPE S3,
                KEY_ID '{settings.aws_access_key_id}',
                SECRET '{settings.aws_secret_access_key}',
                REGION '{settings.s3_region}',
                ENDPOINT '{endpoint_host}',
                URL_STYLE '{url_style}',
                USE_SSL {'true' if use_ssl else 'false'}
            );
            """
        )
    else:
        # Production AWS S3 mode (uses standard AWS endpoint / region)
        conn.execute(
            f"""
            CREATE SECRET aegis_s3 (
                TYPE S3,
                KEY_ID '{settings.aws_access_key_id}',
                SECRET '{settings.aws_secret_access_key}',
                REGION '{settings.s3_region}'
            );
            """
        )
    return conn


def get_table_metadata(table_name: str, namespace: str = ICEBERG_NAMESPACE) -> dict[str, Any]:
    """Fetches full Iceberg table metadata, snapshot history, and schema info from REST Catalog."""
    settings = get_settings()
    url = f"{settings.iceberg_rest_external_uri}/v1/namespaces/{namespace}/tables/{table_name}"
    resp = requests.get(url, timeout=10)
    if resp.status_code == 404:
        return {
            "exists": False,
            "table": table_name,
            "namespace": namespace,
            "snapshots": [],
            "current_snapshot_id": None,
            "total_records": 0,
            "total_data_files": 0,
            "needs_compaction": False,
        }
    resp.raise_for_status()
    data = resp.json()
    meta = data.get("metadata", {})
    raw_snapshots = meta.get("snapshots", [])
    current_snap_id = meta.get("current-snapshot-id")

    snapshots: list[dict[str, Any]] = []
    for snap in raw_snapshots:
        summary = snap.get("summary", {})
        snapshots.append(
            {
                "snapshot_id": str(snap.get("snapshot-id")),
                "parent_snapshot_id": str(snap["parent-snapshot-id"]) if snap.get("parent-snapshot-id") else None,
                "timestamp_ms": snap.get("timestamp-ms"),
                "timestamp_iso": _ms_to_iso(snap.get("timestamp-ms")),
                "operation": summary.get("operation", "append"),
                "added_records": int(summary.get("added-records", 0)),
                "total_records": int(summary.get("total-records", 0)),
                "added_data_files": int(summary.get("added-data-files", 0)),
                "total_data_files": int(summary.get("total-data-files", 0)),
                "total_files_size_bytes": int(summary.get("total-files-size", 0)),
            }
        )

    latest = snapshots[-1] if snapshots else {}
    total_files = int(latest.get("total_data_files", 0))
    total_records = int(latest.get("total_records", 0))

    # Extract current schema fields (useful for showing Schema Evolution!)
    current_schema_id = meta.get("current-schema-id", 0)
    schemas = meta.get("schemas", [])
    current_schema = next((s for s in schemas if s.get("schema-id") == current_schema_id), schemas[-1] if schemas else {})
    columns = [
        {"id": f.get("id"), "name": f.get("name"), "type": str(f.get("type")), "required": bool(f.get("required"))}
        for f in current_schema.get("fields", [])
    ]

    return {
        "exists": True,
        "table": table_name,
        "namespace": namespace,
        "metadata_location": data.get("metadata-location"),
        "format_version": meta.get("format-version", 2),
        "current_snapshot_id": str(current_snap_id) if current_snap_id else None,
        "snapshot_count": len(snapshots),
        "total_records": total_records,
        "total_data_files": total_files,
        "avg_records_per_file": round(total_records / total_files, 1) if total_files > 0 else 0.0,
        "needs_compaction": total_files >= 4,
        "schema_id": current_schema_id,
        "schema_versions_count": len(schemas),
        "columns": columns,
        "snapshots": list(reversed(snapshots)),  # newest first
    }


def list_lakehouse_overview() -> list[dict[str, Any]]:
    return [get_table_metadata(t) for t in MANAGED_TABLES]


def query_iceberg_table(
    table_name: str,
    limit: int = 50,
    snapshot_id: str | None = None,
    account_id: str | None = None,
) -> dict[str, Any]:
    """Queries an Apache Iceberg table directly via DuckDB, supporting Snapshot Time Travel."""
    if table_name not in MANAGED_TABLES:
        raise ValueError(f"Unsupported Iceberg table: {table_name}")

    meta = get_table_metadata(table_name)
    if not meta["exists"] or not meta.get("current_snapshot_id"):
        return {"table": table_name, "snapshot_id": snapshot_id, "row_count": 0, "rows": []}

    metadata_loc = meta["metadata_location"]
    conn = get_duckdb_s3_conn()
    try:
        if snapshot_id:
            scan_expr = f"iceberg_scan('{metadata_loc}', snapshot_from_id := {int(snapshot_id)})"
        else:
            scan_expr = f"iceberg_scan('{metadata_loc}')"

        where_clause = ""
        params: list[Any] = []
        if account_id:
            where_clause = "WHERE account_id = ?"
            params.append(account_id)

        # Total row count in this snapshot
        count_row = conn.execute(f"SELECT COUNT(*) FROM {scan_expr} {where_clause}", params).fetchone()
        total_rows = int(count_row[0]) if count_row else 0

        order_col = (
            "event_time DESC"
            if table_name == "enriched_transactions"
            else ("alert_time DESC" if table_name == "fraud_alerts" else "rejected_at DESC")
        )
        cur = conn.execute(
            f"SELECT * FROM {scan_expr} {where_clause} ORDER BY {order_col} LIMIT {int(limit)}",
            params,
        )
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
        return {
            "table": table_name,
            "snapshot_id": snapshot_id or meta["current_snapshot_id"],
            "metadata_location": metadata_loc,
            "total_rows_in_snapshot": total_rows,
            "returned_rows": len(rows),
            "rows": rows,
        }
    finally:
        conn.close()


def compare_snapshots(table_name: str, snapshot_from: str, snapshot_to: str) -> dict[str, Any]:
    """Time Travel Audit: compares two Iceberg snapshots to show exact row delta."""
    before = query_iceberg_table(table_name, limit=20, snapshot_id=snapshot_from)
    after = query_iceberg_table(table_name, limit=20, snapshot_id=snapshot_to)
    return {
        "table": table_name,
        "snapshot_from": snapshot_from,
        "snapshot_to": snapshot_to,
        "rows_before": before["total_rows_in_snapshot"],
        "rows_after": after["total_rows_in_snapshot"],
        "row_delta": after["total_rows_in_snapshot"] - before["total_rows_in_snapshot"],
        "sample_before": before["rows"][:5],
        "sample_after": after["rows"][:5],
    }


def get_account_cold_profile(account_id: str) -> dict[str, Any]:
    """Historical Cold-Path profile for an account (consumed by LangGraph AI Fraud Copilot)."""
    tx_meta = get_table_metadata("enriched_transactions")
    alert_meta = get_table_metadata("fraud_alerts")

    profile: dict[str, Any] = {
        "account_id": account_id,
        "source": "apache_iceberg_cold_lakehouse",
        "iceberg_tx_snapshot_id": tx_meta.get("current_snapshot_id"),
        "iceberg_alert_snapshot_id": alert_meta.get("current_snapshot_id"),
        "historical_tx_count": 0,
        "historical_total_idr": 0.0,
        "historical_avg_idr": 0.0,
        "historical_max_idr": 0.0,
        "distinct_cities": [],
        "distinct_channels": [],
        "historical_alert_count": 0,
        "historical_rules_triggered": [],
    }

    conn = get_duckdb_s3_conn()
    try:
        if tx_meta["exists"] and tx_meta.get("current_snapshot_id"):
            loc = tx_meta["metadata_location"]
            agg = conn.execute(
                f"""
                SELECT
                    COUNT(*) AS cnt,
                    COALESCE(SUM(amount_idr), 0.0) AS total_idr,
                    COALESCE(AVG(amount_idr), 0.0) AS avg_idr,
                    COALESCE(MAX(amount_idr), 0.0) AS max_idr
                FROM iceberg_scan('{loc}')
                WHERE account_id = ?
                """,
                [account_id],
            ).fetchone()
            if agg:
                profile["historical_tx_count"] = int(agg[0])
                profile["historical_total_idr"] = round(float(agg[1]), 2)
                profile["historical_avg_idr"] = round(float(agg[2]), 2)
                profile["historical_max_idr"] = round(float(agg[3]), 2)

            cities = conn.execute(
                f"SELECT DISTINCT tx_city FROM iceberg_scan('{loc}') WHERE account_id = ? LIMIT 20",
                [account_id],
            ).fetchall()
            profile["distinct_cities"] = [r[0] for r in cities if r[0]]

            channels = conn.execute(
                f"SELECT DISTINCT channel FROM iceberg_scan('{loc}') WHERE account_id = ? LIMIT 10",
                [account_id],
            ).fetchall()
            profile["distinct_channels"] = [r[0] for r in channels if r[0]]

        if alert_meta["exists"] and alert_meta.get("current_snapshot_id"):
            aloc = alert_meta["metadata_location"]
            a_rows = conn.execute(
                f"""
                SELECT rule_code, COUNT(*) AS cnt
                FROM iceberg_scan('{aloc}')
                WHERE account_id = ?
                GROUP BY rule_code
                """,
                [account_id],
            ).fetchall()
            profile["historical_alert_count"] = sum(int(r[1]) for r in a_rows)
            profile["historical_rules_triggered"] = [{"rule_code": r[0], "count": int(r[1])} for r in a_rows]
    finally:
        conn.close()

    return profile
