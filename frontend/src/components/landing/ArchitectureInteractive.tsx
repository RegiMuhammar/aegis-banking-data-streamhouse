"use client";

import React, { useState } from "react";
import {
  ClickHouseIcon,
  DebeziumIcon,
  FlinkIcon,
  GraphNodeIcon,
  IcebergIcon,
  PostgresIcon,
  RedpandaIcon,
} from "./TechIcons";

interface ArchNode {
  id: string;
  label: string;
  tech: string;
  metric: string;
  summary: string;
  artifacts: string[];
  icon: React.ReactNode;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: "cdc",
    label: "OLTP & CDC",
    tech: "PostgreSQL 16 + Debezium",
    metric: "WAL Logical",
    summary: "Captures live card freezes, limit edits, and merchant bans directly from PostgreSQL WAL.",
    artifacts: ["dbz_corebanking_pub", "cdc.corebanking.*"],
    icon: <PostgresIcon className="h-5 w-5" />,
  },
  {
    id: "redpanda",
    label: "Event Backbone",
    tech: "Redpanda + Schema Reg.",
    metric: "BACKWARD JSON",
    summary: "Durable 10-topic log partitioned by card_id with shift-left JSON Schema enforcement.",
    artifacts: ["raw.payment.transactions", "curated.* & dlq.*"],
    icon: <RedpandaIcon className="h-5 w-5" />,
  },
  {
    id: "flink",
    label: "Unified Compute",
    tech: "Apache Flink 1.19 SQL",
    metric: "314–815 ms",
    summary: "Single pipeline running DLQ gatekeeping, 4-table CDC Temporal Join, and 4 stateful fraud rules.",
    artifacts: ["streamhouse_pipeline.sql", "iceberg_cold_sink.sql"],
    icon: <FlinkIcon className="h-5 w-5" />,
  },
  {
    id: "hot",
    label: "Hot Serving",
    tech: "ClickHouse 24.8",
    metric: "<1s · TTL 7–30d",
    summary: "Native Kafka Engine Materialized Views power live alerts and ReplacingMergeTree account state.",
    artifacts: ["hot_fraud_alerts", "hot_account_risk_state"],
    icon: <ClickHouseIcon className="h-5 w-5" />,
  },
  {
    id: "cold",
    label: "Cold Lakehouse",
    tech: "Iceberg v2 + MinIO + DuckDB",
    metric: "20s Snapshots",
    summary: "Partitioned Parquet + ZSTD open tables with snapshot Time Travel, compaction, and S3-ready env.",
    artifacts: ["iceberg.streamhouse.*", "PyIceberg Compaction"],
    icon: <IcebergIcon className="h-5 w-5" />,
  },
  {
    id: "ai",
    label: "Apps & AI Copilot",
    tech: "FastAPI SSE + LangGraph",
    metric: "Groq 120B",
    summary: "Streams 6-stage live trace logs to Next.js and fuses Hot + Cold context for automated verdicts.",
    artifacts: ["/api/v1/stream/logs", "4-Node Copilot Graph"],
    icon: <GraphNodeIcon className="h-5 w-5" />,
  },
];

export function ArchitectureInteractive() {
  const [activeId, setActiveId] = useState<string>("flink");
  const selected = ARCH_NODES.find((n) => n.id === activeId) || ARCH_NODES[2];

  return (
    <div className="space-y-5">
      {/* Mermaid-Inspired Visual Flowchart Diagram */}
      <div className="rounded-xl border border-slate-800 bg-[#0F1E36] p-5 shadow-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-[11px] text-blue-300">
            INTERACTIVE STREAMHOUSE TOPOLOGY (CLICK ANY NODE)
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
            <DebeziumIcon className="h-3.5 w-3.5 text-blue-400" />
            Single Compute · Dual Materialization
          </span>
        </div>

        {/* Visual Directed Node Chain */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {ARCH_NODES.map((node, idx) => {
            const isSelected = node.id === activeId;
            return (
              <div key={node.id} className="relative flex items-stretch">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveId(node.id)}
                  className={`flex w-full flex-col justify-between rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? "border-blue-400 bg-[#17315A] text-white ring-1 ring-blue-400"
                      : "border-slate-700/80 bg-[#0B172A] text-slate-200 hover:border-slate-500"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-md border ${
                        isSelected
                          ? "border-blue-400/50 bg-blue-500/20 text-blue-200"
                          : "border-slate-700 bg-slate-800/80 text-blue-300"
                      }`}
                    >
                      {node.icon}
                    </span>
                    <span className="font-mono text-[10px] text-blue-300">{node.metric}</span>
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-semibold text-white">{node.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{node.tech}</div>
                  </div>
                </button>
                {idx < ARCH_NODES.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden items-center px-0.5 text-blue-400 lg:flex"
                  >
                    <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" fill="none">
                      <path
                        d="M2 7h9M8 4l3 3-3 3"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Compact Selected Node Detail Strip */}
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-lg border border-slate-700/80 bg-[#0A1424] px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{selected.label}</span>
              <span className="font-mono text-xs text-blue-300">{selected.tech}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{selected.summary}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selected.artifacts.map((a) => (
              <span
                key={a}
                className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 2 Compact Key Architectural Principles */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#0F1E36]/70 px-4 py-3.5">
          <div className="text-xs font-semibold text-white">Single Compute, Not Lambda</div>
          <p className="mt-1 text-xs text-slate-300">
            One Flink SQL codebase feeds both ClickHouse Hot (&lt;1s) and Apache Iceberg Cold (20s),
            eliminating batch/stream metric drift.
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0F1E36]/70 px-4 py-3.5">
          <div className="text-xs font-semibold text-white">MinIO to AWS S3 via .env Only</div>
          <p className="mt-1 text-xs text-slate-300">
            S3 endpoints live in environment config, and Debezium Server folders are modular for
            plugging in a second OLTP database.
          </p>
        </div>
      </div>
    </div>
  );
}
