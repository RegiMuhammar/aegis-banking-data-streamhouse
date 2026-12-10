"use client";

import { useMemo, useState } from "react";
import { TraceEvent } from "@/lib/api";
import { formatNumber, formatShortTime } from "@/lib/format";

interface PipelineFlowMonitorProps {
  connected: boolean;
  stageCounts: Record<string, number>;
  stageLastSeen: Record<string, string | null>;
  activeStages: Record<string, boolean>;
  events: TraceEvent[];
  onClearLogs: () => void;
  avgLiveLatencyMs: number;
}

const STAGES: Array<{
  key: TraceEvent["stage"];
  step: string;
  label: string;
  tech: string;
  role: string;
}> = [
  { key: "OLTP_CDC", step: "01", label: "OLTP & CDC", tech: "Postgres + Debezium", role: "WAL mutations" },
  { key: "REDPANDA", step: "02", label: "Event Log", tech: "Redpanda + Schema", role: "Durable stream" },
  { key: "FLINK_ENGINE", step: "03", label: "Stream Compute", tech: "Apache Flink 1.19", role: "Join & 4 rules" },
  { key: "CLICKHOUSE_HOT", step: "04A", label: "Hot Serving", tech: "ClickHouse (<1s)", role: "Live alerts & state" },
  { key: "ICEBERG_COLD", step: "04B", label: "Cold Lakehouse", tech: "Iceberg + MinIO", role: "Audit snapshots" },
  { key: "DLQ", step: "DLQ", label: "Data Contract", tech: "Shift-Left DLQ", role: "Rejected payloads" },
];

function levelStyle(level: TraceEvent["level"]): string {
  switch (level) {
    case "ALERT":
      return "text-red-700 bg-red-50 border-red-200";
    case "ERROR":
      return "text-red-700 bg-red-50 border-red-200";
    case "WARN":
      return "text-amber-800 bg-amber-50 border-amber-200";
    default:
      return "text-slate-700 bg-subtle border-border";
  }
}

export function PipelineFlowMonitor({
  connected,
  stageCounts,
  stageLastSeen,
  activeStages,
  events,
  onClearLogs,
  avgLiveLatencyMs,
}: PipelineFlowMonitorProps) {
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (stageFilter !== "ALL" && ev.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.detail.toLowerCase().includes(q) ||
        (ev.tx_id || "").toLowerCase().includes(q) ||
        (ev.card_id || "").toLowerCase().includes(q) ||
        (ev.account_id || "").toLowerCase().includes(q)
      );
    });
  }, [events, stageFilter, search]);

  return (
    <section className="rounded-lg border border-border bg-surface">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Live Streamhouse Flow & System Trace
          </h2>
          <p className="text-xs text-muted">
            Real-time observability from PostgreSQL CDC and payment ingestion through Flink into Hot ClickHouse and Cold Apache Iceberg.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <div className="rounded border border-border bg-canvas px-2.5 py-1 font-mono tabular-nums text-ink">
            Live Flink Avg:{" "}
            <span className="font-semibold">
              {avgLiveLatencyMs > 0 ? `${avgLiveLatencyMs} ms` : "awaiting live tx"}
            </span>
          </div>
        </div>
      </div>

      {/* 6-Stage Architecture Flow Cards */}
      <div className="grid grid-cols-2 gap-2.5 border-b border-border bg-canvas/60 p-4 md:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((st) => {
          const isHot = Boolean(activeStages[st.key]);
          const isSelected = stageFilter === st.key;
          const count = stageCounts[st.key] ?? 0;
          const isAlertStage = st.key === "CLICKHOUSE_HOT" || st.key === "DLQ";

          return (
            <button
              key={st.key}
              type="button"
              onClick={() => setStageFilter(isSelected ? "ALL" : st.key)}
              className={`flex flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                isHot
                  ? isAlertStage
                    ? "border-red-500 bg-red-50/40"
                    : "border-accent bg-blue-50/40"
                  : isSelected
                    ? "border-ink bg-surface"
                    : "border-border bg-surface hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-medium text-muted">
                  {st.step}
                </span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    isHot ? (isAlertStage ? "text-red-700" : "text-accent") : "text-ink"
                  }`}
                >
                  {formatNumber(count)}
                </span>
              </div>
              <div className="mt-2">
                <div className="text-xs font-semibold text-ink">{st.label}</div>
                <div className="text-[11px] text-muted">{st.tech}</div>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border pt-1.5 font-mono text-[10px] text-muted">
                <span>{st.role}</span>
                <span>{formatShortTime(stageLastSeen[st.key])}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Trace Log Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {["ALL", "OLTP_CDC", "REDPANDA", "FLINK_ENGINE", "CLICKHOUSE_HOT", "ICEBERG_COLD", "DLQ", "COPILOT"].map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStageFilter(key)}
                className={`min-h-[30px] rounded px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  stageFilter === key
                    ? "bg-ink text-white"
                    : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                {key}
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tx_id, card_id, rule..."
            aria-label="Filter trace logs"
            className="min-h-[32px] w-48 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-ink placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClearLogs}
            className="min-h-[32px] rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-muted hover:bg-subtle hover:text-ink"
          >
            Clear View
          </button>
        </div>
      </div>

      {/* Structured Streaming Log List */}
      <div className="max-h-72 overflow-y-auto divide-y divide-border font-mono text-xs">
        {filteredEvents.length === 0 ? (
          <div className="px-4 py-8 text-center font-sans text-xs text-muted">
            {connected
              ? "No trace events in this view yet. Click a card row below and launch an attack or start the live stream to watch events flow stage-by-stage."
              : "Connecting to FastAPI SSE telemetry stream (http://localhost:8000/api/v1/stream/logs)..."}
          </div>
        ) : (
          filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="grid grid-cols-1 gap-1.5 px-4 py-2 hover:bg-canvas sm:grid-cols-[80px_124px_1fr_auto] sm:items-center sm:gap-3"
            >
              <span className="text-[11px] tabular-nums text-muted">
                {formatShortTime(ev.ts)}
              </span>
              <span
                className={`inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${levelStyle(
                  ev.level
                )}`}
              >
                {ev.stage}
              </span>
              <div className="min-w-0">
                <div className="truncate font-sans text-xs font-medium text-ink">
                  {ev.title}
                </div>
                <div className="truncate text-[11px] text-muted">{ev.detail}</div>
              </div>
              <div className="flex items-center gap-2 text-[11px] tabular-nums text-muted">
                {ev.card_id && <span className="rounded bg-subtle px-1.5 py-0.5">{ev.card_id}</span>}
                {typeof ev.latency_ms === "number" && (
                  <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-semibold text-ink">
                    {ev.latency_ms} ms
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
