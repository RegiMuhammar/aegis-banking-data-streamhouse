"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE, TraceEvent } from "@/lib/api";

export interface TelemetryState {
  connected: boolean;
  stageCounts: Record<string, number>;
  stageLastSeen: Record<string, string | null>;
  activeStages: Record<string, boolean>;
  events: TraceEvent[];
  clearLocalLogs: () => void;
}

const DEFAULT_COUNTS: Record<string, number> = {
  OLTP_CDC: 0,
  REDPANDA: 0,
  FLINK_ENGINE: 0,
  CLICKHOUSE_HOT: 0,
  ICEBERG_COLD: 0,
  DLQ: 0,
  COPILOT: 0,
};

export function useTelemetryStream(enabled = true): TelemetryState {
  const [connected, setConnected] = useState(false);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>(DEFAULT_COUNTS);
  const [stageLastSeen, setStageLastSeen] = useState<Record<string, string | null>>({});
  const [activeStages, setActiveStages] = useState<Record<string, boolean>>({});
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const flashStage = (stage: string) => {
    setActiveStages((prev) => ({ ...prev, [stage]: true }));
    if (timersRef.current[stage]) {
      clearTimeout(timersRef.current[stage]);
    }
    timersRef.current[stage] = setTimeout(() => {
      setActiveStages((prev) => ({ ...prev, [stage]: false }));
    }, 1800);
  };

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    const es = new EventSource(`${API_BASE}/api/v1/stream/logs`);

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener("snapshot", (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        setConnected(true);
        if (data.stage_counts) setStageCounts(data.stage_counts);
        if (data.stage_last_seen) setStageLastSeen(data.stage_last_seen);
        if (Array.isArray(data.events)) {
          setEvents(data.events.slice().reverse());
        }
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener("trace", (ev: MessageEvent) => {
      try {
        const item = JSON.parse(ev.data) as TraceEvent;
        setConnected(true);
        setEvents((prev) => [item, ...prev].slice(0, 200));
        setStageCounts((prev) => ({
          ...prev,
          [item.stage]: (prev[item.stage] || 0) + 1,
        }));
        setStageLastSeen((prev) => ({ ...prev, [item.stage]: item.ts }));
        flashStage(item.stage);
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener("heartbeat", (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        setConnected(true);
        if (data.stage_counts) setStageCounts(data.stage_counts);
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
      Object.values(timersRef.current).forEach(clearTimeout);
    };
  }, [enabled]);

  return {
    connected,
    stageCounts,
    stageLastSeen,
    activeStages,
    events,
    clearLocalLogs: () => setEvents([]),
  };
}
