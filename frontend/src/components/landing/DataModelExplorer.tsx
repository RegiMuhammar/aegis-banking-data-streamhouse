"use client";

import React, { useState } from "react";
import { ClickHouseIcon, IcebergIcon, PostgresIcon, RedpandaIcon } from "./TechIcons";

type LayerKey = "postgres" | "redpanda" | "clickhouse" | "iceberg";

interface ErdColumn {
  key?: "PK" | "FK";
  name: string;
  type: string;
}

interface ErdTableDef {
  name: string;
  x: number;
  y: number;
  width: number;
  columns: ErdColumn[];
}

interface TopicRow {
  topic: string;
  stage: string;
  key: string;
  cleanup: string;
  fields: string;
}

/* ========================================================================= */
/* 1. POSTGRESQL CORE BANKING OLTP TABLES (ERD)                              */
/* ========================================================================= */
const POSTGRES_TABLES: ErdTableDef[] = [
  {
    name: "customers",
    x: 24,
    y: 20,
    width: 264,
    columns: [
      { key: "PK", name: "customer_id", type: "varchar(36)" },
      { name: "full_name", type: "varchar(120)" },
      { name: "kyc_tier", type: "varchar(20)" },
      { name: "home_city", type: "varchar(64)" },
      { name: "home_lat", type: "float8" },
      { name: "home_lon", type: "float8" },
      { name: "avg_tx_amount_30d", type: "float8" },
      { name: "risk_status", type: "varchar(20)" },
    ],
  },
  {
    name: "merchants",
    x: 24,
    y: 264,
    width: 264,
    columns: [
      { key: "PK", name: "merchant_id", type: "varchar(36)" },
      { name: "merchant_name", type: "varchar(140)" },
      { name: "mcc_code", type: "varchar(8)" },
      { name: "mcc_risk_tier", type: "varchar(20)" },
      { name: "city", type: "varchar(64)" },
      { name: "is_blacklisted", type: "boolean" },
    ],
  },
  {
    name: "accounts",
    x: 362,
    y: 44,
    width: 264,
    columns: [
      { key: "PK", name: "account_id", type: "varchar(36)" },
      { key: "FK", name: "customer_id", type: "varchar(36)" },
      { name: "account_number", type: "varchar(32)" },
      { name: "currency", type: "varchar(8)" },
      { name: "balance", type: "float8" },
      { name: "daily_limit", type: "float8" },
      { name: "status", type: "varchar(20)" },
    ],
  },
  {
    name: "cards",
    x: 700,
    y: 20,
    width: 256,
    columns: [
      { key: "PK", name: "card_id", type: "varchar(36)" },
      { key: "FK", name: "account_id", type: "varchar(36)" },
      { name: "card_number_masked", type: "varchar(24)" },
      { name: "card_network", type: "varchar(20)" },
      { name: "card_type", type: "varchar(20)" },
      { name: "status", type: "varchar(20)" },
    ],
  },
  {
    name: "fraud_case_actions",
    x: 700,
    y: 224,
    width: 256,
    columns: [
      { key: "PK", name: "action_id", type: "varchar(36)" },
      { key: "FK", name: "account_id", type: "varchar(36)" },
      { key: "FK", name: "card_id", type: "varchar(36)" },
      { name: "alert_id", type: "varchar(64)" },
      { name: "tx_id", type: "varchar(64)" },
      { name: "decision", type: "varchar(32)" },
      { name: "actor", type: "varchar(64)" },
    ],
  },
];

