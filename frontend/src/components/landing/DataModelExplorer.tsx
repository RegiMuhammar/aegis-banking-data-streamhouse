"use client";

import React, { useState } from "react";
import { ClickHouseIcon, IcebergIcon, PostgresIcon, RedpandaIcon } from "./TechIcons";

type LayerKey = "postgres" | "redpanda" | "clickhouse" | "iceberg";

interface VisualEntity {
  name: string;
  tag: string;
  keyBadge: string;
  fields: string[];
  relation?: string;
}

const LAYER_META: Record<
  LayerKey,
  { label: string; note: string; icon: React.ReactNode; entities: VisualEntity[] }
> = {
  postgres: {
    label: "PostgreSQL OLTP (ER)",
    note: "REPLICA IDENTITY FULL + logical publication dbz_corebanking_pub streams WAL changes live.",
    icon: <PostgresIcon className="h-4 w-4" />,
    entities: [
      {
        name: "customers",
        tag: "CDC Master",
        keyBadge: "PK: customer_id",
        relation: "1 -> N accounts",
        fields: ["full_name", "kyc_tier", "home_city", "home_lat / lon", "avg_tx_amount_30d"],
      },
      {
        name: "accounts",
        tag: "CDC Master",
        keyBadge: "PK: account_id · FK: customer_id",
        relation: "1 -> N cards",
        fields: ["account_number", "currency", "balance", "daily_limit", "status"],
      },
      {
        name: "cards",
        tag: "CDC Master",
        keyBadge: "PK: card_id · FK: account_id",
        relation: "ISO 7812 BIN",
        fields: ["card_number_masked", "card_network", "card_type", "status (ACTIVE|FROZEN|STOLEN)"],
      },
      {
        name: "merchants",
        tag: "CDC Reference",
        keyBadge: "PK: merchant_id",
        relation: "ISO 18245 MCC",
        fields: ["merchant_name", "mcc_code", "mcc_risk_tier", "city / lat / lon", "is_blacklisted"],
      },
      {
        name: "fraud_case_actions",
        tag: "OLTP Feedback",
        keyBadge: "PK: action_id",
        relation: "Copilot / Analyst",
        fields: ["alert_id", "tx_id", "decision", "analyst_notes", "created_at"],
      },
    ],
  },
  redpanda: {
    label: "Redpanda Topics",
    note: "BACKWARD JSON Schema compatibility enforced at Schema Registry without breaking consumers.",
    icon: <RedpandaIcon className="h-4 w-4" />,
    entities: [
      {
        name: "cdc.corebanking.*",
        tag: "Compacted · 3p",
        keyBadge: "Key: entity PK",
        fields: ["before", "after", "op (c|u|d)", "ts_ms"],
      },
      {
        name: "raw.payment.transactions",
        tag: "Input · 3p",
        keyBadge: "Key: card_id",
        fields: ["tx_id", "amount / currency", "channel", "tx_lat / lon", "event_time"],
      },
      {
        name: "curated.payment.enriched_transactions",
        tag: "Curated · 3p",
        keyBadge: "Key: account_id",
        fields: ["amount_idr", "card_status", "daily_limit", "risk_score", "processing_latency_ms"],
      },
      {
        name: "curated.risk.{fraud_alerts, account_live_state}",
        tag: "Serving · 3p",
        keyBadge: "Key: account_id",
        fields: ["rule_code", "severity", "evidence_json", "1h rolling volume"],
      },
      {
        name: "dlq.payment.transactions",
        tag: "Governance · 14d",
        keyBadge: "Key: tx_id",
        fields: ["error_code", "error_reason", "raw_payload", "rejected_at"],
      },
    ],
  },
  clickhouse: {
    label: "ClickHouse Hot",
    note: "Native Kafka Engine Materialized Views + instant metadata-only ALTER TABLE schema evolution.",
    icon: <ClickHouseIcon className="h-4 w-4" />,
    entities: [
      {
        name: "hot_fraud_alerts",
        tag: "MergeTree · 30d TTL",
        keyBadge: "ORDER BY (severity, alert_time)",
        fields: ["alert_id", "rule_code", "risk_score", "evidence_json", "processing_latency_ms"],
      },
      {
        name: "hot_account_risk_state",
        tag: "ReplacingMergeTree",
        keyBadge: "ORDER BY (account_id)",
        fields: ["current_risk_level", "max_risk_score", "tx_count_window", "tx_amount_idr_window"],
      },
      {
        name: "hot_recent_transactions",
        tag: "MergeTree · 7d TTL",
        keyBadge: "ORDER BY (account_id, event_time)",
        fields: ["tx_id", "amount_idr", "merchant_name", "card_status", "is_flagged"],
      },
      {
        name: "hot_dlq_events",
        tag: "MergeTree · 14d TTL",
        keyBadge: "ORDER BY (rejected_at, error_code)",
        fields: ["tx_id", "error_code", "error_reason", "raw_payload"],
      },
    ],
  },
  iceberg: {
    label: "Apache Iceberg Cold",
    note: "Iceberg v2 Parquet + ZSTD on MinIO/S3. Field-ID tracking allows ADD COLUMN with zero file rewrite.",
    icon: <IcebergIcon className="h-4 w-4" />,
    entities: [
      {
        name: "enriched_transactions",
        tag: "Parquet + ZSTD",
        keyBadge: "PARTITION BY (event_date)",
        fields: ["29 columns", "Time Travel snapshots", "PyIceberg compaction"],
      },
      {
        name: "fraud_alerts",
        tag: "Parquet + ZSTD",
        keyBadge: "PARTITION BY (alert_date, severity)",
        fields: ["24 columns", "OJK/Compliance audit trail", "DuckDB snapshot_from_id"],
      },
      {
        name: "dlq_transactions",
        tag: "Parquet + ZSTD",
        keyBadge: "PARTITION BY (rejected_date)",
        fields: ["8 columns", "Data contract archive", "Root-cause replay"],
      },
    ],
  },
};

