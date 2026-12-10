"""PostgreSQL OLTP data access and Core Banking live mutation helpers (triggers Debezium CDC)."""

from __future__ import annotations

import uuid
from contextlib import contextmanager
from typing import Any, Iterator

import psycopg
from psycopg.rows import dict_row

from .config import get_settings


@contextmanager
def get_pg_conn() -> Iterator[psycopg.Connection]:
    conn = psycopg.connect(get_settings().postgres_dsn, row_factory=dict_row)
    try:
        yield conn
    finally:
        conn.close()


def get_table_counts() -> dict[str, int]:
    tables = ["customers", "accounts", "cards", "merchants", "fraud_case_actions"]
    counts: dict[str, int] = {}
    with get_pg_conn() as conn, conn.cursor() as cur:
        for table in tables:
            cur.execute(f"SELECT COUNT(*) AS cnt FROM {table}")
            row = cur.fetchone()
            counts[table] = int(row["cnt"]) if row else 0
    return counts


def truncate_corebanking() -> None:
    """Clears OLTP tables cleanly for demo reset/re-seeding."""
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "TRUNCATE TABLE fraud_case_actions, cards, accounts, customers, merchants RESTART IDENTITY CASCADE"
        )
        conn.commit()


def list_cards_with_context(limit: int = 50, search: str | None = None) -> list[dict[str, Any]]:
    """Returns enriched card rows for the clickable Next.js Core Banking table."""
    sql = """
        SELECT
            c.card_id,
            c.card_number_masked,
            c.card_network,
            c.card_type,
            c.status AS card_status,
            c.updated_at AS card_updated_at,
            a.account_id,
            a.account_number,
            a.currency,
            a.balance,
            a.daily_limit,
            a.status AS account_status,
            cu.customer_id,
            cu.full_name,
            cu.kyc_tier,
            cu.home_city,
            cu.home_country,
            cu.home_lat,
            cu.home_lon,
            cu.avg_tx_amount_30d,
            cu.risk_status
        FROM cards c
        JOIN accounts a ON c.account_id = a.account_id
        JOIN customers cu ON a.customer_id = cu.customer_id
    """
    params: list[Any] = []
    if search:
        sql += " WHERE cu.full_name ILIKE %s OR c.card_id ILIKE %s OR a.account_number ILIKE %s OR cu.home_city ILIKE %s"
        like = f"%{search}%"
        params.extend([like, like, like, like])
    sql += " ORDER BY c.updated_at DESC, c.card_id ASC LIMIT %s"
    params.append(limit)

    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(sql, params)
        return list(cur.fetchall())


def get_card_context(card_id: str) -> dict[str, Any] | None:
    sql = """
        SELECT
            c.card_id,
            c.card_number_masked,
            c.card_network,
            c.card_type,
            c.status AS card_status,
            a.account_id,
            a.account_number,
            a.currency,
            a.balance,
            a.daily_limit,
            a.status AS account_status,
            cu.customer_id,
            cu.full_name,
            cu.kyc_tier,
            cu.home_city,
            cu.home_country,
            cu.home_lat,
            cu.home_lon,
            cu.avg_tx_amount_30d,
            cu.risk_status
        FROM cards c
        JOIN accounts a ON c.account_id = a.account_id
        JOIN customers cu ON a.customer_id = cu.customer_id
        WHERE c.card_id = %s
    """
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(sql, (card_id,))
        return cur.fetchone()


def list_merchants(limit: int = 60, blacklisted_only: bool = False) -> list[dict[str, Any]]:
    sql = """
        SELECT
            merchant_id, merchant_name, mcc_code, mcc_description, mcc_risk_tier,
            city, country, lat, lon, is_blacklisted, updated_at
        FROM merchants
    """
    if blacklisted_only:
        sql += " WHERE is_blacklisted = TRUE"
    sql += " ORDER BY is_blacklisted DESC, mcc_risk_tier DESC, merchant_name ASC LIMIT %s"
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(sql, (limit,))
        return list(cur.fetchall())


def get_merchant(merchant_id: str) -> dict[str, Any] | None:
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM merchants WHERE merchant_id = %s", (merchant_id,))
        return cur.fetchone()


def update_card_status(card_id: str, status: str) -> dict[str, Any] | None:
    """Mutates cards.status in PostgreSQL — immediately captured by Debezium CDC."""
    status = status.upper()
    if status not in {"ACTIVE", "FROZEN", "STOLEN", "EXPIRED"}:
        raise ValueError(f"Invalid card status: {status}")
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "UPDATE cards SET status = %s WHERE card_id = %s RETURNING *",
            (status, card_id),
        )
        row = cur.fetchone()
        conn.commit()
        return row


def update_account_limit(account_id: str, daily_limit: float) -> dict[str, Any] | None:
    """Mutates accounts.daily_limit in PostgreSQL — immediately captured by Debezium CDC."""
    if daily_limit <= 0:
        raise ValueError("daily_limit must be positive")
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "UPDATE accounts SET daily_limit = %s WHERE account_id = %s RETURNING *",
            (daily_limit, account_id),
        )
        row = cur.fetchone()
        conn.commit()
        return row


def update_account_status(account_id: str, status: str) -> dict[str, Any] | None:
    """Mutates accounts.status in PostgreSQL — immediately captured by Debezium CDC."""
    status = status.upper()
    if status not in {"ACTIVE", "FROZEN", "SUSPENDED", "CLOSED"}:
        raise ValueError(f"Invalid account status: {status}")
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "UPDATE accounts SET status = %s WHERE account_id = %s RETURNING *",
            (status, account_id),
        )
        row = cur.fetchone()
        conn.commit()
        return row


def set_merchant_blacklist(merchant_id: str, is_blacklisted: bool) -> dict[str, Any] | None:
    """Mutates merchants.is_blacklisted in PostgreSQL — immediately captured by Debezium CDC."""
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "UPDATE merchants SET is_blacklisted = %s WHERE merchant_id = %s RETURNING *",
            (is_blacklisted, merchant_id),
        )
        row = cur.fetchone()
        conn.commit()
        return row


def insert_fraud_case_action(
    alert_id: str,
    tx_id: str,
    account_id: str,
    card_id: str | None,
    decision: str,
    analyst_notes: str,
    actor: str = "fraud_analyst",
) -> dict[str, Any]:
    """Persists an analyst / AI Copilot case decision back to Core Banking OLTP."""
    action_id = f"act_{uuid.uuid4().hex[:12]}"
    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO fraud_case_actions
                (action_id, alert_id, tx_id, account_id, card_id, decision, analyst_notes, actor)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (action_id, alert_id, tx_id, account_id, card_id, decision.upper(), analyst_notes, actor),
        )
        row = cur.fetchone()
        conn.commit()
        return row
