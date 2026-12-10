"use client";

import { useState } from "react";
import { AccountRiskState, DlqEvent, FraudAlert, HotOverview } from "@/lib/api";
import { formatDateTime, formatIDR, formatNumber } from "@/lib/format";

interface HotServingPanelProps {
  overview: HotOverview | null;
  alerts: FraudAlert[];
  accounts: AccountRiskState[];
  dlqEvents: DlqEvent[];
  loading: boolean;
  onInvestigateAlert: (alert: FraudAlert) => void;
  onInvestigateAccount: (account: AccountRiskState) => void;
}

function severityBadge(sev: string): string {
  const s = sev.toUpperCase();
  if (s === "CRITICAL") return "border-red-200 bg-red-50 text-red-800";
  if (s === "HIGH") return "border-amber-200 bg-amber-50 text-amber-800";
  if (s === "MEDIUM") return "border-slate-300 bg-subtle text-ink";
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

export function HotServingPanel({
  overview,
  alerts,
  accounts,
  dlqEvents,
  loading,
  onInvestigateAlert,
  onInvestigateAccount,
}: HotServingPanelProps) {
  const [subTab, setSubTab] = useState<"alerts" | "accounts" | "dlq">("alerts");
  const [ruleFilter, setRuleFilter] = useState<string>("ALL");

  const filteredAlerts =
    ruleFilter === "ALL" ? alerts : alerts.filter((a) => a.rule_code === ruleFilter);

  return (
    <div className="space-y-4">
      {/* Compact Real ClickHouse Hot Path Summary Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="text-[11px] font-medium text-muted">Enriched Tx (Hot 7d)</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
            {formatNumber(overview?.total_transactions)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="text-[11px] font-medium text-muted">Hot Fraud Alerts</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-lg font-semibold tabular-nums text-red-700">
              {formatNumber(overview?.total_alerts)}
            </span>
            <span className="font-mono text-[11px] text-muted">
              ({formatNumber(overview?.critical_alerts)} critical)
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="text-[11px] font-medium text-muted">Live Account States</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
            {formatNumber(overview?.monitored_accounts)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="text-[11px] font-medium text-muted">Shift-Left DLQ</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-800">
            {formatNumber(overview?.dlq_events)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <div className="text-[11px] font-medium text-muted">Live E2E Latency (P95)</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
            {overview && overview.p95_live_latency_ms > 0
              ? `${overview.p95_live_latency_ms} ms`
              : "N/A"}
          </div>
        </div>
      </div>

      {/* Main Hot Serving Table Container */}
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab("alerts")}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === "alerts"
                  ? "bg-ink text-white"
                  : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Live Fraud Alerts ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("accounts")}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === "accounts"
                  ? "bg-ink text-white"
                  : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Account Live Risk State ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("dlq")}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === "dlq"
                  ? "bg-ink text-white"
                  : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Shift-Left DLQ ({dlqEvents.length})
            </button>
          </div>

          {subTab === "alerts" && (
            <select
              value={ruleFilter}
              onChange={(e) => setRuleFilter(e.target.value)}
              aria-label="Filter fraud alerts by rule"
              className="min-h-[34px] rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs text-ink"
            >
              <option value="ALL">All Rules</option>
              <option value="VELOCITY_ATTACK">VELOCITY_ATTACK</option>
              <option value="IMPOSSIBLE_TRAVEL">IMPOSSIBLE_TRAVEL</option>
              <option value="SPENDING_SPIKE">SPENDING_SPIKE</option>
              <option value="COMPROMISED_ENTITY">COMPROMISED_ENTITY</option>
            </select>
          )}
        </div>

        {loading && alerts.length === 0 ? (
          <div className="px-4 py-12 text-center text-xs text-muted">
            Querying ClickHouse Hot Serving layer...
          </div>
        ) : subTab === "alerts" ? (
          <div className="max-h-[480px] overflow-auto">
            {filteredAlerts.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted">
                No fraud alerts match this filter yet. Launch an attack from the Core Banking Simulator tab to generate sub-second alerts.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                  <tr>
                    <th className="border-b border-border px-3 py-2.5">Rule & Severity</th>
                    <th className="border-b border-border px-3 py-2.5">Customer & Card</th>
                    <th className="border-b border-border px-3 py-2.5">Merchant & City</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Amount (IDR)</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Score</th>
                    <th className="border-b border-border px-3 py-2.5">Time</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAlerts.map((a) => (
                    <tr key={a.alert_id} className="hover:bg-canvas">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${severityBadge(
                              a.severity
                            )}`}
                          >
                            {a.severity}
                          </span>
                          <span className="font-mono font-semibold text-ink">{a.rule_code}</span>
                        </div>
                        <div className="mt-0.5 max-w-xs truncate text-[11px] text-muted">
                          {a.rule_description}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-ink">{a.customer_name}</div>
                        <div className="font-mono text-[11px] text-muted">
                          {a.card_id} ({a.account_id})
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="max-w-[180px] truncate text-ink">{a.merchant_name}</div>
                        <div className="font-mono text-[11px] text-muted">
                          {a.tx_city}, {a.tx_country} | MCC {a.mcc_code}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-ink">
                        {formatIDR(a.amount_idr)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-ink">
                        {a.risk_score}/100
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted">
                        <div>{formatDateTime(a.alert_time)}</div>
                        {a.processing_latency_ms < 60000 && (
                          <div className="text-[10px] text-emerald-700">
                            {a.processing_latency_ms} ms
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInvestigateAlert(a)}
                          className="min-h-[32px] rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800"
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
        ) : subTab === "accounts" ? (
          <div className="max-h-[480px] overflow-auto">
            {accounts.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted">
                No live account risk states materialized yet. Emit transactions to populate ClickHouse ReplacingMergeTree.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                  <tr>
                    <th className="border-b border-border px-3 py-2.5">Account & Customer</th>
                    <th className="border-b border-border px-3 py-2.5">Risk Level</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">1h Tx Count</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">1h Volume (IDR)</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Alerts (1h)</th>
                    <th className="border-b border-border px-3 py-2.5">Last Location</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Copilot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {accounts.map((acc) => (
                    <tr key={acc.account_id} className="hover:bg-canvas">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-ink">{acc.customer_name}</div>
                        <div className="font-mono text-[11px] text-muted">
                          {acc.account_id} | {acc.kyc_tier} | Limit {formatIDR(acc.daily_limit)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${severityBadge(
                            acc.current_risk_level
                          )}`}
                        >
                          {acc.current_risk_level} ({acc.max_risk_score})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                        {acc.tx_count_window}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                        {formatIDR(acc.tx_amount_idr_window)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-red-700">
                        {acc.alert_count_window}
                      </td>
                      <td className="px-3 py-2.5 text-muted">
                        <div>{acc.last_tx_city}</div>
                        <div className="font-mono text-[10px]">{formatDateTime(acc.updated_at)}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onInvestigateAccount(acc)}
                          className="min-h-[32px] rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-subtle"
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
        ) : (
          <div className="max-h-[480px] overflow-auto">
            {dlqEvents.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted">
                No Shift-Left Data Contract violations yet. Click &quot;Malformed Payload (DLQ)&quot; in the Simulator tab to test governance isolation.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                  <tr>
                    <th className="border-b border-border px-3 py-2.5">Error Code</th>
                    <th className="border-b border-border px-3 py-2.5">Reason</th>
                    <th className="border-b border-border px-3 py-2.5">Raw Payload</th>
                    <th className="border-b border-border px-3 py-2.5">Rejected At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dlqEvents.map((d, i) => (
                    <tr key={`${d.tx_id}_${i}`} className="hover:bg-canvas">
                      <td className="px-3 py-2.5">
                        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                          {d.error_code}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-ink">{d.error_reason}</td>
                      <td className="max-w-md truncate px-3 py-2.5 font-mono text-[11px] text-muted">
                        {d.raw_payload}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted">
                        {formatDateTime(d.rejected_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