/* ========================================================================= */
/* 2. REDPANDA STREAMING TOPICS (TABLE LIST)                                 */
/* ========================================================================= */
const REDPANDA_TOPICS: TopicRow[] = [
  {
    topic: "cdc.corebanking.customers",
    stage: "CDC",
    key: "customer_id",
    cleanup: "compact",
    fields: "customer_id, kyc_tier, home_city, avg_tx_amount_30d, risk_status",
  },
  {
    topic: "cdc.corebanking.accounts",
    stage: "CDC",
    key: "account_id",
    cleanup: "compact",
    fields: "account_id, customer_id, balance, daily_limit, status",
  },
  {
    topic: "cdc.corebanking.cards",
    stage: "CDC",
    key: "card_id",
    cleanup: "compact",
    fields: "card_id, account_id, card_network, card_type, status",
  },
  {
    topic: "cdc.corebanking.merchants",
    stage: "CDC",
    key: "merchant_id",
    cleanup: "compact",
    fields: "merchant_id, mcc_code, mcc_risk_tier, city, is_blacklisted",
  },
  {
    topic: "cdc.corebanking.fraud_case_actions",
    stage: "CDC",
    key: "action_id",
    cleanup: "delete",
    fields: "action_id, alert_id, account_id, card_id, decision, actor",
  },
  {
    topic: "raw.payment.transactions",
    stage: "Raw",
    key: "card_id",
    cleanup: "delete",
    fields: "tx_id, card_id, merchant_id, amount, currency, channel, event_time",
  },
  {
    topic: "curated.payment.enriched_transactions",
    stage: "Curated",
    key: "account_id",
    cleanup: "delete",
    fields: "tx_id, account_id, amount_idr, card_status, daily_limit, risk_score",
  },
  {
    topic: "curated.risk.fraud_alerts",
    stage: "Curated",
    key: "account_id",
    cleanup: "delete",
    fields: "alert_id, tx_id, account_id, rule_code, severity, risk_score",
  },
  {
    topic: "curated.risk.account_live_state",
    stage: "Curated",
    key: "account_id",
    cleanup: "compact",
    fields: "account_id, current_risk_level, max_risk_score, tx_count_window",
  },
  {
    topic: "dlq.payment.transactions",
    stage: "DLQ",
    key: "tx_id",
    cleanup: "delete",
    fields: "tx_id, card_id, error_code, error_reason, raw_payload, rejected_at",
  },
];

/* ========================================================================= */
/* 3. CLICKHOUSE HOT SERVING TABLES (ERD)                                    */
/* ========================================================================= */
const CLICKHOUSE_TABLES: ErdTableDef[] = [
  {
    name: "hot_account_risk_state",
    x: 24,
    y: 20,
    width: 268,
    columns: [
      { key: "PK", name: "account_id", type: "string" },
      { name: "customer_name", type: "string" },
      { name: "current_risk_level", type: "string" },
      { name: "max_risk_score", type: "int32" },
      { name: "tx_count_window", type: "uint64" },
      { name: "tx_amount_idr_window", type: "float64" },
    ],
  },
  {
    name: "hot_dlq_events",
    x: 24,
    y: 220,
    width: 268,
    columns: [
      { key: "PK", name: "tx_id", type: "string" },
      { name: "card_id", type: "string" },
      { name: "error_code", type: "string" },
      { name: "error_reason", type: "string" },
      { name: "rejected_at", type: "datetime64" },
    ],
  },
  {
    name: "hot_recent_transactions",
    x: 360,
    y: 20,
    width: 268,
    columns: [
      { key: "PK", name: "tx_id", type: "string" },
      { key: "FK", name: "account_id", type: "string" },
      { name: "card_id", type: "string" },
      { name: "merchant_name", type: "string" },
      { name: "amount_idr", type: "float64" },
      { name: "card_status", type: "string" },
      { name: "is_flagged", type: "uint8" },
      { name: "risk_score", type: "int32" },
      { name: "event_time", type: "datetime64" },
    ],
  },
  {
    name: "hot_fraud_alerts",
    x: 696,
    y: 20,
    width: 268,
    columns: [
      { key: "PK", name: "alert_id", type: "string" },
      { key: "FK", name: "tx_id", type: "string" },
      { key: "FK", name: "account_id", type: "string" },
      { name: "rule_code", type: "string" },
      { name: "severity", type: "string" },
      { name: "risk_score", type: "int32" },
      { name: "processing_latency_ms", type: "int64" },
      { name: "alert_time", type: "datetime64" },
    ],
  },
];

