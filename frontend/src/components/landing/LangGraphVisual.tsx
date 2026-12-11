"use client";

import React from "react";

export function LangGraphVisual() {
  return (
    <div className="space-y-8">
      {/* =================================================================== */}
      {/* 1. VISUAL LANGGRAPH WORKFLOW DIAGRAM (Minimalist Light Style)       */}
      {/* =================================================================== */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sm:p-6">
        {/* Desktop / Tablet Horizontal StateGraph SVG */}
        <div className="hidden md:block">
          <svg
            viewBox="0 0 1040 154"
            className="block h-auto w-full"
            role="img"
            aria-label="LangGraph AI investigation flow: a Hot Path Alert triggers four sequential LangGraph nodes (Hot Context, Cold Baseline, Policy Check, and AI Synthesis) to produce an Analyst Verdict with one-click CDC freeze"
          >
            <defs>
              <radialGradient id="lgBlueVig" cx="50%" cy="48%" r="70%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="62%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#DCEFFE" />
              </radialGradient>
              <radialGradient id="lgGreenVig" cx="50%" cy="50%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#D1FAE5" />
              </radialGradient>
              <linearGradient id="lgCoreBlue" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1664FF" />
                <stop offset="100%" stopColor="#0E44C4" />
              </linearGradient>
            </defs>

            {/* LangGraph StateGraph Outer Grouping Frame */}
            <rect
              x="198"
              y="14"
              width="644"
              height="126"
              rx="18"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x="218" y="34" fill="#475569" fontSize="11" fontWeight="600">
              LangGraph StateGraph · Automated Dual-Context Reasoning
            </text>

            {/* Entry Node: Hot Path Alert Trigger */}
            <g transform="translate(16, 46)">
              <rect
                width="144"
                height="66"
                rx="14"
                fill="url(#lgBlueVig)"
                stroke="#93C5FD"
                strokeWidth="1.15"
              />
              <circle cx="22" cy="25" r="3.5" fill="#1664FF" />
              <text x="33" y="29" fill="#0F172A" fontSize="12" fontWeight="600">
                Hot Path Alert
              </text>
              <text x="22" y="47" fill="#64748B" fontSize="10.5">
                Sub-second trigger
              </text>
            </g>

            {/* Connector: Trigger -> Node 1 */}
            <line x1="160" y1="79" x2="216" y2="79" stroke="#CBD5E1" strokeWidth="1.6" />
            <line
              x1="160"
              y1="79"
              x2="216"
              y2="79"
              stroke="#1664FF"
              strokeWidth="2"
              pathLength={100}
              className="animate-arch-stage-1"
            />
            <path
              d="M 211 74.5 L 217 79 L 211 83.5"
              fill="none"
              stroke="#1664FF"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Node 1: Hot Context */}
            <g transform="translate(220, 48)">
              <rect
                width="134"
                height="62"
                rx="12"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.15"
              />
              <text x="14" y="25" fill="#1664FF" fontSize="10" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                01
              </text>
              <text x="32" y="25" fill="#0F172A" fontSize="12" fontWeight="600">
                Hot Context
              </text>
              <text x="14" y="44" fill="#64748B" fontSize="10.5">
                1h velocity &amp; limit
              </text>
            </g>

            {/* Connector: Node 1 -> Node 2 */}
            <line x1="354" y1="79" x2="376" y2="79" stroke="#CBD5E1" strokeWidth="1.6" />
            <line
              x1="354"
              y1="79"
              x2="376"
              y2="79"
              stroke="#1664FF"
              strokeWidth="2"
              pathLength={100}
              className="animate-arch-stage-1"
            />

            {/* Node 2: Cold Baseline */}
            <g transform="translate(378, 48)">
              <rect
                width="134"
                height="62"
                rx="12"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.15"
              />
              <text x="14" y="25" fill="#1664FF" fontSize="10" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                02
              </text>
              <text x="32" y="25" fill="#0F172A" fontSize="12" fontWeight="600">
                Cold Baseline
              </text>
              <text x="14" y="44" fill="#64748B" fontSize="10.5">
                Open table history
              </text>
            </g>

            {/* Connector: Node 2 -> Node 3 */}
            <line x1="512" y1="79" x2="534" y2="79" stroke="#CBD5E1" strokeWidth="1.6" />
            <line
              x1="512"
              y1="79"
              x2="534"
              y2="79"
              stroke="#1664FF"
              strokeWidth="2"
              pathLength={100}
              className="animate-arch-stage-2"
            />

            {/* Node 3: Policy Engine */}
            <g transform="translate(536, 48)">
              <rect
                width="134"
                height="62"
                rx="12"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.15"
              />
              <text x="14" y="25" fill="#1664FF" fontSize="10" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                03
              </text>
              <text x="32" y="25" fill="#0F172A" fontSize="12" fontWeight="600">
                Policy Rules
              </text>
              <text x="14" y="44" fill="#64748B" fontSize="10.5">
                ISO MCC &amp; repeat
              </text>
            </g>

            {/* Connector: Node 3 -> Node 4 */}
            <line x1="670" y1="79" x2="692" y2="79" stroke="#CBD5E1" strokeWidth="1.6" />
            <line
              x1="670"
              y1="79"
              x2="692"
              y2="79"
              stroke="#1664FF"
              strokeWidth="2"
              pathLength={100}
              className="animate-arch-stage-2"
            />

            {/* Node 4: AI Synthesis (Highlighted Royal Blue Pill) */}
            <g transform="translate(694, 48)">
              <rect width="130" height="62" rx="12" fill="url(#lgCoreBlue)" />
              <text x="14" y="25" fill="#93C5FD" fontSize="10" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                04
              </text>
              <text x="32" y="25" fill="#FFFFFF" fontSize="12" fontWeight="600">
                AI Synthesis
              </text>
              <text x="14" y="44" fill="#DBEAFE" fontSize="10.5">
                LLM + rule fallback
              </text>
            </g>

            {/* Connector: Node 4 -> Action Verdict */}
            <line x1="824" y1="79" x2="876" y2="79" stroke="#A7F3D0" strokeWidth="1.6" />
            <line
              x1="824"
              y1="79"
              x2="876"
              y2="79"
              stroke="#10B981"
              strokeWidth="2.1"
              pathLength={100}
              className="animate-arch-stage-3"
            />
            <path
              d="M 871 74.5 L 877 79 L 871 83.5"
              fill="none"
              stroke="#10B981"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Exit Node: Verdict & One-Click CDC Freeze */}
            <g transform="translate(880, 46)">
              <rect
                width="144"
                height="66"
                rx="14"
                fill="url(#lgGreenVig)"
                stroke="#6EE7B7"
                strokeWidth="1.2"
              />
              <circle cx="22" cy="25" r="3.5" fill="#10B981" />
              <text x="33" y="29" fill="#0F172A" fontSize="12" fontWeight="600">
                Action Verdict
              </text>
              <text x="22" y="47" fill="#64748B" fontSize="10.5">
                1-click CDC freeze
              </text>
            </g>
          </svg>
        </div>

        {/* Mobile (< 768px) Clean Stacked Workflow */}
        <div className="space-y-2.5 md:hidden">
          <div className="text-xs font-semibold text-muted">
            LangGraph Investigation Workflow
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/50 px-3.5 py-2.5">
            <div className="text-xs font-semibold text-ink">Hot Path Alert Trigger</div>
            <div className="text-[11px] text-muted">Sub-second fraud anomaly fires investigation</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { step: "01", name: "Hot Context", sub: "1h velocity & limit" },
              { step: "02", name: "Cold Baseline", sub: "Open table history" },
              { step: "03", name: "Policy Rules", sub: "ISO MCC & repeat" },
              { step: "04", name: "AI Synthesis", sub: "LLM + rule fallback" },
            ].map((n) => (
              <div
                key={n.step}
                className={`rounded-xl border p-2.5 ${
                  n.step === "04"
                    ? "border-blue-600 bg-[#1254E7] text-white"
                    : "border-slate-200 bg-slate-50 text-ink"
                }`}
              >
                <div className="font-mono text-[10px] opacity-75">{n.step}</div>
                <div className="text-xs font-semibold">{n.name}</div>
                <div className={`text-[10px] ${n.step === "04" ? "text-blue-100" : "text-muted"}`}>
                  {n.sub}
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 px-3.5 py-2.5">
            <div className="text-xs font-semibold text-ink">Action Verdict</div>
            <div className="text-[11px] text-muted">Explainable report &amp; 1-click CDC freeze</div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 2. MODAL-INSPIRED 3-COLUMN LIGHT FEATURE SHOWCASE                   */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
        {/* ----------------------------------------------------------------- */}
        {/* CARD 1: Cropped Context Trace Window (Modal Left-Card Style)      */}
        {/* ----------------------------------------------------------------- */}
        <article className="flex flex-col">
          <div className="relative h-[256px] overflow-hidden rounded-2xl border border-slate-200/90 bg-[#EDF2F8]/80 pt-5 pl-5">
            {/* Inner UI window bleeding cleanly off the right & bottom edges */}
            <div className="h-full w-[108%] rounded-tl-xl border-t border-l border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
              {/* Filter / Search header */}
              <div className="rounded-lg border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-[11px] text-slate-400">
                Trace context: alert, live limit, 30d history...
              </div>

              {/* Table columns */}
              <div className="mt-3 grid grid-cols-[1.05fr_1.15fr_0.9fr] border-b border-slate-100 pb-1.5 text-[10px] font-semibold text-slate-400">
                <span>Graph Step</span>
                <span>Signal</span>
                <span>Tier</span>
              </div>

              {/* 4 Context Trace Rows */}
              <div className="divide-y divide-slate-100 text-[11px]">
                {[
                  {
                    step: "01 · Hot alert",
                    signal: "velocity.burst",
                    tier: "ClickHouse",
                    badgeBg: "bg-blue-100 text-blue-700",
                    letter: "H",
                  },
                  {
                    step: "01 · Card state",
                    signal: "limit.active",
                    tier: "OLTP CDC",
                    badgeBg: "bg-indigo-100 text-indigo-700",
                    letter: "P",
                  },
                  {
                    step: "02 · Cold scan",
                    signal: "baseline.30d",
                    tier: "Iceberg v2",
                    badgeBg: "bg-sky-100 text-sky-700",
                    letter: "I",
                  },
                  {
                    step: "03 · Risk rule",
                    signal: "mcc.high_risk",
                    tier: "ISO 18245",
                    badgeBg: "bg-emerald-100 text-emerald-700",
                    letter: "R",
                  },
                ].map((row) => (
                  <div
                    key={row.signal}
                    className="grid grid-cols-[1.05fr_1.15fr_0.9fr] items-center py-2.5"
                  >
                    <span className="text-slate-500">
                      <span className="mr-1 text-slate-300" aria-hidden="true">
                        ›
                      </span>
                      {row.step}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-ink">
                      {row.signal}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${row.badgeBg}`}
                      >
                        {row.letter}
                      </span>
                      <span className="truncate">{row.tier}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <h3 className="mt-4 text-base font-semibold tracking-tight text-ink">
            Zero manual SQL joins during live incidents
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            When a sub-second alert fires on the hot path, the agent automatically pulls active card
            limits, one-hour velocity counters, and historical lakehouse snapshots into a single
            investigation trace.
          </p>
        </article>

        {/* ----------------------------------------------------------------- */}
        {/* CARD 2: Centered Hot vs Historical Baseline Chart (Modal Middle)  */}
        {/* ----------------------------------------------------------------- */}
        <article className="flex flex-col">
          <div className="flex h-[256px] items-center justify-center rounded-2xl border border-slate-200/90 bg-[#EDF2F8]/80 p-5">
            <div className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  Hot Anomaly vs Historical Baseline
                </span>
                <span className="font-mono text-[10px] text-slate-400">IDR Spend</span>
              </div>

              {/* Dual-Series Comparison Chart SVG */}
              <div className="mt-3">
                <svg
                  viewBox="0 0 260 112"
                  className="block h-auto w-full"
                  role="img"
                  aria-label="Chart comparing steady 30-day customer spending baseline against a sudden live hot-window spending surge"
                >
                  <defs>
                    <linearGradient id="hotAreaFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#1664FF" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#1664FF" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Y-axis labels & dotted gridlines */}
                  <text x="2" y="24" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    3x
                  </text>
                  <text x="2" y="68" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    1x
                  </text>
                  <line x1="22" y1="21" x2="254" y2="21" stroke="#E2E8F0" strokeDasharray="2 3" />
                  <line x1="22" y1="65" x2="254" y2="65" stroke="#E2E8F0" strokeDasharray="2 3" />
                  <line x1="22" y1="92" x2="254" y2="92" stroke="#E2E8F0" />

                  {/* Calm 30-day Lakehouse Baseline curve */}
                  <path
                    d="M 24 68 L 48 64 L 72 69 L 96 65 L 120 67 L 144 63 L 168 68 L 192 65 L 216 67 L 250 64"
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="1.4"
                    strokeDasharray="3 2.5"
                  />

                  {/* Shaded area under Hot Window surge */}
                  <path
                    d="M 24 66 L 48 62 L 72 67 L 96 63 L 120 60 L 144 54 L 168 58 L 192 24 L 216 16 L 250 20 L 250 92 L 24 92 Z"
                    fill="url(#hotAreaFill)"
                  />

                  {/* Live Hot Stream Spend curve */}
                  <path
                    d="M 24 66 L 48 62 L 72 67 L 96 63 L 120 60 L 144 54 L 168 58 L 192 24 L 216 16 L 250 20"
                    fill="none"
                    stroke="#1664FF"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <circle cx="216" cy="16" r="3" fill="#1664FF" />

                  {/* X-axis markers */}
                  <text x="34" y="106" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    -30d
                  </text>
                  <text x="126" y="106" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    -24h
                  </text>
                  <text x="224" y="106" fill="#475569" fontSize="8.5" fontWeight="600" fontFamily="monospace">
                    Live
                  </text>
                </svg>
              </div>

              {/* Legend */}
              <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#1664FF]" aria-hidden="true" />
                  Live Hot Window
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-slate-400" aria-hidden="true" />
                  30d Lakehouse Avg
                </span>
              </div>
            </div>
          </div>

          <h3 className="mt-4 text-base font-semibold tracking-tight text-ink">
            Fewer false positives with historical grounding
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            Live bursts are evaluated against each customer&apos;s long-term spending averages and
            known cities in open lakehouse tables, separating real account takeovers from normal
            high-value purchases.
          </p>
        </article>

        {/* ----------------------------------------------------------------- */}
        {/* CARD 3: Live Verdict & One-Click Enforcement (Modal Right Style)  */}
        {/* ----------------------------------------------------------------- */}
        <article className="flex flex-col">
          <div className="flex h-[256px] items-center justify-center rounded-2xl border border-slate-200/90 bg-[#EDF2F8]/80 p-5">
            <div className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
              {/* Top telemetry readout + Live status indicator */}
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 text-[11.5px]">
                  <div className="text-slate-500">
                    Trigger{" "}
                    <span className="font-mono font-semibold text-ink">Hot Path (&lt;1s)</span>
                  </div>
                  <div className="text-slate-500">
                    Engine{" "}
                    <span className="font-mono font-semibold text-ink">Groq LLM + Fallback</span>
                  </div>
                  <div className="text-slate-500">
                    Confidence{" "}
                    <span className="font-mono font-semibold text-ink">High (Grounded)</span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Action Ready
                </span>
              </div>

              {/* Inner Sub-Card: Verdict + Enforcement Step Waveform */}
              <div className="mt-3.5 rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink">
                    High-Risk Fraud
                  </span>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                    Block Card
                  </span>
                </div>

                {/* Crisp Emerald Containment Step-Chart (Modal Right-Card Style) */}
                <svg
                  viewBox="0 0 230 48"
                  className="mt-2 block h-auto w-full"
                  aria-hidden="true"
                >
                  <line x1="0" y1="42" x2="230" y2="42" stroke="#E2E8F0" strokeWidth="1" />
                  <path
                    d="M 4 36 L 26 36 L 34 22 L 54 22 L 66 8 L 96 8 L 106 28 L 138 28 L 148 39 L 226 39"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="1.65"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <circle cx="96" cy="8" r="2.6" fill="#10B981" />
                </svg>
              </div>
            </div>
          </div>

          <h3 className="mt-4 text-base font-semibold tracking-tight text-ink">
            Explainable verdict to card freeze in one click
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            Structured JSON reports fall back cleanly to deterministic policy rules if the LLM is
            offline, and one-click enforcement writes back to core banking to block new swipes in
            real time.
          </p>
        </article>
      </div>
    </div>
  );
}
