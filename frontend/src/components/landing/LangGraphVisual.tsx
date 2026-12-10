import React from "react";
import { ClickHouseIcon, GraphNodeIcon, IcebergIcon, ShieldLockIcon } from "./TechIcons";

export function LangGraphVisual() {
  return (
    <div className="rounded-xl border border-slate-200 bg-surface p-6 shadow-[0_2px_10px_rgba(15,23,42,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-semibold text-ink">
            LangGraph 4-Node Fraud Investigation StateGraph
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Fuses sub-second ClickHouse Hot state with historical Apache Iceberg context before
            Groq synthesizes a structured decision.
          </p>
        </div>
        <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-accent">
          Groq · openai/gpt-oss-120b
        </span>
      </div>

      {/* Visual StateGraph Chart */}
      <div className="mt-6 grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.1fr]">
        {/* Stage 1 + 2: Dual Context Inputs */}
        <div className="space-y-2.5">
          <div className="rounded-lg border border-slate-200 bg-canvas p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-accent">
                <ClickHouseIcon className="h-4 w-4" />
                01. fetch_hot_context
              </span>
              <span className="font-mono text-[10px] text-muted">~600 ms</span>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">
              ClickHouse live alert, 1h velocity, ReplacingMergeTree risk state
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-canvas p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-sky-700">
                <IcebergIcon className="h-4 w-4" />
                02. fetch_cold_context
              </span>
              <span className="font-mono text-[10px] text-muted">~2.5 s</span>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">
              DuckDB scan of Iceberg snapshots, historical avg, known cities
            </p>
          </div>
        </div>

        {/* Arrow 1 */}
        <div aria-hidden="true" className="hidden justify-center text-accent lg:flex">
          <svg viewBox="0 0 28 24" className="h-5 w-7" fill="none">
            <path
              d="M2 12h22M19 7l5 5-5 5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Node 3: Risk Policy Engine */}
        <div className="rounded-lg border border-slate-200 bg-canvas p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ink">
              <ShieldLockIcon className="h-4 w-4 text-accent" />
              03. evaluate_policy
            </span>
            <span className="font-mono text-[10px] text-muted">&lt;1 ms</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            Checks ISO 18245 high-risk MCCs and repeat-offender count.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1 font-mono text-[10px]">
            <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-ink">
              MCC Risk
            </span>
            <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-ink">
              Repeat Check
            </span>
          </div>
        </div>

        {/* Arrow 2 */}
        <div aria-hidden="true" className="hidden justify-center text-accent lg:flex">
          <svg viewBox="0 0 28 24" className="h-5 w-7" fill="none">
            <path
              d="M2 12h22M19 7l5 5-5 5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Node 4: Groq LLM Synthesis */}
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-accent">
              <GraphNodeIcon className="h-4 w-4" />
              04. groq_synthesis
            </span>
            <span className="font-mono text-[10px] text-muted">~2.5 s</span>
          </div>
          <p className="mt-2 text-xs text-ink">
            JSON-mode reasoning with deterministic fallback when offline.
          </p>
          <div className="mt-2.5 font-mono text-[10px] text-muted">
            Grounded strictly on Hot + Cold evidence
          </div>
        </div>

        {/* Arrow 3 */}
        <div aria-hidden="true" className="hidden justify-center text-accent lg:flex">
          <svg viewBox="0 0 28 24" className="h-5 w-7" fill="none">
            <path
              d="M2 12h22M19 7l5 5-5 5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Output Decision Card */}
        <div className="rounded-lg border border-slate-800 bg-[#0A1628] p-4 text-white shadow-sm">
          <div className="font-mono text-[10px] text-blue-300">STRUCTURED OUTPUT</div>
          <div className="mt-1.5 inline-block rounded border border-red-400/40 bg-red-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-200">
            CONFIRMED_HIGH_RISK_FRAUD
          </div>
          <div className="mt-2 font-mono text-xs text-slate-200">
            Action: <strong className="text-blue-300">BLOCK_CARD</strong>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            One-click button writes back to PostgreSQL OLTP and enforces via Debezium CDC.
          </p>
        </div>
      </div>
    </div>
  );
}
