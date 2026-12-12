"use client";

import React from "react";
import Link from "next/link";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import { TechnicalDisclosure } from "@/components/dashboard/TechnicalDisclosure";
import { PipelineFlowMonitor } from "@/components/PipelineFlowMonitor";
import { formatNumber } from "@/lib/format";

const FRAUD_RULES = [
  {
    code: "VELOCITY_ATTACK",
    label: "Velocity & Card Testing",
    desc: "Rapid burst or micro-probe attempts within a 2-minute window.",
  },
  {
    code: "IMPOSSIBLE_TRAVEL",
    label: "Impossible Travel",
    desc: "Physical card usage over 500 km apart within 30 minutes.",
  },
  {
    code: "SPENDING_SPIKE",
    label: "Spending Spike & Limit Breach",
    desc: "Single payment exceeding daily limit or 3x customer 30-day average.",
  },
  {
    code: "COMPROMISED_ENTITY",
    label: "Frozen Card & Blacklisted Merchant",
    desc: "Attempts on blocked cards or banned high-risk merchants via live CDC.",
  },
];

export default function SystemOverviewPage() {
  const {
    telemetry,
    health,
    cards,
    hotOverview,
    alerts,
    coldTables,
    loading,
  } = useDashboard();

  const totalColdRows = coldTables.reduce(
    (sum, t) => sum + Number(t.total_records || 0),
    0
  );

  const ruleCounts: Record<string, number> = {};
  for (const row of hotOverview?.rule_breakdown || []) {
    ruleCounts[row.rule_code] = (ruleCounts[row.rule_code] || 0) + row.count;
  }
  const maxRule = Math.max(1, ...Object.values(ruleCounts));

  const pipelineNodes = [
    {
      label: "Core Banking",
      metric: `${formatNumber(cards.length)} cards`,
      ok: health?.services?.postgres?.status === "healthy",
      href: "/dashboard/core-banking",
    },
    {
      label: "Flink Stream",
      metric: `${health?.services?.flink?.running_jobs?.length ?? 0} running job`,
      ok: health?.services?.flink?.status === "healthy",
      href: "/dashboard/core-banking",
    },
    {
      label: "Hot Path & AI",
      metric: `${formatNumber(alerts.length)} alerts`,
      ok: health?.services?.clickhouse_hot?.status === "healthy",
      href: "/dashboard/hot-path",
    },
    {
      label: "Cold Lakehouse",
      metric: `${formatNumber(totalColdRows)} rows`,
      ok: health?.services?.iceberg_cold?.status === "healthy",
      href: "/dashboard/cold-lakehouse",
    },
  ];

  const pgCounts = health?.services?.postgres?.counts || {};
  const schemaReg = health?.services?.redpanda_schema_registry;
  const subjects = schemaReg?.subjects || [];
  const schemaCompat = schemaReg?.compatibility || "BACKWARD";
  const schemaStats = schemaReg?.validation_stats;

  return (
    <div className="space-y-6">
      {/* SECTION 1: KEY METRICS & STREAMHOUSE FLOW */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="text-xs font-medium text-muted">Processed Payments</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {loading && !hotOverview ? "..." : formatNumber(hotOverview?.total_transactions)}
            </div>
            <div className="mt-1 text-xs text-muted">
              {formatNumber(hotOverview?.monitored_accounts)} monitored accounts
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-muted">Fraud Alerts</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {loading && !hotOverview ? "..." : formatNumber(hotOverview?.total_alerts)}
            </div>
            <div className="mt-1 text-xs text-red-700">
              {formatNumber(hotOverview?.critical_alerts)} critical
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-muted">Detection Latency (P95)</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {hotOverview && hotOverview.p95_live_latency_ms > 0
                ? `${hotOverview.p95_live_latency_ms} ms`
                : "N/A"}
            </div>
            <div className="mt-1 text-xs text-muted">Sub-second target</div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-muted">Quarantined (DLQ)</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
              {loading && !hotOverview ? "..." : formatNumber(hotOverview?.dlq_events)}
            </div>
            <div className="mt-1 text-xs text-muted">Invalid payloads blocked</div>
          </div>
        </div>

        {/* Clean Clickable Pipeline Strip */}
        <div className="grid grid-cols-2 gap-3 border-t border-border bg-canvas/50 p-4 sm:grid-cols-4">
          {pipelineNodes.map((node) => (
            <Link
              key={node.label}
              href={node.href}
              className="flex items-center justify-between rounded-lg border border-border bg-surface px-3.5 py-2.5 transition-colors hover:border-blue-300 hover:bg-blue-50/30"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      health ? (node.ok ? "bg-emerald-500" : "bg-amber-500") : "bg-slate-300"
                    }`}
                  />
                  {node.label}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted">
                  {node.metric}
                </div>
              </div>
              <span className="text-xs text-muted">&rsaquo;</span>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 2: ACTIVE FRAUD RULES & ON-DEMAND TECHNICAL TRACE */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Active Fraud Detection Rules
            </h2>
            <p className="text-xs text-muted">
              Real-time alerts triggered across banking risk policies.
            </p>
          </div>
          <Link
            href="/dashboard/hot-path"
            className="rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            Review Alerts
          </Link>
        </div>

        <div className="divide-y divide-border px-5">
          {FRAUD_RULES.map((rule) => {
            const count = ruleCounts[rule.code] || 0;
            const pct = count > 0 ? Math.max(6, Math.round((count / maxRule) * 100)) : 0;
            return (
              <div
                key={rule.code}
                className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[1.2fr_1fr_auto] sm:items-center sm:gap-6"
              >
                <div>
                  <div className="text-xs font-semibold text-ink">{rule.label}</div>
                  <div className="mt-0.5 text-xs text-muted">{rule.desc}</div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="font-mono text-xs font-semibold tabular-nums text-ink sm:text-right">
                  {formatNumber(count)} alerts
                </div>
              </div>
            );
          })}
        </div>

        <TechnicalDisclosure
          label="Technical Pipeline & Live SSE Logs"
          hint="Subsystem health, Schema Registry, and real-time event trace"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="font-medium text-ink">PostgreSQL OLTP</div>
                <div className="mt-1 font-mono text-[11px] text-muted">
                  customers: {formatNumber(pgCounts.customers)} · cards: {formatNumber(pgCounts.cards)} · merchants: {formatNumber(pgCounts.merchants)}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">Redpanda Schema Registry</span>
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
                    {schemaCompat}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-muted" title={subjects.join(", ")}>
                  {subjects.length > 0
                    ? `${subjects.length} subjects · ${formatNumber(schemaStats?.checked ?? 0)} validated (${formatNumber(schemaStats?.invalid ?? 0)} DLQ)`
                    : "No subjects registered"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3">
                <div className="font-medium text-ink">AI Copilot Engine</div>
                <div className="mt-1 truncate font-mono text-[11px] text-muted">
                  {health?.services?.ai_copilot?.model || "rule-grounded-fallback"}
                </div>
              </div>
            </div>

            <PipelineFlowMonitor
              connected={telemetry.connected}
              stageCounts={telemetry.stageCounts}
              stageLastSeen={telemetry.stageLastSeen}
              activeStages={telemetry.activeStages}
              events={telemetry.events}
              onClearLogs={telemetry.clearLocalLogs}
              avgLiveLatencyMs={hotOverview?.avg_live_latency_ms ?? 0}
            />
          </div>
        </TechnicalDisclosure>
      </section>
    </div>
  );
}
