import Link from "next/link";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { HeroStreamFlow } from "@/components/landing/HeroStreamFlow";
import { ArchitectureInteractive } from "@/components/landing/ArchitectureInteractive";
import { LangGraphVisual } from "@/components/landing/LangGraphVisual";
import { DataModelExplorer } from "@/components/landing/DataModelExplorer";
import { FeatureWalkthrough } from "@/components/landing/FeatureWalkthrough";
import {
  CardVelocityIcon,
  ClickHouseIcon,
  DebeziumIcon,
  FilterDlqIcon,
  FlinkIcon,
  GeoGlobeIcon,
  GraphNodeIcon,
  IcebergIcon,
  PostgresIcon,
  RedpandaIcon,
  S3BucketIcon,
  ShieldLockIcon,
  SpikeChartIcon,
} from "@/components/landing/TechIcons";

const USE_CASES = [
  {
    title: "Velocity Attack & Card Testing",
    threshold: ">= 5 tx / 2m or 3 micro-probes",
    detail: "2-minute sliding window per card_id catches rapid carding bursts in ClickHouse Hot.",
    icon: <CardVelocityIcon className="h-5 w-5" />,
  },
  {
    title: "Impossible Travel (Geo-Velocity)",
    threshold: "> 500 km within 30 min",
    detail: "Stateful Haversine distance on POS/ATM/QRIS flags physical clones (e.g. Jakarta to London).",
    icon: <GeoGlobeIcon className="h-5 w-5" />,
  },
  {
    title: "Spending Spike & Limit Breach",
    threshold: "> daily_limit or 3x 30d avg",
    detail: "Live CDC Temporal Join enforces new daily limits in Flink immediately without batch sync.",
    icon: <SpikeChartIcon className="h-5 w-5" />,
  },
  {
    title: "Compromised Entity (Live CDC)",
    threshold: "FROZEN card / Banned merchant",
    detail: "PostgreSQL status mutations stream via Debezium WAL and block transactions in real time.",
    icon: <ShieldLockIcon className="h-5 w-5" />,
  },
  {
    title: "Shift-Left Data Contracts & DLQ",
    threshold: "Invalid amount / currency / geo",
    detail: "Schema Registry (BACKWARD) and Flink isolate corrupt payloads into dlq.payment.transactions.",
    icon: <FilterDlqIcon className="h-5 w-5" />,
  },
];

const STACK_GROUPS = [
  {
    group: "OLTP & CDC Ingestion",
    items: [
      { name: "PostgreSQL 16", note: "Logical WAL + 5 Core Banking tables", icon: <PostgresIcon className="h-4 w-4" /> },
      { name: "Debezium Server", note: "Quarkus CDC, modular per OLTP source", icon: <DebeziumIcon className="h-4 w-4" /> },
      { name: "Redpanda", note: "Kafka log + BACKWARD Schema Registry", icon: <RedpandaIcon className="h-4 w-4" /> },
    ],
  },
  {
    group: "Unified Stream Compute",
    items: [
      { name: "Apache Flink 1.19", note: "Single SQL job: DLQ, Temporal Join, 4 rules", icon: <FlinkIcon className="h-4 w-4" /> },
      { name: "ISO Banking Refs", note: "981 ISO 18245 MCCs, ISO 4217 FX, ISO 7812 BINs", icon: <CardVelocityIcon className="h-4 w-4" /> },
    ],
  },
  {
    group: "Dual Serving (Hot & Cold)",
    items: [
      { name: "ClickHouse 24.8", note: "Hot <1s: Kafka Engine + ReplacingMergeTree", icon: <ClickHouseIcon className="h-4 w-4" /> },
      { name: "Apache Iceberg v2", note: "Cold 20s: Parquet + ZSTD, Time Travel, PyIceberg", icon: <IcebergIcon className="h-4 w-4" /> },
      { name: "MinIO S3 + DuckDB", note: "S3-ready via .env + fast local snapshot audit", icon: <S3BucketIcon className="h-4 w-4" /> },
    ],
  },
  {
    group: "AI Copilot & Risk Desk",
    items: [
      { name: "LangGraph + Groq", note: "4-node Hot + Cold agent (openai/gpt-oss-120b)", icon: <GraphNodeIcon className="h-4 w-4" /> },
      { name: "FastAPI + Next.js 15", note: "Live SSE trace bus + interactive Risk Desk UI", icon: <ShieldLockIcon className="h-4 w-4" /> },
    ],
  },
];

