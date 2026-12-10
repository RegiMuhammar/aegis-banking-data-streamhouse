"""Iceberg Lakehouse Maintenance via PyIceberg: Compaction (Small Files Fix) & Zero-Downtime Schema Evolution."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from pyiceberg.catalog import load_catalog
from pyiceberg.types import BooleanType, DoubleType, LongType, StringType

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.iceberg_service import ICEBERG_NAMESPACE, MANAGED_TABLES, get_table_metadata, list_lakehouse_overview

TYPE_MAP = {
    "STRING": StringType(),
    "VARCHAR": StringType(),
    "DOUBLE": DoubleType(),
    "BIGINT": LongType(),
    "INT": LongType(),
    "BOOLEAN": BooleanType(),
}


def get_iceberg_catalog():
    """Loads the Apache Iceberg REST Catalog using S3-ready env config (MinIO local / AWS S3 prod)."""
    s = get_settings()
    props: dict[str, Any] = {
        "uri": s.iceberg_rest_external_uri,
        "s3.access-key-id": s.aws_access_key_id,
        "s3.secret-access-key": s.aws_secret_access_key,
        "s3.region": s.s3_region,
        "s3.path-style-access": "true" if s.s3_path_style_access else "false",
    }
    if s.s3_external_endpoint.strip():
        props["s3.endpoint"] = s.s3_external_endpoint.strip()
    return load_catalog("aegis_rest", **props)


def compact_iceberg_table(table_name: str) -> dict[str, Any]:
    """Coalesces fragmented streaming Parquet files into compacted files atomically via PyIceberg."""
    if table_name not in MANAGED_TABLES:
        raise ValueError(f"Unsupported Iceberg table: {table_name}")

    before = get_table_metadata(table_name)
    if not before["exists"] or before["total_records"] == 0:
        return {"status": "skipped", "reason": "Table has no records to compact yet", "before": before}

    catalog = get_iceberg_catalog()
    tbl = catalog.load_table((ICEBERG_NAMESPACE, table_name))
    arrow_tbl = tbl.scan().to_arrow()
    # Atomic overwrite rewrites all fragmented small files into 1 compacted Parquet file per partition
    tbl.overwrite(arrow_tbl)

    after = get_table_metadata(table_name)
    return {
        "status": "compacted",
        "table": table_name,
        "files_before": before["total_data_files"],
        "files_after": after["total_data_files"],
        "records_preserved": after["total_records"],
        "snapshot_before": before["current_snapshot_id"],
        "new_snapshot_id": after["current_snapshot_id"],
    }


def evolve_schema_add_column(
    table_name: str,
    column_name: str,
    col_type: str = "STRING",
    doc: str = "Added online via Iceberg Schema Evolution (zero Parquet rewrite)",
) -> dict[str, Any]:
    """Zero-downtime Apache Iceberg native schema evolution (metadata-only ADD COLUMN)."""
    if table_name not in MANAGED_TABLES:
        raise ValueError(f"Unsupported Iceberg table: {table_name}")
    if not column_name.replace("_", "").isalnum():
        raise ValueError(f"Invalid column name: {column_name}")

    ice_type = TYPE_MAP.get(col_type.upper(), StringType())
    before = get_table_metadata(table_name)
    existing_cols = {c["name"] for c in before.get("columns", [])}
    if column_name in existing_cols:
        return {
            "status": "already_exists",
            "table": table_name,
            "column": column_name,
            "schema_versions_count": before.get("schema_versions_count"),
        }

    catalog = get_iceberg_catalog()
    tbl = catalog.load_table((ICEBERG_NAMESPACE, table_name))
    with tbl.update_schema() as update:
        update.add_column(column_name, ice_type, doc=doc)

    after = get_table_metadata(table_name)
    return {
        "status": "evolved",
        "table": table_name,
        "column_added": column_name,
        "type": col_type.upper(),
        "schema_id_before": before.get("schema_id"),
        "schema_id_after": after.get("schema_id"),
        "total_columns": len(after.get("columns", [])),
    }


if __name__ == "__main__":
    action = sys.argv[1] if len(sys.argv) > 1 else "inspect"
    if action == "inspect":
        for tbl in list_lakehouse_overview():
            print(
                f"- {tbl['table']:<24} | exists={tbl['exists']} | snapshots={tbl.get('snapshot_count', 0)} "
                f"| records={tbl['total_records']} | files={tbl['total_data_files']} "
                f"| needs_compaction={tbl['needs_compaction']}"
            )
    elif action == "compact":
        target = sys.argv[2] if len(sys.argv) > 2 else "enriched_transactions"
        print(compact_iceberg_table(target))
    elif action == "evolve":
        target = sys.argv[2] if len(sys.argv) > 2 else "enriched_transactions"
        col = sys.argv[3] if len(sys.argv) > 3 else "device_os"
        print(evolve_schema_add_column(target, col, "STRING"))
