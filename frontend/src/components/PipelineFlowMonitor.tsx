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
  allowedStages?: Array<TraceEvent["stage"]>;
}

const STAGES: Array<{
  key: TraceEvent["stage"];
  label: string;
  tech: string;
}> = [
  { key: "OLTP_CDC", label: "OLTP & CDC", tech: "Postgres + Debezium" },
  { key: "REDPANDA", label: "Event Log", tech: "Redpanda" },
  { key: "FLINK_ENGINE", label: "Stream Compute", tech: "Flink 1.19" },
  { key: "CLICKHOUSE_HOT", label: "Hot Serving", tech: "ClickHouse" },
  { key: "ICEBERG_COLD", label: "Cold Lakehouse", tech: "Iceberg" },
  { key: "DLQ", label: "Data Contract", tech: "DLQ" },
];

function levelBadge(level: TraceEvent["level"]): string {
  switch (level) {
    case "ALERT":
    case "ERROR":
      return "text-red-700 bg-red-50 border-red-200";
    case "WARN":
      return "text-amber-800 bg-amber-50 border-amber-200";
    default:
      return "text-muted bg-subtle border-border";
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
  allowedStages,
}: PipelineFlowMonitorProps) {
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const visibleStages = useMemo(() => {
    if (!allowedStages || allowedStages.length === 0) return STAGES;
    return STAGES.filter((s) => allowedStages.includes(s.key));
  }, [allowedStages]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (allowedStages && allowedStages.length > 0 && !allowedStages.includes(ev.stage)) {
        return false;
      }
      if (stageFilter !== "ALL" && ev.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.detail.toLowerCase().includes(q) ||
        (ev.tx_id || "").toLowerCase().includes(q) ||
        (ev.card_id || "").toLowerCase().includes(q)
      );
    });
  }, [events, stageFilter, search, allowedStages]);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* Stage Counters */}
      <div
        className={`grid grid-cols-2 gap-2 border-b border-border bg-canvas/50 p-3 ${
          visibleStages.length >= 6 ? "sm:grid-cols-3 lg:grid-cols-6" : "sm:grid-cols-3"
        }`}
      >
        {visibleStages.map((st) => {
          const isHot = Boolean(activeStages[st.key]);
          const isSelected = stageFilter === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => setStageFilter(isSelected ? "ALL" : st.key)}
              className={`rounded-md border px-3 py-2 text-left transition-colors ${
                isSelected
                  ? "border-accent bg-blue-50/70"
                  : isHot
                    ? "border-blue-300 bg-surface"
                    : "border-border bg-surface hover:bg-subtle/60"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-ink">{st.label}</span>
                <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                  {formatNumber(stageCounts[st.key] ?? 0)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted">
                <span>{st.tech}</span>
                <span className="font-mono">{formatShortTime(stageLastSeen[st.key])}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 text-xs">
        <div className="flex items-center gap-2 text-muted">
          <span className="font-mono text-[11px]">
            Avg latency:{" "}
            <strong className="text-ink">
              {avgLiveLatencyMs > 0 ? `${avgLiveLatencyMs} ms` : "N/A"}
            </strong>
          </span>
          {stageFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setStageFilter("ALL")}
              className="text-[11px] font-medium text-accent hover:underline"
            >
              Clear stage filter ({stageFilter})
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs..."
            aria-label="Filter trace logs"
            className="w-44 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs text-ink"
          />
          <button
            type="button"
            onClick={onClearLogs}
            className="rounded-md border border-border px-2.5 py-1 text-xs text-muted hover:bg-subtle hover:text-ink"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Event Stream */}
      <div className="max-h-60 divide-y divide-border overflow-y-auto font-mono text-xs">
        {filteredEvents.length === 0 ? (
          <div className="px-4 py-8 text-center font-sans text-xs text-muted">
            {connected
              ? "No streaming events in this view yet."
              : "Waiting for backend SSE stream."}
          </div>
        ) : (
          filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="grid grid-cols-1 gap-1 px-3 py-2 hover:bg-canvas sm:grid-cols-[72px_118px_1fr_auto] sm:items-center sm:gap-3"
            >
              <span className="text-[11px] tabular-nums text-muted">
                {formatShortTime(ev.ts)}
              </span>
              <span
                className={`inline-flex w-fit rounded border px-1.5 py-0.5 text-[10px] font-semibold ${levelBadge(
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
              <div className="flex items-center gap-1.5 text-[11px] text-muted">
                {ev.card_id && <span>{ev.card_id}</span>}
                {typeof ev.latency_ms === "number" && (
                  <span className="font-semibold text-ink">{ev.latency_ms} ms</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
