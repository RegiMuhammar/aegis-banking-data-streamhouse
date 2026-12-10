"use client";

import { useEffect, useState } from "react";
import { api, CopilotInvestigation } from "@/lib/api";
import { formatIDR } from "@/lib/format";

interface CopilotDrawerProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  investigation: CopilotInvestigation | null;
  txId: string | null;
  onClose: () => void;
  onActionRecorded: () => void;
  onNotify: (msg: string, tone?: "neutral" | "error") => void;
}

export function CopilotDrawer({
  open,
  loading,
  error,
  investigation,
  txId,
  onClose,
  onActionRecorded,
  onNotify,
}: CopilotDrawerProps) {
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState<string | null>(null);

  // Progressive disclosure: Output is expanded by default; Process & Evidence start collapsed
  const [outputOpen, setOutputOpen] = useState(true);
  const [traceOpen, setTraceOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

  // Reset disclosure states whenever a new alert investigation loads
  useEffect(() => {
    setOutputOpen(true);
    setTraceOpen(false);
    setEvidenceOpen(false);
    setExpandedNodes({});
  }, [investigation?.alert_id, investigation?.account_id, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalTraceMs = (investigation?.agent_trace || []).reduce(
    (sum, s) => sum + Number(s.elapsed_ms || 0),
    0
  );

  const toggleNode = (nodeName: string) => {
    setExpandedNodes((prev) => ({ ...prev, [nodeName]: !prev[nodeName] }));
  };

  const allProcessOpen = traceOpen && evidenceOpen;
  const handleToggleAllProcess = () => {
    const next = !allProcessOpen;
    setTraceOpen(next);
    setEvidenceOpen(next);
  };

  const handleDecision = async (decision: string) => {
    if (!investigation?.account_id) return;
    setSubmitting(decision);
    try {
      await api.recordCaseAction({
        alert_id: investigation.alert_id || `review_${investigation.account_id}`,
        tx_id: txId || "account_review",
        account_id: investigation.account_id,
        card_id: investigation.card_id,
        decision,
        analyst_notes: notes.trim() || investigation.report.executive_summary,
        apply_oltp_enforcement: decision === "BLOCK_CARD" || decision === "FREEZE_ACCOUNT",
      });
      onNotify(
        `Decision "${decision}" recorded in PostgreSQL OLTP (Debezium CDC enforcement triggered).`
      );
      setNotes("");
      onActionRecorded();
      onClose();
    } catch (err) {
      onNotify(`Failed to save decision: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setSubmitting(null);
    }
  };

  const policy = (investigation?.policy_assessment || {}) as Record<string, unknown>;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="copilot-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-border bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id="copilot-drawer-title" className="text-sm font-semibold text-ink">
              AI Fraud Investigation Copilot
            </h2>
            <p className="text-xs text-muted">
              Structured verdict upfront. Expand process trace or raw Hot/Cold evidence only when needed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] shrink-0 rounded-md border border-border px-3 py-1 text-xs font-medium text-muted hover:bg-subtle hover:text-ink"
          >
            Close (Esc)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto bg-canvas p-5">
          {loading ? (
            <div className="rounded-lg border border-border bg-surface p-6 text-xs text-muted">
              Running 4-node LangGraph investigation (Hot ClickHouse lookup, Cold Apache Iceberg scan, policy check, and Groq synthesis)...
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
              Investigation error: {error}
            </div>
          ) : !investigation ? (
            <div className="text-xs text-muted">Select an alert to investigate.</div>
          ) : (
            <>
              {/* Compact Metadata & Quick Expand Toggle Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-mono text-[11px] text-ink">
                    <strong>
                      {investigation.synthesis_mode === "groq_llm"
                        ? `Groq (${investigation.model_used})`
                        : "Fallback Analyst"}
                    </strong>
                  </span>
                  <span className="font-mono text-[11px] text-muted">
                    {investigation.account_id}
                    {investigation.card_id ? ` / ${investigation.card_id}` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleAllProcess}
                  className="rounded border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                >
                  {allProcessOpen ? "Collapse Trace & Evidence" : "Expand Trace & Evidence"}
                </button>
              </div>

              {/* ============================================================= */}
              {/* SECTION 1 (OPEN BY DEFAULT): INVESTIGATION OUTPUT RESPONSE    */}
              {/* ============================================================= */}
              <div className="rounded-lg border border-border bg-surface">
                <button
                  type="button"
                  aria-expanded={outputOpen}
                  onClick={() => setOutputOpen((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-canvas/60"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink">
                      Investigation Output
                    </span>
                    <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-800">
                      {investigation.report.verdict}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-accent">
                      {investigation.report.recommended_action}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {outputOpen ? "Hide" : "Show"}
                  </span>
                </button>

                {outputOpen && (
                  <div className="space-y-4 border-t border-border px-4 py-4 text-xs">
                    {/* Executive Summary */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                        <span className="font-medium text-ink">Summary</span>
                        <span className="font-mono">
                          Confidence: <strong className="text-ink">{investigation.report.confidence}</strong>
                        </span>
                      </div>
                      <p className="leading-relaxed text-ink">
                        {investigation.report.executive_summary}
                      </p>
                    </div>

                    {/* Key Findings */}
                    <div className="border-t border-border pt-3">
                      <h3 className="text-[11px] font-semibold text-ink">Key Findings</h3>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink">
                        {investigation.report.key_findings.map((f, i) => (
                          <li key={i} className="leading-relaxed">
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Recommended Next Steps */}
                    <div className="border-t border-border pt-3">
                      <h3 className="text-[11px] font-semibold text-ink">Recommended Next Steps</h3>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted">
                        {investigation.report.next_steps.map((s, i) => (
                          <li key={i} className="leading-relaxed">
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {investigation.report.audit_snapshot_id && (
                      <div className="border-t border-border pt-2.5 font-mono text-[11px] text-muted">
                        Iceberg Audit Snapshot Ref:{" "}
                        <span className="text-ink">{investigation.report.audit_snapshot_id}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ============================================================= */}
              {/* SECTION 2 (COLLAPSED BY DEFAULT): PROCESS & REASONING TRACE   */}
              {/* ============================================================= */}
              <div className="rounded-lg border border-border bg-surface">
                <button
                  type="button"
                  aria-expanded={traceOpen}
                  onClick={() => setTraceOpen((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-canvas/60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        Agent Process &amp; Reasoning Trace
                      </span>
                      <span className="rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {investigation.agent_trace.length} LangGraph nodes
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {(totalTraceMs / 1000).toFixed(2)}s total
                      </span>
                    </div>
                    {!traceOpen && (
                      <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                        {investigation.agent_trace.map((n) => n.node).join(" -> ")}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-accent">
                    {traceOpen ? "Collapse" : "Inspect trace"}
                  </span>
                </button>

                {traceOpen && (
                  <div className="divide-y divide-border border-t border-border">
                    {investigation.agent_trace.map((step, idx) => {
                      const isNodeOpen = Boolean(expandedNodes[step.node]);
                      return (
                        <div key={step.node} className="bg-surface">
                          <button
                            type="button"
                            aria-expanded={isNodeOpen}
                            onClick={() => toggleNode(step.node)}
                            className="flex min-h-[40px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-canvas"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-muted">0{idx + 1}</span>
                                <span className="font-mono font-semibold text-ink">{step.node}</span>
                              </div>
                              <div className="truncate text-[11px] text-muted">{step.source}</div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11px]">
                              <span className="tabular-nums text-ink">{step.elapsed_ms} ms</span>
                              <span className="text-[10px] text-muted">
                                {isNodeOpen ? "Hide" : "Detail"}
                              </span>
                            </div>
                          </button>

                          {isNodeOpen && (
                            <div className="border-t border-border bg-canvas px-4 py-2.5 text-xs">
                              <p className="leading-relaxed text-ink">{step.summary}</p>
                              {step.node === "evaluate_risk_policy" && (
                                <dl className="mt-2 grid grid-cols-2 gap-1.5 border-t border-border pt-2 font-mono text-[11px]">
                                  <div>
                                    <dt className="text-muted">Rule Triggered</dt>
                                    <dd className="font-medium text-ink">{String(policy.rule_code ?? "-")}</dd>
                                  </div>
                                  <div>
                                    <dt className="text-muted">Risk Score</dt>
                                    <dd className="font-medium text-ink">{String(policy.risk_score ?? 0)}/100</dd>
                                  </div>
                                  <div>
                                    <dt className="text-muted">High-Risk MCC</dt>
                                    <dd className="font-medium text-ink">{String(policy.is_high_risk_mcc ?? false)}</dd>
                                  </div>
                                  <div>
                                    <dt className="text-muted">Repeat Offender</dt>
                                    <dd className="font-medium text-ink">{String(policy.repeat_offender_account ?? false)}</dd>
                                  </div>
                                </dl>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ============================================================= */}
              {/* SECTION 3 (COLLAPSED BY DEFAULT): HOT VS COLD EVIDENCE        */}
              {/* ============================================================= */}
              <div className="rounded-lg border border-border bg-surface">
                <button
                  type="button"
                  aria-expanded={evidenceOpen}
                  onClick={() => setEvidenceOpen((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-canvas/60"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink">
                      Dual-Serving Evidence (Hot ClickHouse vs. Cold Iceberg)
                    </div>
                    {!evidenceOpen && (
                      <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                        Hot: {investigation.hot_context_summary.live_risk_state?.current_risk_level || "N/A"} (
                        {investigation.hot_context_summary.live_risk_state?.tx_count_window ?? 0} tx/1h) | Cold:{" "}
                        {investigation.cold_context_summary.historical_tx_count} historical tx,{" "}
                        {investigation.cold_context_summary.historical_alert_count} alerts
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-accent">
                    {evidenceOpen ? "Collapse" : "Show data"}
                  </span>
                </button>

                {evidenceOpen && (
                  <div className="grid grid-cols-1 gap-3 border-t border-border p-4 sm:grid-cols-2">
                    <div className="rounded-md border border-border bg-canvas p-3 text-xs">
                      <div className="font-semibold text-ink">Hot Context (ClickHouse &lt;1s)</div>
                      <dl className="mt-2 space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between">
                          <dt className="text-muted">Live Risk Level:</dt>
                          <dd className="font-semibold text-ink">
                            {investigation.hot_context_summary.live_risk_state?.current_risk_level || "N/A"}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">1h Tx Count:</dt>
                          <dd className="text-ink">
                            {investigation.hot_context_summary.live_risk_state?.tx_count_window ?? 0}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">1h Spend:</dt>
                          <dd className="text-ink">
                            {formatIDR(investigation.hot_context_summary.live_risk_state?.tx_amount_idr_window)}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">Hot Alerts:</dt>
                          <dd className="text-red-700">
                            {investigation.hot_context_summary.recent_alert_count}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="rounded-md border border-border bg-canvas p-3 text-xs">
                      <div className="font-semibold text-ink">Cold Context (Apache Iceberg)</div>
                      <dl className="mt-2 space-y-1 font-mono text-[11px]">
                        <div className="flex justify-between">
                          <dt className="text-muted">Historical Tx:</dt>
                          <dd className="text-ink">
                            {investigation.cold_context_summary.historical_tx_count}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">Historical Avg:</dt>
                          <dd className="text-ink">
                            {formatIDR(investigation.cold_context_summary.historical_avg_idr)}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted">Historical Alerts:</dt>
                          <dd className="text-ink">
                            {investigation.cold_context_summary.historical_alert_count}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Cities:</dt>
                          <dd className="truncate text-ink">
                            {(investigation.cold_context_summary.distinct_cities || []).join(", ") || "N/A"}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                )}
              </div>

              {/* ============================================================= */}
              {/* SECTION 4: ANALYST ACTION & OLTP ENFORCEMENT (ALWAYS READY)   */}
              {/* ============================================================= */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <label className="block text-xs font-semibold text-ink">
                  Analyst Decision &amp; OLTP Enforcement
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional notes recorded to PostgreSQL fraud_case_actions..."
                    className="mt-1.5 w-full rounded-md border border-border bg-canvas p-2 text-xs font-normal text-ink"
                  />
                </label>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting !== null || !investigation.card_id}
                    onClick={() => handleDecision("BLOCK_CARD")}
                    className="min-h-[38px] rounded-md bg-red-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {submitting === "BLOCK_CARD" ? "Blocking..." : "Block Card (OLTP + CDC)"}
                  </button>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => handleDecision("FREEZE_ACCOUNT")}
                    className="min-h-[38px] rounded-md border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                  >
                    Freeze Account
                  </button>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => handleDecision("FALSE_POSITIVE")}
                    className="min-h-[38px] rounded-md border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
                  >
                    Mark False Positive
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
