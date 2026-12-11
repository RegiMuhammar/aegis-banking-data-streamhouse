"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import { TechnicalDisclosure } from "@/components/dashboard/TechnicalDisclosure";
import { PipelineFlowMonitor } from "@/components/PipelineFlowMonitor";
import { formatDateTime, formatIDR, formatNumber } from "@/lib/format";

function severityStyle(sev: string): string {
  const s = (sev || "").toUpperCase();
  if (s === "CRITICAL") return "border-red-200 bg-red-50 text-red-700";
  if (s === "HIGH") return "border-amber-200 bg-amber-50 text-amber-800";
  if (s === "MEDIUM") return "border-border bg-subtle text-ink";
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

export default function HotPathCopilotPage() {
  const {
    telemetry,
    hotOverview,
    alerts,
    accounts,
    recentTransactions,
    dlqEvents,
    loading,
    selectedAlertId,
    investigateAlert,
    investigateAccount,
  } = useDashboard();

  const [tab, setTab] = useState<"alerts" | "accounts" | "payments" | "dlq">("alerts");
  const [ruleFilter, setRuleFilter] = useState<string>("ALL");

  const filteredAlerts = useMemo(() => {
    if (ruleFilter === "ALL") return alerts;
    return alerts.filter((a) => a.rule_code === ruleFilter);
  }, [alerts, ruleFilter]);

  const activeAlertForEvidence =
    alerts.find((a) => a.alert_id === selectedAlertId) || alerts[0] || null;

  return (
    <div className="space-y-6">
      {/* SECTION 1: COMPACT HOT PATH SUMMARY BAR */}
      <section className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted">Fraud Alerts</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {formatNumber(hotOverview?.total_alerts)}
            <span className="ml-2 text-xs font-normal text-red-700">
              {formatNumber(hotOverview?.critical_alerts)} critical
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted">Monitored Accounts</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {formatNumber(hotOverview?.monitored_accounts)}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted">P95 Latency</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {hotOverview && hotOverview.p95_live_latency_ms > 0
              ? `${hotOverview.p95_live_latency_ms} ms`
              : "N/A"}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-muted">DLQ Isolated</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            {formatNumber(hotOverview?.dlq_events)}
          </div>
        </div>
      </section>

      {/* SECTION 2: RISK TRIAGE TABLE (CLICK INVESTIGATE TO OPEN AI COPILOT DRAWER) */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "alerts", label: `Alerts (${alerts.length})` },
                { id: "accounts", label: `Accounts (${accounts.length})` },
                { id: "payments", label: `Payments (${recentTransactions.length})` },
                { id: "dlq", label: `DLQ (${dlqEvents.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "bg-blue-50 text-accent"
                    : "text-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "alerts" && (
            <select
              value={ruleFilter}
              onChange={(e) => setRuleFilter(e.target.value)}
              aria-label="Filter alerts by rule"
              className="rounded-md border border-border bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink"
            >
              <option value="ALL">All Rules</option>
              <option value="VELOCITY_ATTACK">VELOCITY_ATTACK</option>
              <option value="IMPOSSIBLE_TRAVEL">IMPOSSIBLE_TRAVEL</option>
              <option value="SPENDING_SPIKE">SPENDING_SPIKE</option>
              <option value="COMPROMISED_ENTITY">COMPROMISED_ENTITY</option>
            </select>
          )}
        </div>

        {loading && alerts.length === 0 && recentTransactions.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-muted">
            Querying ClickHouse Hot Serving...
          </div>
        ) : tab === "alerts" ? (
          <div className="max-h-[520px] overflow-auto">
            {filteredAlerts.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                <p>No fraud alerts yet.</p>
                <Link
                  href="/dashboard/core-banking"
                  className="mt-3 inline-block rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Trigger Scenario in Core Banking
                </Link>
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Rule &amp; Severity</th>
                    <th className="border-b border-border px-4 py-2.5">Customer &amp; Card</th>
                    <th className="border-b border-border px-4 py-2.5">Merchant</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Amount</th>
                    <th className="border-b border-border px-4 py-2.5">Time</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">AI Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAlerts.map((a, idx) => (
                    <tr key={`${a.alert_id}_${a.alert_time}_${idx}`} className="hover:bg-canvas">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${severityStyle(
                              a.severity
                            )}`}
                          >
                            {a.severity}
                          </span>
                          <span className="font-mono font-medium text-ink">
                            {a.rule_code}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{a.customer_name}</div>
                        <div className="font-mono text-[11px] text-muted">{a.card_id}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[180px] truncate text-ink">{a.merchant_name}</div>
                        <div className="text-[11px] text-muted">{a.tx_city}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {formatIDR(a.amount_idr)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted">
                        {formatDateTime(a.alert_time)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => investigateAlert(a)}
                          className="rounded-md bg-accent px-3 py-1 text-xs font-medium text-white hover:bg-blue-800"
                        >
                          Investigate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : tab === "accounts" ? (
          <div className="max-h-[520px] overflow-auto">
            {accounts.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                No account risk profiles materialized yet.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Account</th>
                    <th className="border-b border-border px-4 py-2.5">Risk Level</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">1h Volume</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Alerts</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">AI Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {accounts.map((acc) => (
                    <tr key={acc.account_id} className="hover:bg-canvas">
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{acc.customer_name}</div>
                        <div className="font-mono text-[11px] text-muted">
                          {acc.account_id} · {acc.last_tx_city}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${severityStyle(
                            acc.current_risk_level
                          )}`}
                        >
                          {acc.current_risk_level} ({acc.max_risk_score})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {formatIDR(acc.tx_amount_idr_window)} ({acc.tx_count_window} tx)
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-red-700">
                        {acc.alert_count_window}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => investigateAccount(acc)}
                          className="rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-accent hover:bg-blue-50"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : tab === "payments" ? (
          <div className="max-h-[520px] overflow-auto">
            {recentTransactions.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                No recent enriched payments yet.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Customer</th>
                    <th className="border-b border-border px-4 py-2.5">Merchant</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Amount</th>
                    <th className="border-b border-border px-4 py-2.5">Status</th>
                    <th className="border-b border-border px-4 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentTransactions.map((tx, idx) => (
                    <tr key={`${tx.tx_id}_${tx.processed_at}_${idx}`} className="hover:bg-canvas">
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{tx.customer_name}</div>
                        <div className="font-mono text-[11px] text-muted">{tx.card_id}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[200px] truncate text-ink">{tx.merchant_name}</div>
                        <div className="text-[11px] text-muted">
                          {tx.channel} · {tx.tx_city}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {formatIDR(tx.amount_idr)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            tx.is_flagged
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {tx.is_flagged ? "FLAGGED" : "CLEARED"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted">
                        {formatDateTime(tx.event_time)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="max-h-[520px] overflow-auto">
            {dlqEvents.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                No quarantined payloads yet.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Code</th>
                    <th className="border-b border-border px-4 py-2.5">Reason</th>
                    <th className="border-b border-border px-4 py-2.5">Entity</th>
                    <th className="border-b border-border px-4 py-2.5">Rejected At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dlqEvents.map((d, i) => (
                    <tr key={`${d.tx_id}_${i}`} className="hover:bg-canvas">
                      <td className="px-4 py-3 font-mono text-amber-800">{d.error_code}</td>
                      <td className="px-4 py-3 text-ink">{d.error_reason}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted">
                        {d.card_id || "-"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-muted">
                        {formatDateTime(d.rejected_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <TechnicalDisclosure
          label="Technical Details: ClickHouse Engines, Raw Evidence JSON & Hot Logs"
          hint="Kafka Engine, ReplacingMergeTree & live stream trace"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rounded-lg border border-border bg-surface p-3.5 text-xs">
                <div className="font-semibold text-ink">Latest Alert Raw Evidence JSON</div>
                <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all rounded bg-canvas p-2.5 font-mono text-[11px] text-muted">
                  {activeAlertForEvidence?.evidence_json || "No alert evidence yet."}
                </pre>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3.5 text-xs">
                <div className="font-semibold text-ink">Latest DLQ Raw Payload</div>
                <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all rounded bg-canvas p-2.5 font-mono text-[11px] text-muted">
                  {dlqEvents[0]?.raw_payload || "No quarantined payloads yet."}
                </pre>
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
              allowedStages={["FLINK_ENGINE", "CLICKHOUSE_HOT", "COPILOT"]}
            />
          </div>
        </TechnicalDisclosure>
      </section>
    </div>
  );
}
