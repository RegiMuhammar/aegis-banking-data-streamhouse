"use client";

import { useEffect, useState } from "react";
import { api, SystemHealth } from "@/lib/api";

export function HeroStreamFlow() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((res) => {
        if (!active) return;
        setHealth(res);
        setOnline(true);
      })
      .catch(() => {
        if (!active) return;
        setOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const avgMs = health?.services?.clickhouse_hot?.overview?.avg_live_latency_ms;
  const alertCount = health?.services?.clickhouse_hot?.overview?.total_alerts;

  return (
    <div className="rounded-xl border border-slate-200 bg-[#0A1628] p-5 text-white shadow-[0_12px_36px_rgba(10,22,40,0.14)]">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="font-mono text-[11px] font-medium text-blue-300">
            DATA STREAMHOUSE FLOW
          </div>
          <div className="text-xs text-slate-300">
            Single compute pipeline with live dual serving
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
            online === true
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : online === false
                ? "border-slate-700 bg-slate-800 text-slate-300"
                : "border-slate-700 bg-slate-800 text-slate-400"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              online === true ? "bg-emerald-400" : "bg-slate-400"
            }`}
          />
          {online === true
            ? `Online${avgMs ? ` · ${avgMs} ms` : ""}`
            : online === false
              ? "Local Docker Ready"
              : "Checking..."}
        </span>
      </div>

      {/* Confluent-Style Animated Blue Tracing SVG Architecture */}
      <div className="mt-4 overflow-hidden">
        <svg
          viewBox="0 0 560 285"
          className="h-auto w-full"
          role="img"
          aria-label="Animated Data Streamhouse architecture showing PostgreSQL CDC and Payment streams flowing through Redpanda and Apache Flink into ClickHouse Hot Serving and Apache Iceberg Cold Lakehouse"
        >
          {/* Base dim connectors */}
          <g stroke="#1E3A5F" strokeWidth="2.5" fill="none" strokeLinecap="round">
            {/* Sources -> Redpanda */}
            <path d="M126 76 C 154 76, 152 142, 178 142" />
            <path d="M126 208 C 154 208, 152 142, 178 142" />
            {/* Redpanda -> Flink */}
            <path d="M276 142 L 314 142" />
            {/* Flink -> Hot / Cold / DLQ */}
            <path d="M406 142 C 428 142, 424 62, 444 62" />
            <path d="M406 142 C 428 142, 424 146, 444 146" />
            <path d="M406 142 C 428 142, 424 230, 444 230" />
          </g>

          {/* Animated Blue Tracing Lines (Confluent-style streaming pulses) */}
          <g stroke="#3B82F6" strokeWidth="2.5" fill="none" strokeLinecap="round">
            <path d="M126 76 C 154 76, 152 142, 178 142" className="animate-stream-trace" />
            <path d="M126 208 C 154 208, 152 142, 178 142" className="animate-stream-trace" />
            <path d="M276 142 L 314 142" className="animate-stream-trace" />
            <path d="M406 142 C 428 142, 424 62, 444 62" className="animate-stream-trace" stroke="#60A5FA" />
            <path d="M406 142 C 428 142, 424 146, 444 146" className="animate-stream-trace" stroke="#38BDF8" />
          </g>
          {/* Subtle Amber DLQ trace */}
          <path
            d="M406 142 C 428 142, 424 230, 444 230"
            stroke="#F59E0B"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            className="animate-stream-trace"
          />

          {/* NODE 1A: PostgreSQL OLTP CDC */}
          <g transform="translate(8, 42)">
            <rect width="118" height="68" rx="8" fill="#112240" stroke="#25426B" strokeWidth="1.2" />
            <text x="12" y="24" fill="#93C5FD" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              SOURCE · CDC
            </text>
            <text x="12" y="42" fill="#FFFFFF" fontSize="12" fontWeight="600">
              PostgreSQL 16
            </text>
            <text x="12" y="57" fill="#94A3B8" fontSize="10" fontFamily="monospace">
              Debezium WAL
            </text>
          </g>

          {/* NODE 1B: Payment Events */}
          <g transform="translate(8, 174)">
            <rect width="118" height="68" rx="8" fill="#112240" stroke="#25426B" strokeWidth="1.2" />
            <text x="12" y="24" fill="#93C5FD" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              SOURCE · TX
            </text>
            <text x="12" y="42" fill="#FFFFFF" fontSize="12" fontWeight="600">
              Payment Switch
            </text>
            <text x="12" y="57" fill="#94A3B8" fontSize="10" fontFamily="monospace">
              Card / QRIS / POS
            </text>
          </g>

          {/* NODE 2: Redpanda */}
          <g transform="translate(178, 102)">
            <rect width="98" height="80" rx="8" fill="#13294B" stroke="#3B82F6" strokeWidth="1.4" />
            <text x="11" y="24" fill="#93C5FD" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              STREAM LOG
            </text>
            <text x="11" y="44" fill="#FFFFFF" fontSize="12.5" fontWeight="700">
              Redpanda
            </text>
            <text x="11" y="60" fill="#CBD5E1" fontSize="9.5" fontFamily="monospace">
              Schema Reg.
            </text>
            <text x="11" y="72" fill="#60A5FA" fontSize="9" fontFamily="monospace">
              10 topics
            </text>
          </g>

          {/* NODE 3: Apache Flink */}
          <g transform="translate(314, 96)">
            <rect width="92" height="92" rx="8" fill="#173463" stroke="#60A5FA" strokeWidth="1.6" />
            <text x="10" y="24" fill="#BFDBFE" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              COMPUTE
            </text>
            <text x="10" y="44" fill="#FFFFFF" fontSize="12.5" fontWeight="700">
              Flink 1.19
            </text>
            <text x="10" y="61" fill="#DBEAFE" fontSize="9.5" fontFamily="monospace">
              CDC Join
            </text>
            <text x="10" y="75" fill="#DBEAFE" fontSize="9.5" fontFamily="monospace">
              4 Rules
            </text>
          </g>

          {/* NODE 4A: ClickHouse Hot */}
          <g transform="translate(444, 28)">
            <rect width="108" height="68" rx="8" fill="#112240" stroke="#3B82F6" strokeWidth="1.3" />
            <text x="10" y="22" fill="#60A5FA" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              HOT · &lt;1s
            </text>
            <text x="10" y="40" fill="#FFFFFF" fontSize="12" fontWeight="600">
              ClickHouse
            </text>
            <text x="10" y="56" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              {typeof alertCount === "number" ? `${alertCount} live alerts` : "Alerts + State"}
            </text>
          </g>

          {/* NODE 4B: Iceberg Cold */}
          <g transform="translate(444, 112)">
            <rect width="108" height="68" rx="8" fill="#112240" stroke="#38BDF8" strokeWidth="1.3" />
            <text x="10" y="22" fill="#7DD3FC" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              COLD · 20s
            </text>
            <text x="10" y="40" fill="#FFFFFF" fontSize="12" fontWeight="600">
              Iceberg v2
            </text>
            <text x="10" y="56" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              MinIO + DuckDB
            </text>
          </g>

          {/* NODE 4C: Shift-Left DLQ */}
          <g transform="translate(444, 196)">
            <rect width="108" height="62" rx="8" fill="#112240" stroke="#D97706" strokeWidth="1.2" />
            <text x="10" y="21" fill="#FCD34D" fontSize="9.5" fontFamily="monospace" fontWeight="600">
              GOVERNANCE
            </text>
            <text x="10" y="38" fill="#FFFFFF" fontSize="11.5" fontWeight="600">
              Shift-Left DLQ
            </text>
            <text x="10" y="52" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              Bad payloads
            </text>
          </g>
        </svg>
      </div>

      {/* Compact bottom caption */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 font-mono text-[11px] text-slate-400">
        <span>Zero batch ETL · Zero Lambda duplication</span>
        <span className="text-blue-300">Live SSE + LangGraph Copilot</span>
      </div>
    </div>
  );
}