/* ========================================================================= */
/* 4. APACHE ICEBERG OPEN LAKEHOUSE TABLES (ERD)                             */
/* ========================================================================= */
const ICEBERG_TABLES: ErdTableDef[] = [
  {
    name: "enriched_transactions",
    x: 24,
    y: 20,
    width: 280,
    columns: [
      { key: "PK", name: "tx_id", type: "string" },
      { name: "account_id", type: "string" },
      { name: "card_id", type: "string" },
      { name: "customer_id", type: "string" },
      { name: "merchant_id", type: "string" },
      { name: "amount_idr", type: "double" },
      { name: "daily_limit", type: "double" },
      { name: "risk_score", type: "int" },
      { name: "event_date", type: "string" },
    ],
  },
  {
    name: "fraud_alerts",
    x: 354,
    y: 20,
    width: 280,
    columns: [
      { key: "PK", name: "alert_id", type: "string" },
      { key: "FK", name: "tx_id", type: "string" },
      { name: "account_id", type: "string" },
      { name: "card_id", type: "string" },
      { name: "rule_code", type: "string" },
      { name: "severity", type: "string" },
      { name: "risk_score", type: "int" },
      { name: "alert_date", type: "string" },
    ],
  },
  {
    name: "dlq_transactions",
    x: 684,
    y: 20,
    width: 280,
    columns: [
      { key: "PK", name: "tx_id", type: "string" },
      { name: "card_id", type: "string" },
      { name: "account_id", type: "string" },
      { name: "error_code", type: "string" },
      { name: "error_reason", type: "string" },
      { name: "raw_payload", type: "string" },
      { name: "rejected_date", type: "string" },
    ],
  },
];

/* ========================================================================= */
/* SVG ERD TABLE & CROW'S-FOOT HELPERS                                       */
/* ========================================================================= */
const HEADER_H = 32;
const ROW_H = 24;

function OneTickRight({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="#64748B" strokeWidth="1.4">
      <line x1={x + 5} y1={y - 5} x2={x + 5} y2={y + 5} />
      <line x1={x + 9} y1={y - 5} x2={x + 9} y2={y + 5} />
    </g>
  );
}

function ManyFootLeft({
  x,
  y,
  optional = false,
}: {
  x: number;
  y: number;
  optional?: boolean;
}) {
  return (
    <g stroke="#64748B" strokeWidth="1.4" fill="none">
      <path d={`M ${x} ${y - 5.5} L ${x - 10} ${y} L ${x} ${y + 5.5}`} />
      {optional ? (
        <circle cx={x - 13.5} cy={y} r="3" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.3" />
      ) : (
        <line x1={x - 11} y1={y - 5} x2={x - 11} y2={y + 5} />
      )}
    </g>
  );
}

function ManyFootRight({
  x,
  y,
  optional = false,
}: {
  x: number;
  y: number;
  optional?: boolean;
}) {
  return (
    <g stroke="#64748B" strokeWidth="1.4" fill="none">
      <path d={`M ${x} ${y - 5.5} L ${x + 10} ${y} L ${x} ${y + 5.5}`} />
      {optional ? (
        <circle cx={x + 13.5} cy={y} r="3" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.3" />
      ) : (
        <line x1={x + 11} y1={y - 5} x2={x + 11} y2={y + 5} />
      )}
    </g>
  );
}