export default function AegisLandingPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <LandingNavbar />

      <main>
        {/* ================================================================= */}
        {/* HERO: Asymmetric Split (Tight Headline + Confluent-Style Flow)    */}
        {/* ================================================================= */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_1.15fr] lg:py-16">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.08]">
                Detect banking fraud in{" "}
                <span className="font-mono text-accent">314 ms</span> on one Data
                Streamhouse.
              </h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
                Unify PostgreSQL Core Banking CDC and live payments inside Apache Flink, serving
                sub-second alerts in ClickHouse and audit-ready Apache Iceberg snapshots with zero
                batch ETL.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
                >
                  Open Live Dashboard
                </Link>
                <a
                  href="#architecture"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-slate-300 bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-subtle"
                >
                  Inspect Architecture
                </a>
              </div>

              <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-border pt-5">
                <div>
                  <dt className="text-[11px] text-muted">Observed Flink</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-ink">314–815 ms</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted">Fraud Engine</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-ink">4 Rules + DLQ</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted">Local Footprint</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-ink">9 Containers</dd>
                </div>
              </dl>
            </div>

            {/* Right Column: Confluent-Style Animated Blue Trace Data Streamhouse Flow */}
            <HeroStreamFlow />
          </div>
        </section>

        {/* ================================================================= */}
        {/* ARCHITECTURE (High-Contrast Dark Stripe Navy Band)                */}
        {/* ================================================================= */}
        <section id="architecture" className="border-b border-slate-800 bg-[#0A1628] py-14 text-white">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Data Streamhouse Pipeline Architecture
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Shift-left processing runs once in Flink SQL and materializes live operational
                  state alongside immutable open tables.
                </p>
              </div>
              <span className="rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1 font-mono text-xs text-blue-300">
                7/7 E2E Integration Tests Passing
              </span>
            </div>

            <div className="mt-7">
              <ArchitectureInteractive />
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* USE CASES (Compact Visual Cards on Clean White Canvas)            */}
        {/* ================================================================= */}
        <section id="use-cases" className="border-b border-border bg-surface py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Banking Fraud &amp; Governance Use Cases
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Five real-time scenarios triggerable directly from clickable Core Banking tables.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex min-h-[38px] items-center rounded-md border border-slate-300 bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-subtle"
              >
                Test Scenarios Live
              </Link>
            </div>

            {/* Asymmetric 2 + 3 Visual Risk Cards with Crisp Elevation */}
            <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-6">
              {USE_CASES.map((uc, idx) => (
                <div
                  key={uc.title}
                  className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-surface p-5 shadow-[0_2px_8px_rgba(15,23,42,0.05)] transition-colors hover:border-slate-300 ${
                    idx < 2 ? "md:col-span-3" : "md:col-span-2"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-accent">
                        {uc.icon}
                      </span>
                      <span className="rounded border border-slate-200 bg-canvas px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                        {uc.threshold}
                      </span>
                    </div>
                    <h3 className="mt-3.5 text-sm font-semibold text-ink">{uc.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{uc.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* LANGGRAPH + GROQ AI COPILOT VISUAL FLOW (Soft Slate Contrast)     */}
        {/* ================================================================= */}
        <section id="copilot" className="border-b border-border bg-canvas py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <LangGraphVisual />
          </div>
        </section>

        {/* ================================================================= */}
        {/* DATA MODEL VISUAL EXPLORER (Clean White Band)                     */}
        {/* ================================================================= */}
        <section id="data-model" className="border-b border-border bg-surface py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Data Model Across Four Layers
              </h2>
              <p className="mt-2 text-sm text-muted">
                Switch layers to inspect relational OLTP keys, Kafka partitioning, ClickHouse Hot
                engines, and Iceberg v2 partitions.
              </p>
            </div>

            <div className="mt-7">
              <DataModelExplorer />
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* FEATURE WALKTHROUGH (Dark Stripe Navy Band)                       */}
        {/* ================================================================= */}
        <section id="walkthrough" className="border-b border-slate-800 bg-[#0A1628] py-14 text-white">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                How to Test Every Feature
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Follow these six quick steps on /dashboard to trace a live attack from PostgreSQL
                WAL through Flink, ClickHouse, Groq Copilot, and Iceberg Time Travel.
              </p>
            </div>

            <div className="mt-7">
              <FeatureWalkthrough />
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* TECH STACK (Compact Visual Groups on Clean White Band)            */}
        {/* ================================================================= */}
        <section id="stack" className="border-b border-border bg-surface py-14">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Tech Stack
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  100% open-source stack tuned to run cleanly on a 16 GB RAM laptop (~1.1 GB idle
                  Docker RAM).
                </p>
              </div>
              <span className="rounded-md border border-slate-200 bg-canvas px-3 py-1 font-mono text-xs text-ink">
                Docker Compose · Python 3.11 · Next.js 15
              </span>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STACK_GROUPS.map((grp) => (
                <div
                  key={grp.group}
                  className="rounded-xl border border-slate-200 bg-canvas/70 p-4 shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
                >
                  <div className="border-b border-border pb-2.5 text-xs font-semibold text-ink">
                    {grp.group}
                  </div>
                  <div className="mt-3 space-y-3">
                    {grp.items.map((item) => (
                      <div key={item.name} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-surface text-accent">
                          {item.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-ink">{item.name}</div>
                          <div className="text-[11px] leading-snug text-muted">{item.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* AUTHOR FOOTER BAND                                                  */}
      {/* =================================================================== */}
      <footer id="author" className="bg-[#070E1A] text-slate-200">
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="font-mono text-xs font-medium text-blue-300">AUTHOR</div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
                Regi Muhammar
              </h2>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <a
                  href="mailto:regimuhammar@gmail.com"
                  className="inline-flex min-h-[40px] items-center rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 font-mono text-xs font-medium text-white transition-colors hover:border-slate-500"
                >
                  regimuhammar@gmail.com
                </a>
                <a
                  href="https://github.com/regimuhammar"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-slate-500"
                >
                  GitHub
                </a>
                <a
                  href="https://www.linkedin.com/in/regimuhammar/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-slate-500"
                >
                  LinkedIn
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Open Live Dashboard
              </Link>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-5 text-xs text-slate-400">
            <span>Aegis Banking Data Streamhouse by Regi Muhammar</span>
            <span className="font-mono text-[11px]">
              PostgreSQL CDC · Redpanda · Flink 1.19 · ClickHouse · Iceberg · LangGraph + Groq
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
