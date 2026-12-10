"use client";

import Link from "next/link";
import { useState } from "react";

interface WalkthroughStep {
  num: string;
  short: string;
  title: string;
  action: string;
  outcome: string;
}

const STEPS: WalkthroughStep[] = [
  {
    num: "01",
    short: "Populate OLTP",
    title: "Seed Core Banking in PostgreSQL",
    action: "Click Populate OLTP on /dashboard to generate customers, ISO 7812 cards, and ISO 18245 merchants.",
    outcome: "Debezium streams WAL inserts into Redpanda CDC topics and warms Flink Temporal Join state.",
  },
  {
    num: "02",
    short: "Trigger Attack",
    title: "Click Any Card Row to Launch Scenarios",
    action: "Pick a card row and run Velocity, Impossible Travel, Spending Spike, Frozen Card CDC, or Bad DLQ Payload.",
    outcome: "Targeted events publish to raw.payment.transactions keyed by card_id.",
  },
  {
    num: "03",
    short: "Watch SSE Trace",
    title: "Observe the Live 6-Stage Pipeline Monitor",
    action: "Follow stage cards and filter structured SSE logs across OLTP_CDC, Redpanda, Flink, ClickHouse, and Iceberg.",
    outcome: "Every transition logs exact millisecond latency and partition offsets in real time.",
  },
  {
    num: "04",
    short: "Inspect Hot Desk",
    title: "Triage Sub-Second ClickHouse Alerts",
    action: "Open Hot Serving Desk to review Live Fraud Alerts, ReplacingMergeTree Account State, and Shift-Left DLQ.",
    outcome: "Valid alerts appear in <1s while malformed payloads stay isolated inside hot_dlq_events.",
  },
  {
    num: "05",
    short: "Run AI Copilot",
    title: "Investigate with LangGraph + Groq LLM",
    action: "Click Investigate on any alert. Verdict appears upfront; expand Process Trace or Hot/Cold Evidence on demand.",
    outcome: "Click Block Card (OLTP + CDC) inside the drawer to enforce a live card freeze via PostgreSQL WAL.",
  },
  {
    num: "06",
    short: "Audit Iceberg",
    title: "Time Travel, Compaction & Schema Evolution",
    action: "Open Cold Lakehouse to compare two Iceberg snapshots via DuckDB, run PyIceberg compaction, or add a column.",
    outcome: "Verify exact row delta across snapshots and see Parquet files compact down to 1 per partition.",
  },
];

export function FeatureWalkthrough() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = STEPS[activeIdx];

  return (
    <div className="space-y-4">
      {/* Compact Horizontal Stepper */}
      <div
        role="tablist"
        aria-label="Feature test walkthrough steps"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
      >
        {STEPS.map((st, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={st.num}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveIdx(idx)}
              className={`flex min-h-[52px] flex-col justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? "border-blue-400 bg-[#17315A] text-white"
                  : "border-slate-700/80 bg-[#0F1E36] text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              <span className="font-mono text-[10px] font-semibold text-blue-300">
                Step {st.num}
              </span>
              <span className="mt-0.5 text-xs font-semibold">{st.short}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Active Step Card */}
      <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-700/80 bg-[#0F1E36] p-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl space-y-2.5">
          <h3 className="text-base font-semibold text-white">{current.title}</h3>
          <p className="text-xs leading-relaxed text-slate-300">
            <strong className="text-white">Action: </strong>
            {current.action}
          </p>
          <p className="text-xs leading-relaxed text-blue-200">
            <strong className="text-white">Result: </strong>
            {current.outcome}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={activeIdx === 0}
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            className="min-h-[38px] rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={activeIdx === STEPS.length - 1}
            onClick={() => setActiveIdx((i) => Math.min(STEPS.length - 1, i + 1))}
            className="min-h-[38px] rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40"
          >
            Next
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[38px] items-center justify-center rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Try on Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