export function DataModelExplorer() {
  const [layer, setLayer] = useState<LayerKey>("postgres");
  const current = LAYER_META[layer];

  return (
    <div className="space-y-4">
      {/* Layer Tabs with Real Tech Icons */}
      <div
        role="tablist"
        aria-label="Data model storage layers"
        className="flex flex-wrap gap-2"
      >
        {(Object.keys(LAYER_META) as LayerKey[]).map((key) => {
          const active = key === layer;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setLayer(key)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-accent bg-ink text-white shadow-sm"
                  : "border-slate-200 bg-surface text-muted hover:border-slate-300 hover:text-ink"
              }`}
            >
              <span className={active ? "text-blue-300" : "text-accent"}>
                {LAYER_META[key].icon}
              </span>
              {LAYER_META[key].label}
            </button>
          );
        })}
      </div>

      {/* Visual ER Relationship Banner (Postgres tab) */}
      {layer === "postgres" && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200/80 bg-blue-50/50 px-4 py-2.5 font-mono text-xs text-ink">
          <span className="font-semibold text-accent">ER Flow:</span>
          <span className="rounded bg-surface px-2 py-0.5 border border-border">customers</span>
          <span className="text-accent">1 -&gt; N</span>
          <span className="rounded bg-surface px-2 py-0.5 border border-border">accounts</span>
          <span className="text-accent">1 -&gt; N</span>
          <span className="rounded bg-surface px-2 py-0.5 border border-border">cards</span>
          <span className="text-muted">+</span>
          <span className="rounded bg-surface px-2 py-0.5 border border-border">merchants</span>
          <span className="text-muted">+</span>
          <span className="rounded bg-surface px-2 py-0.5 border border-border">fraud_case_actions</span>
        </div>
      )}

      {/* Visual Entity Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {current.entities.map((ent) => (
          <div
            key={ent.name}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-surface p-4 shadow-[0_1px_4px_rgba(15,23,42,0.05)]"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="font-mono text-xs font-bold text-ink break-all">{ent.name}</div>
                <span className="shrink-0 rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                  {ent.tag}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                <span className="font-medium text-accent">{ent.keyBadge}</span>
                {ent.relation && <span className="text-muted">· {ent.relation}</span>}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
              {ent.fields.map((f) => (
                <span
                  key={f}
                  className="rounded border border-slate-200/80 bg-canvas px-2 py-0.5 font-mono text-[10px] text-ink"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="font-mono text-[11px] text-muted">{current.note}</p>
    </div>
  );
}
