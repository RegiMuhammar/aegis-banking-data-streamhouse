"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, SystemHealth } from "@/lib/api";

interface TopCommandBarProps {
  health: SystemHealth | null;
  sseConnected: boolean;
  onRefreshAll: () => void;
  onNotify: (msg: string, tone?: "neutral" | "error") => void;
}

export function TopCommandBar({
  health,
  sseConnected,
  onRefreshAll,
  onNotify,
}: TopCommandBarProps) {
  const [seedOpen, setSeedOpen] = useState(false);
  const [numCustomers, setNumCustomers] = useState(50);
  const [numMerchants, setNumMerchants] = useState(40);
  const [resetDb, setResetDb] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [tps, setTps] = useState(1.5);
  const [dlqRatio, setDlqRatio] = useState(0.03);
  const [genBusy, setGenBusy] = useState(false);

  const isGenRunning = Boolean(health?.generator?.running);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSeedOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSeed = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeeding(true);
    try {
      const res = await api.seedCoreBanking({
        num_customers: numCustomers,
        num_merchants: numMerchants,
        reset: resetDb,
      });
      onNotify(
        `PostgreSQL OLTP seeded: ${res.counts.customers} customers, ${res.counts.cards} cards, ${res.counts.merchants} merchants.`
      );
      setSeedOpen(false);
      onRefreshAll();
    } catch (err) {
      onNotify(`Seed failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleGenerator = async () => {
    setGenBusy(true);
    try {
      if (isGenRunning) {
        await api.stopGenerator();
        onNotify("Live payment generator stopped.");
      } else {
        await api.startGenerator(tps, dlqRatio);
        onNotify(`Live payment generator started at ${tps} tx/sec (${Math.round(dlqRatio * 100)}% DLQ).`);
      }
      onRefreshAll();
    } catch (err) {
      onNotify(`Generator error: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setGenBusy(false);
    }
  };

  const services = [
    { label: "Postgres OLTP", ok: health?.services?.postgres?.status === "healthy" },
    { label: "Redpanda", ok: health?.services?.redpanda_schema_registry?.status === "healthy" },
    { label: "Flink", ok: health?.services?.flink?.status === "healthy" },
    { label: "ClickHouse Hot", ok: health?.services?.clickhouse_hot?.status === "healthy" },
    { label: "Iceberg Cold", ok: health?.services?.iceberg_cold?.status === "healthy" },
  ];

  const copilotMode = health?.services?.ai_copilot?.groq_configured ? "Groq LLM" : "Fallback Analyst";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand Identity */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-8 w-8 items-center justify-center rounded-md bg-ink text-xs font-semibold tracking-tight text-white hover:bg-slate-800"
              aria-label="Back to Aegis Streamhouse Overview"
            >
              AS
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold leading-tight text-ink">
                  Aegis Streamhouse
                </h1>
                <Link
                  href="/"
                  className="rounded border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted hover:bg-subtle hover:text-ink"
                >
                  Overview
                </Link>
              </div>
              <p className="text-xs text-muted">
                Banking Fraud Risk Desk (Hot ClickHouse + Cold Apache Iceberg)
              </p>
            </div>
          </div>

          {/* Generator & Populate Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Live Generator Inline Strip */}
            <div className="flex items-center gap-2 rounded-md border border-border bg-canvas px-2.5 py-1.5">
              <label className="flex items-center gap-1 text-xs text-muted">
                <span>TPS</span>
                <input
                  type="number"
                  min={0.2}
                  max={10}
                  step={0.5}
                  value={tps}
                  onChange={(e) => setTps(Number(e.target.value))}
                  disabled={isGenRunning}
                  className="w-14 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-ink tabular-nums disabled:opacity-60"
                />
              </label>
              <label className="hidden items-center gap-1 text-xs text-muted sm:flex">
                <span>DLQ%</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={1}
                  value={Math.round(dlqRatio * 100)}
                  onChange={(e) => setDlqRatio(Number(e.target.value) / 100)}
                  disabled={isGenRunning}
                  className="w-12 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-ink tabular-nums disabled:opacity-60"
                />
              </label>
              <button
                type="button"
                onClick={handleToggleGenerator}
                disabled={genBusy}
                className={`min-h-[34px] rounded px-3 py-1 text-xs font-medium transition-colors ${
                  isGenRunning
                    ? "border border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                    : "bg-ink text-white hover:bg-slate-800"
                } disabled:opacity-50`}
              >
                {genBusy ? "Updating..." : isGenRunning ? "Stop Stream" : "Start Stream"}
              </button>
            </div>

            {/* Populate OLTP Modal Trigger */}
            <button
              type="button"
              onClick={() => setSeedOpen(true)}
              className="min-h-[40px] rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-subtle"
            >
              Populate OLTP
            </button>

            <button
              type="button"
              onClick={onRefreshAll}
              className="min-h-[40px] rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Real Subsystem Health Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {services.map((s) => (
              <div key={s.label} className="flex items-center gap-1.5 text-muted">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    health ? (s.ok ? "bg-emerald-600" : "bg-red-600") : "bg-slate-300"
                  }`}
                />
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-muted">
            <span className="font-mono text-[11px]">
              Copilot: <strong className="font-medium text-ink">{copilotMode}</strong>
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[11px]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${sseConnected ? "bg-emerald-600" : "bg-amber-600"}`}
              />
              {sseConnected ? "SSE Connected" : "SSE Reconnecting"}
            </span>
          </div>
        </div>
      </div>

      {/* Populate OLTP Dialog */}
      {seedOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="seed-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSeedOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-border bg-surface p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 id="seed-dialog-title" className="text-sm font-semibold text-ink">
                Populate Core Banking PostgreSQL OLTP
              </h2>
              <button
                type="button"
                onClick={() => setSeedOpen(false)}
                className="rounded px-2 py-1 text-xs text-muted hover:bg-subtle hover:text-ink"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSeed} className="mt-4 space-y-4">
              <p className="text-xs leading-relaxed text-muted">
                Generates realistic Indonesian and international banking accounts, ISO 7812 cards,
                and ISO 18245 MCC merchants in PostgreSQL. Debezium CDC streams all changes to
                Redpanda automatically.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-ink">
                  Customers
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={numCustomers}
                    onChange={(e) => setNumCustomers(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-border bg-surface px-2.5 py-2 font-mono text-xs text-ink"
                  />
                </label>
                <label className="block text-xs font-medium text-ink">
                  Merchants (ISO 18245)
                  <input
                    type="number"
                    min={10}
                    max={150}
                    value={numMerchants}
                    onChange={(e) => setNumMerchants(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-border bg-surface px-2.5 py-2 font-mono text-xs text-ink"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={resetDb}
                  onChange={(e) => setResetDb(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
                Truncate existing OLTP rows before populating
              </label>

              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setSeedOpen(false)}
                  className="min-h-[38px] rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:bg-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={seeding}
                  className="min-h-[38px] rounded-md bg-ink px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {seeding ? "Populating..." : "Run OLTP Seeder"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