function SvgErdTable({ table }: { table: ErdTableDef }) {
  const totalH = HEADER_H + table.columns.length * ROW_H;
  const clipId = `erd-clip-${table.name}`;

  return (
    <g transform={`translate(${table.x}, ${table.y})`}>
      <defs>
        <clipPath id={clipId}>
          <rect width={table.width} height={totalH} rx="10" />
        </clipPath>
      </defs>

      {/* Card Body + Shadow */}
      <rect
        width={table.width}
        height={totalH}
        rx="10"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1.2"
      />

      <g clipPath={`url(#${clipId})`}>
        {/* Table Header Bar */}
        <rect width={table.width} height={HEADER_H} fill="#F1F5F9" />
        <line x1="0" y1="0" x2={table.width} y2="0" stroke="#1664FF" strokeWidth="3" />
        <line x1="0" y1={HEADER_H} x2={table.width} y2={HEADER_H} stroke="#CBD5E1" strokeWidth="1" />
        <text
          x="12"
          y="21"
          fill="#0F172A"
          fontSize="12"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {table.name}
        </text>

        {/* Column Rows */}
        {table.columns.map((col, idx) => {
          const ry = HEADER_H + idx * ROW_H;
          return (
            <g key={col.name} transform={`translate(0, ${ry})`}>
              {idx > 0 && (
                <line
                  x1="0"
                  y1="0"
                  x2={table.width}
                  y2="0"
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
              )}
              {col.key && (
                <g transform="translate(10, 5)">
                  <rect
                    width="22"
                    height="14"
                    rx="3"
                    fill={col.key === "PK" ? "#DBEAFE" : "#ECFDF5"}
                  />
                  <text
                    x="11"
                    y="10.2"
                    textAnchor="middle"
                    fill={col.key === "PK" ? "#1D4ED8" : "#047857"}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {col.key}
                  </text>
                </g>
              )}
              <text
                x="38"
                y="15.5"
                fill="#0F172A"
                fontSize="11"
                fontWeight={col.key ? "600" : "400"}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {col.name}
              </text>
              <text
                x={table.width - 12}
                y="15.5"
                textAnchor="end"
                fill="#64748B"
                fontSize="10.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {col.type}
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
}

function MobileErdCards({ tables }: { tables: ErdTableDef[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden">
      {tables.map((t) => (
        <div
          key={t.name}
          className="overflow-hidden rounded-xl border border-slate-300 bg-white"
        >
          <div className="border-t-2 border-t-[#1664FF] border-b border-b-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs font-bold text-ink">
            {t.name}
          </div>
          <div className="divide-y divide-slate-100">
            {t.columns.map((c) => (
              <div
                key={c.name}
                className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-[11px]"
              >
                <span className="flex items-center gap-2 text-ink">
                  {c.key ? (
                    <span
                      className={`inline-block w-6 rounded px-1 py-0.5 text-center text-[9px] font-bold ${
                        c.key === "PK"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {c.key}
                    </span>
                  ) : (
                    <span className="inline-block w-6" aria-hidden="true" />
                  )}
                  <span className={c.key ? "font-semibold" : ""}>{c.name}</span>
                </span>
                <span className="text-slate-500">{c.type}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const LAYER_TABS: { key: LayerKey; label: string; icon: React.ReactNode }[] = [
  { key: "postgres", label: "Core Banking OLTP", icon: <PostgresIcon className="h-4 w-4" /> },
  { key: "redpanda", label: "Streaming Topics", icon: <RedpandaIcon className="h-4 w-4" /> },
  { key: "clickhouse", label: "Hot Serving", icon: <ClickHouseIcon className="h-4 w-4" /> },
  { key: "iceberg", label: "Open Lakehouse", icon: <IcebergIcon className="h-4 w-4" /> },
];

export function DataModelExplorer() {
  const [layer, setLayer] = useState<LayerKey>("postgres");

  return (
    <div className="space-y-4">
      {/* Clean Minimal Layer Tabs */}
      <div
        role="tablist"
        aria-label="Data model layers"
        className="flex flex-wrap gap-2"
      >
        {LAYER_TABS.map((tab) => {
          const active = tab.key === layer;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setLayer(tab.key)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-ink bg-ink text-white"
                  : "border-slate-200 bg-surface text-muted hover:border-slate-300 hover:text-ink"
              }`}
            >
              <span className={active ? "text-blue-300" : "text-accent"}>
                {tab.icon}
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: POSTGRESQL OLTP ERD                                          */}
      {/* =================================================================== */}
      {layer === "postgres" && (
        <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-6">
          <div className="hidden md:block">
            <svg
              viewBox="0 0 996 456"
              className="block h-auto w-full"
              role="img"
              aria-label="Entity-relationship diagram for Core Banking OLTP tables: customers, accounts, cards, merchants, and fraud_case_actions"
            >
              {/* Crow's-Foot Relationship Connectors */}
              <g fill="none" stroke="#64748B" strokeWidth="1.4">
                {/* 1. customers.customer_id (288, 64) ||---< accounts.customer_id (362, 112) */}
                <path d="M 288 64 L 317 64 Q 325 64 325 72 L 325 104 Q 325 112 333 112 L 362 112" />

                {/* 2. accounts.account_id (626, 88) ||---< cards.account_id (700, 88) */}
                <line x1="626" y1="88" x2="700" y2="88" />

                {/* 3. accounts.account_id (626, 88) ||---< fraud_case_actions.account_id (700, 292) */}
                <path d="M 656 88 L 656 284 Q 656 292 664 292 L 700 292" />

                {/* 4. cards.card_id (956, 64) ||---o< fraud_case_actions.card_id (956, 316) */}
                <path d="M 956 64 L 976 64 Q 983 64 983 71 L 983 309 Q 983 316 976 316 L 972.5 316" />
              </g>

              {/* Cardinality Symbols */}
              <OneTickRight x={288} y={64} />
              <ManyFootLeft x={362} y={112} />

              <OneTickRight x={626} y={88} />
              <ManyFootLeft x={700} y={88} />
              <ManyFootLeft x={700} y={292} />

              <OneTickRight x={956} y={64} />
              <ManyFootRight x={956} y={316} optional />

              {/* 5 ERD Tables */}
              {POSTGRES_TABLES.map((t) => (
                <SvgErdTable key={t.name} table={t} />
              ))}
            </svg>
          </div>

          <MobileErdCards tables={POSTGRES_TABLES} />
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: REDPANDA STREAMING TOPICS (CLEAN TABLE LIST)                 */}
      {/* =================================================================== */}
      {layer === "redpanda" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-4 py-3">Topic</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Policy</th>
                  <th className="px-4 py-3">Main Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {REDPANDA_TOPICS.map((row) => (
                  <tr key={row.topic} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                      {row.topic}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          row.stage === "CDC"
                            ? "bg-blue-50 text-blue-700"
                            : row.stage === "Raw"
                              ? "bg-slate-100 text-slate-700"
                              : row.stage === "Curated"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {row.stage}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{row.key}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{row.cleanup}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">
                      {row.fields}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: CLICKHOUSE HOT SERVING ERD                                   */}
      {/* =================================================================== */}
      {layer === "clickhouse" && (
        <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-6">
          <div className="hidden md:block">
            <svg
              viewBox="0 0 988 392"
              className="block h-auto w-full"
              role="img"
              aria-label="Entity-relationship diagram for ClickHouse Hot Serving tables: hot_account_risk_state, hot_recent_transactions, hot_fraud_alerts, and hot_dlq_events"
            >
              {/* Visual Reference Connectors */}
              <g fill="none" stroke="#64748B" strokeWidth="1.4">
                {/* hot_account_risk_state.account_id (292, 64) ||---< hot_recent_transactions.account_id (360, 88) */}
                <path d="M 292 64 L 318 64 Q 326 64 326 72 L 326 80 Q 326 88 334 88 L 360 88" />

                {/* hot_recent_transactions.tx_id (628, 64) ||---o< hot_fraud_alerts.tx_id (696, 88) */}
                <path d="M 628 64 L 654 64 Q 662 64 662 72 L 662 80 Q 662 88 670 88 L 696 88" />

                {/* hot_recent_transactions.account_id (628, 88) ---< hot_fraud_alerts.account_id (696, 112) */}
                <path
                  d="M 628 88 L 646 88 Q 654 88 654 96 L 654 104 Q 654 112 662 112 L 696 112"
                  strokeDasharray="3 3"
                />
              </g>

              <OneTickRight x={292} y={64} />
              <ManyFootLeft x={360} y={88} />

              <OneTickRight x={628} y={64} />
              <ManyFootLeft x={696} y={88} optional />
              <ManyFootLeft x={696} y={112} optional />

              {CLICKHOUSE_TABLES.map((t) => (
                <SvgErdTable key={t.name} table={t} />
              ))}
            </svg>
          </div>

          <MobileErdCards tables={CLICKHOUSE_TABLES} />
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: APACHE ICEBERG OPEN LAKEHOUSE ERD                            */}
      {/* =================================================================== */}
      {layer === "iceberg" && (
        <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-6">
          <div className="hidden md:block">
            <svg
              viewBox="0 0 988 288"
              className="block h-auto w-full"
              role="img"
              aria-label="Entity-relationship diagram for Open Lakehouse tables: enriched_transactions, fraud_alerts, and dlq_transactions"
            >
              {/* Visual Reference Connector: enriched_transactions.tx_id (304, 64) ||---o< fraud_alerts.tx_id (354, 88) */}
              <path
                d="M 304 64 L 321 64 Q 328 64 328 71 L 328 81 Q 328 88 335 88 L 354 88"
                fill="none"
                stroke="#64748B"
                strokeWidth="1.4"
              />
              <OneTickRight x={304} y={64} />
              <ManyFootLeft x={354} y={88} optional />

              {ICEBERG_TABLES.map((t) => (
                <SvgErdTable key={t.name} table={t} />
              ))}
            </svg>
          </div>

          <MobileErdCards tables={ICEBERG_TABLES} />
        </div>
      )}
    </div>
  );
}
