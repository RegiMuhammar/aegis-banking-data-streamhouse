"use client";

import React, { useEffect, useState } from "react";
import { api, CopilotInvestigation } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import { ChevronDownIcon } from "./TechnicalDisclosure";

interface CopilotInvestigationViewProps {
  loading: boolean;
  error: string | null;
  investigation: CopilotInvestigation | null;
  txId: string | null;
  onActionRecorded: () => void;
  onNotify: (msg: string, tone?: "neutral" | "error") => void;
  onAfterDecision?: () => void;
}

function verdictStyle(verdict: string): string {
  const v = verdict.toUpperCase();
  if (v.includes("FRAUD") || v.includes("CRITICAL") || v.includes("BLOCK")) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (v.includes("SUSPICIOUS") || v.includes("REVIEW") || v.includes("HIGH")) {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

export function CopilotInvestigationView({
  loading,
  error,
  investigation,
  txId,
  onActionRecorded,
  onNotify,
  onAfterDecision,
}: CopilotInvestigationViewProps) {
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  useEffect(() => {
    setTraceOpen(false);
    setEvidenceOpen(false);
  }, [investigation?.alert_id, investigation?.account_id]);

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
        apply_oltp_enforcement:
          decision === "BLOCK_CARD" || decision === "FREEZE_ACCOUNT",
      });
      onNotify(`Decision "${decision}" recorded in Core Banking.`);
      setNotes("");
      onActionRecorded();
      onAfterDecision?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSubmitting(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-surface p-6 text-xs text-muted">
        Running LangGraph investigation across Hot ClickHouse and Cold Iceberg...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
        {error}
      </div>
    );
  }

  if (!investigation) {
    return (
      <div className="rounded-lg border border-border bg-surface p-6 text-xs text-muted">
        Select an alert or account to run an AI investigation.
      </div>
    );
  }

  const totalTraceMs = (investigation.agent_trace || []).reduce(
    (sum, s) => sum + Number(s.elapsed_ms || 0),
    0
  );

  return (
    <div className="space-y-4">
      {/* Verdict & Executive Summary */}
      <div className="rounded-lg border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-semibold ${verdictStyle(
                investigation.report.verdict
              )}`}
            >
              {investigation.report.verdict}
            </span>
            <span className="rounded-md bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              {investigation.report.recommended_action}
            </span>
          </div>
          <span className="font-mono text-xs text-muted">
            Confidence: <strong className="text-ink">{investigation.report.confidence}</strong>
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink">
          {investigation.report.executive_summary}
        </p>

        <div className="mt-4 space-y-3 border-t border-border pt-4 text-xs">
          <div>
            <div className="font-semibold text-ink">Key Findings</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted">
              {investigation.report.key_findings.map((f, i) => (
                <li key={i} className="leading-relaxed text-ink">
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="font-semibold text-ink">Recommended Steps</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted">
              {investigation.report.next_steps.map((s, i) => (
                <li key={i} className="leading-relaxed">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Analyst Enforcement */}
      <div className="rounded-lg border border-border bg-surface p-4">
        <label className="block text-xs font-semibold text-ink">
          Enforcement Action
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional analyst notes..."
            className="mt-2 w-full rounded-md border border-border bg-canvas px-3 py-2 text-xs font-normal text-ink"
          />
        </label>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={submitting !== null || !investigation.card_id}
            onClick={() => handleDecision("BLOCK_CARD")}
            className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {submitting === "BLOCK_CARD" ? "Blocking..." : "Block Card"}
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision("FREEZE_ACCOUNT")}
            className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
          >
            Freeze Account
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision("FALSE_POSITIVE")}
            className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-muted hover:bg-subtle hover:text-ink disabled:opacity-50"
          >
            False Positive
          </button>
        </div>
      </div>

      {/* Collapsible Technical Details: Agent Trace */}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <button
          type="button"
          aria-expanded={traceOpen}
          onClick={() => setTraceOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-medium text-ink hover:bg-canvas"
        >
          <span>
            Agent Reasoning Trace{" "}
            <span className="font-mono text-muted">
              ({investigation.agent_trace.length} nodes · {(totalTraceMs / 1000).toFixed(2)}s)
            </span>
          </span>
          <ChevronDownIcon
            className={`h-4 w-4 text-muted transition-transform ${
              traceOpen ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>

        {traceOpen && (
          <div className="divide-y divide-border border-t border-border bg-canvas/50 text-xs">
            {investigation.agent_trace.map((step, idx) => (
              <div key={step.node} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className="font-semibold text-ink">
                    {idx + 1}. {step.node}
                  </span>
                  <span className="text-[11px] tabular-nums text-muted">
                    {step.elapsed_ms} ms
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted">
                  {step.source}
                </div>
                <p className="mt-1.5 leading-relaxed text-ink">{step.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Technical Details: Hot vs Cold Evidence */}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <button
          type="button"
          aria-expanded={evidenceOpen}
          onClick={() => setEvidenceOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-medium text-ink hover:bg-canvas"
        >
          <span>Hot ClickHouse vs. Cold Iceberg Evidence</span>
          <ChevronDownIcon
            className={`h-4 w-4 text-muted transition-transform ${
              evidenceOpen ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>

        {evidenceOpen && (
          <div className="grid grid-cols-1 gap-3 border-t border-border bg-canvas/50 p-4 text-xs sm:grid-cols-2">
            <div className="rounded-md border border-border bg-surface p-3">
              <div className="font-semibold text-ink">Hot Context (ClickHouse)</div>
              <dl className="mt-2 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Risk Level</dt>
                  <dd className="font-medium text-ink">
                    {investigation.hot_context_summary.live_risk_state?.current_risk_level || "N/A"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">1h Tx Count</dt>
                  <dd className="text-ink">
                    {investigation.hot_context_summary.live_risk_state?.tx_count_window ?? 0}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">1h Spend</dt>
                  <dd className="text-ink">
                    {formatIDR(investigation.hot_context_summary.live_risk_state?.tx_amount_idr_window)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-md border border-border bg-surface p-3">
              <div className="font-semibold text-ink">Cold Context (Iceberg)</div>
              <dl className="mt-2 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <dt className="text-muted">Historical Tx</dt>
                  <dd className="text-ink">
                    {investigation.cold_context_summary.historical_tx_count}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Historical Avg</dt>
                  <dd className="text-ink">
                    {formatIDR(investigation.cold_context_summary.historical_avg_idr)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Historical Alerts</dt>
                  <dd className="text-ink">
                    {investigation.cold_context_summary.historical_alert_count}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
