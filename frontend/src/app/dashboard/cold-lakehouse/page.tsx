"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import { TechnicalDisclosure } from "@/components/dashboard/TechnicalDisclosure";
import { PipelineFlowMonitor } from "@/components/PipelineFlowMonitor";

const TABLE_LABELS: Record<
  string,
  { title: string; subtitle: string; cols: string[] }
> = {
  enriched_transactions: {
    title: "Payment Audit Ledger",
    subtitle: "Immutable history of cleared and flagged payments.",
    cols: ["tx_id", "customer_name", "merchant_name", "amount_idr", "tx_city", "is_flagged"],
  },
  fraud_alerts: {
    title: "Fraud Alert Archive",
    subtitle: "Compliance record of triggered fraud rules and risk scores.",
    cols: ["alert_id", "rule_code", "severity", "customer_name", "amount_idr", "risk_score"],
  },
  dlq_transactions: {
    title: "DLQ Governance Archive",
    subtitle: "Quarantined malformed records kept out of analytics.",
    cols: ["tx_id", "card_id", "error_code", "error_reason", "rejected_at"],
  },
};

export default function ColdLakehousePage() {
  const { telemetry, hotOverview, coldTables, loading, refreshAll, notify } =
    useDashboard();

  const [selectedTable, setSelectedTable] = useState("enriched_transactions");
  const [viewMode, setViewMode] = useState<"records" | "timetravel">("records");
  const [maintDrawerOpen, setMaintDrawerOpen] = useState(false);

  const [inspectSnapId, setInspectSnapId] = useState("");
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [snapFrom, setSnapFrom] = useState("");
  const [snapTo, setSnapTo] = useState("");
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffResult, setDiffResult] = useState<{
    rows_before: number;
    rows_after: number;
    row_delta: number;
  } | null>(null);

  const [compacting, setCompacting] = useState(false);
  const [colName, setColName] = useState("");
  const [colType, setColType] = useState("STRING");
  const [evolving, setEvolving] = useState(false);

  const activeMeta =
    coldTables.find((t) => t.table === selectedTable) || coldTables[0] || null;
  const snapshots = activeMeta?.snapshots || [];

  useEffect(() => {
    if (!maintDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMaintDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [maintDrawerOpen]);

  useEffect(() => {
    if (snapshots.length >= 2) {
      setSnapTo(snapshots[0].snapshot_id);
      setSnapFrom(snapshots[snapshots.length - 1].snapshot_id);
      setInspectSnapId(snapshots[0].snapshot_id);
    } else if (snapshots.length === 1) {
      setSnapTo(snapshots[0].snapshot_id);
      setSnapFrom(snapshots[0].snapshot_id);
      setInspectSnapId(snapshots[0].snapshot_id);
    } else {
      setSnapFrom("");
      setSnapTo("");
      setInspectSnapId("");
    }
    setDiffResult(null);
  }, [selectedTable, snapshots.length]);

  const loadRows = useCallback(async (tableName: string, snapId?: string) => {
    setPreviewLoading(true);
    try {
      const res = await api.queryColdTable(tableName, snapId || undefined, 15);
      setPreviewRows(res.query.rows || []);
      setPreviewTotal(res.query.total_rows_in_snapshot || 0);
    } catch {
      setPreviewRows([]);
      setPreviewTotal(0);
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeMeta && activeMeta.snapshot_count > 0) {
      loadRows(activeMeta.table, inspectSnapId || undefined);
    } else {
      setPreviewRows([]);
      setPreviewTotal(0);
    }
  }, [activeMeta?.table, activeMeta?.snapshot_count, inspectSnapId, loadRows]);

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMeta || !snapFrom || !snapTo) return;
    setDiffLoading(true);
    try {
      const res = await api.compareSnapshots(activeMeta.table, snapFrom, snapTo);
      setDiffResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setDiffLoading(false);
    }
  };

  const handleCompact = async () => {
    if (!activeMeta) return;
    setCompacting(true);
    try {
      const res = await api.compactTable(activeMeta.table);
      notify(
        res.status === "compacted"
          ? `Compacted ${activeMeta.table}: ${res.files_before} -> ${res.files_after} Parquet files.`
          : `Table ${activeMeta.table} is already optimal.`
      );
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setCompacting(false);
    }
  };

  const handleEvolve = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = colName.trim();
    if (!cleaned || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(cleaned)) {
      notify("Enter a valid column name (letters, numbers, underscore).", "error");
      return;
    }
    setEvolving(true);
    try {
      const res = await api.evolveSchema(selectedTable, cleaned, colType);
      const regVer = res.schema_registry?.version_after ?? res.schema_registry?.version;
      notify(
        `Added column "${cleaned}" (${colType}) to Schema Registry${regVer ? ` (v${regVer} BACKWARD)` : ""}, Iceberg & ClickHouse.`
      );
      setColName("");
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setEvolving(false);
    }
  };

  const labelInfo = TABLE_LABELS[selectedTable] || {
    title: selectedTable,
    subtitle: "Open Apache Iceberg analytical table.",
    cols: [],
  };

  const displayCols =
    previewRows.length > 0
      ? labelInfo.cols.filter((c) => c in previewRows[0]).length > 0
        ? labelInfo.cols.filter((c) => c in previewRows[0])
        : Object.keys(previewRows[0]).slice(0, 6)
      : labelInfo.cols;

  return (
    <div className="space-y-6">
      {/* SECTION 1: 3 SELECTABLE OPEN LAKEHOUSE TABLES */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {loading && coldTables.length === 0 ? (
          <div className="col-span-3 rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
            Loading Apache Iceberg REST Catalog...
          </div>
        ) : coldTables.length === 0 ? (
          <div className="col-span-3 rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
            No Iceberg tables available yet. Start Docker and FastAPI to inspect MinIO lakehouse tables.
          </div>
        ) : (
          coldTables.map((t) => {
            const active = t.table === selectedTable;
            const info = TABLE_LABELS[t.table] || {
              title: t.table,
              subtitle: "Apache Iceberg v2 table.",
            };
            return (
              <button
                key={t.table}
                type="button"
                onClick={() => setSelectedTable(t.table)}
                className={`rounded-xl border p-5 text-left transition-colors ${
                  active
                    ? "border-accent bg-blue-50/40"
                    : "border-border bg-surface hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{info.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                      t.needs_compaction
                        ? "bg-amber-50 text-amber-800"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {t.needs_compaction ? "Compact" : "Optimal"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">{info.subtitle}</p>
                <div className="mt-4 flex items-center gap-4 border-t border-border pt-3 font-mono text-xs text-muted">
                  <span>
                    <strong className="text-ink">{formatNumber(t.total_records)}</strong> rows
                  </span>
                  <span>
                    <strong className="text-ink">{t.snapshot_count}</strong> snapshots
                  </span>
                  <span>
                    <strong className="text-ink">{t.total_data_files}</strong> files
                  </span>
                </div>
              </button>
            );
          })
        )}
      </section>

      {/* SECTION 2: SELECTED TABLE AUDIT & TIME TRAVEL (MAINTENANCE IN DRAWER) */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode("records")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "records"
                  ? "bg-blue-50 text-accent"
                  : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Audited Records
            </button>
            <button
              type="button"
              onClick={() => setViewMode("timetravel")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "timetravel"
                  ? "bg-blue-50 text-accent"
                  : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Time Travel Diff
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "records" && snapshots.length > 0 && (
              <select
                value={inspectSnapId}
                onChange={(e) => setInspectSnapId(e.target.value)}
                aria-label="Select snapshot"
                className="rounded-md border border-border bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink"
              >
                {snapshots.map((s, idx) => (
                  <option key={s.snapshot_id} value={s.snapshot_id}>
                    {idx === 0 ? "Latest · " : ""}
                    {formatDateTime(s.timestamp_iso)} ({s.total_records} rows)
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setMaintDrawerOpen(true)}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
            >
              Maintenance &amp; Schema
            </button>
          </div>
        </div>

        {viewMode === "records" ? (
          previewLoading ? (
            <div className="px-5 py-12 text-center text-xs text-muted">
              Querying Apache Iceberg snapshot via DuckDB...
            </div>
          ) : previewRows.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-muted">
              No snapshots committed yet for <code className="font-mono text-ink">{selectedTable}</code>.
              Flink commits Parquet checkpoints every 20 seconds when events arrive.
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <div className="border-b border-border bg-canvas/50 px-5 py-2 font-mono text-[11px] text-muted">
                Showing {previewRows.length} of {formatNumber(previewTotal)} rows in snapshot
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle font-mono text-[11px] font-medium text-muted">
                  <tr>
                    {displayCols.map((col) => (
                      <th key={col} className="border-b border-border px-4 py-2.5">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-[11px]">
                  {previewRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-canvas">
                      {displayCols.map((col) => (
                        <td key={col} className="max-w-[180px] truncate px-4 py-2.5 text-ink">
                          {row[col] == null ? "-" : String(row[col])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="p-5">
            {snapshots.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                No snapshots committed yet to compare.
              </div>
            ) : (
              <div className="space-y-4">
                <form
                  onSubmit={handleCompare}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                >
                  <label className="block text-xs font-medium text-ink">
                    Baseline Snapshot
                    <select
                      value={snapFrom}
                      onChange={(e) => setSnapFrom(e.target.value)}
                      className="mt-1 w-full rounded-md border border-border bg-canvas px-2.5 py-2 font-mono text-xs text-ink"
                    >
                      {snapshots.map((s) => (
                        <option key={s.snapshot_id} value={s.snapshot_id}>
                          {formatDateTime(s.timestamp_iso)} ({s.total_records} rows)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-ink">
                    Target Snapshot
                    <select
                      value={snapTo}
                      onChange={(e) => setSnapTo(e.target.value)}
                      className="mt-1 w-full rounded-md border border-border bg-canvas px-2.5 py-2 font-mono text-xs text-ink"
                    >
                      {snapshots.map((s) => (
                        <option key={s.snapshot_id} value={s.snapshot_id}>
                          {formatDateTime(s.timestamp_iso)} ({s.total_records} rows)
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={diffLoading}
                    className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {diffLoading ? "Comparing..." : "Compare"}
                  </button>
                </form>

                {diffResult && (
                  <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-canvas p-4 text-xs">
                    <div>
                      <div className="text-muted">Before</div>
                      <div className="mt-0.5 font-mono text-lg font-semibold text-ink">
                        {formatNumber(diffResult.rows_before)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted">After</div>
                      <div className="mt-0.5 font-mono text-lg font-semibold text-ink">
                        {formatNumber(diffResult.rows_after)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted">Net Delta</div>
                      <div className="mt-0.5 font-mono text-lg font-semibold text-emerald-700">
                        {diffResult.row_delta >= 0 ? "+" : ""}
                        {formatNumber(diffResult.row_delta)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <TechnicalDisclosure
          label="Technical Details: Iceberg Cold Path Commit Logs"
          hint="Live Tableflow checkpoint events"
        >
          <PipelineFlowMonitor
            connected={telemetry.connected}
            stageCounts={telemetry.stageCounts}
            stageLastSeen={telemetry.stageLastSeen}
            activeStages={telemetry.activeStages}
            events={telemetry.events}
            onClearLogs={telemetry.clearLocalLogs}
            avgLiveLatencyMs={hotOverview?.avg_live_latency_ms ?? 0}
            allowedStages={["ICEBERG_COLD"]}
          />
        </TechnicalDisclosure>
      </section>

      {/* ON-DEMAND DRAWER: COMPACTION, SCHEMA EVOLUTION & SNAPSHOT MANIFEST */}
      {maintDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          onClick={() => setMaintDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col border-l border-border bg-canvas shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Maintenance &amp; Schema ({selectedTable})
                </h2>
                <p className="text-xs text-muted">
                  PyIceberg compaction, zero-downtime schema evolution, and snapshots.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMaintDrawerOpen(false)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-subtle hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* PyIceberg Compaction */}
              <div className="rounded-lg border border-border bg-surface p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-ink">Small-File Compaction</div>
                    <div className="mt-0.5 font-mono text-[11px] text-muted">
                      {formatNumber(activeMeta?.total_data_files)} Parquet files · avg{" "}
                      {formatNumber(activeMeta?.avg_records_per_file)} rows/file
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCompact}
                    disabled={compacting || (activeMeta?.total_records ?? 0) === 0}
                    className="rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {compacting ? "Compacting..." : "Run Compaction"}
                  </button>
                </div>
              </div>

              {/* Zero-Downtime Schema Evolution */}
              <div className="rounded-lg border border-border bg-surface p-4 text-xs">
                <div className="font-semibold text-ink">
                  Zero-Downtime Schema Evolution (Registry + Cold + Hot)
                </div>
                <form onSubmit={handleEvolve} className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-[1fr_110px] gap-2">
                    <input
                      type="text"
                      value={colName}
                      onChange={(e) => setColName(e.target.value)}
                      placeholder="e.g. device_os"
                      className="rounded-md border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink"
                    />
                    <select
                      value={colType}
                      onChange={(e) => setColType(e.target.value)}
                      className="rounded-md border border-border bg-canvas px-2 py-2 font-mono text-xs text-ink"
                    >
                      <option value="STRING">STRING</option>
                      <option value="DOUBLE">DOUBLE</option>
                      <option value="BIGINT">BIGINT</option>
                      <option value="BOOLEAN">BOOLEAN</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={evolving}
                    className="w-full rounded-md bg-ink py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {evolving ? "Applying..." : "Add Column"}
                  </button>
                </form>

                <div className="mt-3 max-h-40 overflow-auto rounded-md border border-border bg-canvas p-2 font-mono text-[11px]">
                  <div className="grid grid-cols-2 gap-1">
                    {(activeMeta?.columns || []).map((col) => (
                      <div
                        key={col.id}
                        className="flex justify-between rounded bg-surface px-2 py-1"
                      >
                        <span className="truncate text-ink">
                          #{col.id} {col.name}
                        </span>
                        <span className="text-muted">{col.type}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Raw Snapshot Manifest */}
              <div className="rounded-lg border border-border bg-surface p-4 text-xs">
                <div className="font-semibold text-ink">
                  Snapshot History ({snapshots.length})
                </div>
                <div className="mt-2.5 max-h-52 divide-y divide-border overflow-auto font-mono text-[11px]">
                  {snapshots.length === 0 ? (
                    <div className="py-4 text-center font-sans text-muted">
                      No snapshots yet.
                    </div>
                  ) : (
                    snapshots.map((s) => (
                      <div key={s.snapshot_id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="text-ink">{s.snapshot_id}</div>
                          <div className="text-muted">{formatDateTime(s.timestamp_iso)}</div>
                        </div>
                        <div className="text-right text-muted">
                          <div className="text-ink">{s.total_records} rows</div>
                          <div>{s.total_data_files} files · {s.operation}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
