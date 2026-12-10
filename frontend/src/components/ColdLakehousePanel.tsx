"use client";

import { useEffect, useState } from "react";
import { api, IcebergTableMeta } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";

interface ColdLakehousePanelProps {
  tables: IcebergTableMeta[];
  loading: boolean;
  onRefresh: () => void;
  onNotify: (msg: string, tone?: "neutral" | "error") => void;
}

export function ColdLakehousePanel({
  tables,
  loading,
  onRefresh,
  onNotify,
}: ColdLakehousePanelProps) {
  const [selectedTable, setSelectedTable] = useState<string>("enriched_transactions");
  const [compacting, setCompacting] = useState<string | null>(null);

  // Time Travel Diff State
  const [snapFrom, setSnapFrom] = useState<string>("");
  const [snapTo, setSnapTo] = useState<string>("");
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffResult, setDiffResult] = useState<{
    rows_before: number;
    rows_after: number;
    row_delta: number;
    sample_after: Record<string, unknown>[];
  } | null>(null);

  // Zero-Downtime Schema Evolution State
  const [colName, setColName] = useState("");
  const [colType, setColType] = useState("STRING");
  const [evolving, setEvolving] = useState(false);

  const activeMeta = tables.find((t) => t.table === selectedTable) || tables[0] || null;
  const snapshots = activeMeta?.snapshots || [];

  useEffect(() => {
    if (snapshots.length >= 2) {
      setSnapTo(snapshots[0].snapshot_id);
      setSnapFrom(snapshots[snapshots.length - 1].snapshot_id);
    } else if (snapshots.length === 1) {
      setSnapTo(snapshots[0].snapshot_id);
      setSnapFrom(snapshots[0].snapshot_id);
    } else {
      setSnapFrom("");
      setSnapTo("");
    }
    setDiffResult(null);
  }, [selectedTable, snapshots.length]);

  const handleCompact = async (tableName: string) => {
    setCompacting(tableName);
    try {
      const res = await api.compactTable(tableName);
      if (res.status === "compacted") {
        onNotify(
          `PyIceberg compacted ${tableName}: ${res.files_before} -> ${res.files_after} Parquet files (${res.records_preserved} rows preserved).`
        );
      } else {
        onNotify(`Compaction skipped for ${tableName}.`);
      }
      onRefresh();
    } catch (err) {
      onNotify(`Compaction failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setCompacting(null);
    }
  };

  const handleTimeTravelDiff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMeta || !snapFrom || !snapTo) return;
    setDiffLoading(true);
    try {
      const res = await api.compareSnapshots(activeMeta.table, snapFrom, snapTo);
      setDiffResult(res);
      onNotify(
        `DuckDB Iceberg Time Travel compared ${activeMeta.table}: ${res.rows_before} -> ${res.rows_after} rows (delta ${
          res.row_delta >= 0 ? "+" : ""
        }${res.row_delta}).`
      );
    } catch (err) {
      onNotify(`Time Travel query failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setDiffLoading(false);
    }
  };

  const handleEvolveSchema = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = colName.trim();
    if (!cleaned || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(cleaned)) {
      onNotify("Column name must start with a letter and use alphanumeric/underscore characters.", "error");
      return;
    }
    setEvolving(true);
    try {
      await api.evolveSchema(selectedTable, cleaned, colType);
      onNotify(
        `Zero-downtime Schema Evolution applied: added "${cleaned}" (${colType}) to Iceberg (${selectedTable}) and ClickHouse Hot.`
      );
      setColName("");
      onRefresh();
    } catch (err) {
      onNotify(`Schema evolution failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setEvolving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Iceberg Open Tables Overview (MinIO S3 / Ready for AWS S3) */}
      {loading && tables.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-8 text-center text-xs text-muted">
          Inspecting Apache Iceberg REST Catalog on MinIO...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {tables.map((t) => {
            const selected = t.table === selectedTable;
            return (
              <div
                key={t.table}
                onClick={() => setSelectedTable(t.table)}
                className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                  selected
                    ? "border-ink bg-surface"
                    : "border-border bg-surface hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-muted">iceberg.streamhouse</div>
                    <h3 className="font-mono text-sm font-semibold text-ink">{t.table}</h3>
                  </div>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      t.needs_compaction
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {t.needs_compaction ? "Compact Recommended" : "Healthy Files"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                  <div>
                    <div className="text-[11px] text-muted">Records</div>
                    <div className="font-mono font-semibold tabular-nums text-ink">
                      {formatNumber(t.total_records)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted">Snapshots</div>
                    <div className="font-mono font-semibold tabular-nums text-ink">
                      {t.snapshot_count}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted">Parquet Files</div>
                    <div className="font-mono font-semibold tabular-nums text-ink">
                      {t.total_data_files}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="font-mono text-[10px] text-muted">
                    Schema v{(t.schema_id ?? 0) + 1} ({t.columns?.length ?? 0} cols)
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCompact(t.table);
                    }}
                    disabled={compacting !== null || t.total_records === 0}
                    className="min-h-[30px] rounded border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle disabled:opacity-50"
                  >
                    {compacting === t.table ? "Compacting..." : "Run Compaction"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Split Panel: Time Travel Audit (Left) + Zero-Downtime Schema Evolution (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* Time Travel Snapshot Comparator */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              Iceberg Snapshot Time Travel Audit ({selectedTable})
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Query historical table versions directly from MinIO Parquet via DuckDB snapshot_from_id without batch ETL.
            </p>
          </div>

          {snapshots.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted">
              No snapshots committed yet. Flink Tableflow commits new Iceberg snapshots every 20 seconds when events arrive.
            </div>
          ) : (
            <>
              <form onSubmit={handleTimeTravelDiff} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="block text-[11px] font-medium text-muted">
                  Snapshot From (Earlier)
                  <select
                    value={snapFrom}
                    onChange={(e) => setSnapFrom(e.target.value)}
                    className="mt-1 min-h-[36px] w-full rounded-md border border-border bg-surface px-2 py-1.5 font-mono text-xs text-ink"
                  >
                    {snapshots.map((s) => (
                      <option key={s.snapshot_id} value={s.snapshot_id}>
                        {s.snapshot_id.slice(0, 10)}... ({s.total_records} rows, {s.operation})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-medium text-muted">
                  Snapshot To (Later)
                  <select
                    value={snapTo}
                    onChange={(e) => setSnapTo(e.target.value)}
                    className="mt-1 min-h-[36px] w-full rounded-md border border-border bg-surface px-2 py-1.5 font-mono text-xs text-ink"
                  >
                    {snapshots.map((s) => (
                      <option key={s.snapshot_id} value={s.snapshot_id}>
                        {s.snapshot_id.slice(0, 10)}... ({s.total_records} rows, {s.operation})
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={diffLoading}
                  className="min-h-[36px] rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {diffLoading ? "Scanning..." : "Compare"}
                </button>
              </form>

              {diffResult && (
                <div className="mt-4 rounded-md border border-border bg-canvas p-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-[11px] text-muted">Rows (Before)</div>
                      <div className="font-mono text-base font-semibold tabular-nums text-ink">
                        {formatNumber(diffResult.rows_before)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">Rows (After)</div>
                      <div className="font-mono text-base font-semibold tabular-nums text-ink">
                        {formatNumber(diffResult.rows_after)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-muted">Audit Delta</div>
                      <div className="font-mono text-base font-semibold tabular-nums text-emerald-700">
                        {diffResult.row_delta >= 0 ? "+" : ""}
                        {formatNumber(diffResult.row_delta)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Snapshot Timeline Table */}
              <div className="mt-4 max-h-52 overflow-auto rounded border border-border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                    <tr>
                      <th className="border-b border-border px-2.5 py-2">Snapshot ID</th>
                      <th className="border-b border-border px-2.5 py-2">Op</th>
                      <th className="border-b border-border px-2.5 py-2 text-right">Rows</th>
                      <th className="border-b border-border px-2.5 py-2 text-right">Files</th>
                      <th className="border-b border-border px-2.5 py-2">Committed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono text-[11px]">
                    {snapshots.map((s) => (
                      <tr key={s.snapshot_id} className="hover:bg-canvas">
                        <td className="px-2.5 py-1.5 text-ink">{s.snapshot_id}</td>
                        <td className="px-2.5 py-1.5 text-muted">{s.operation}</td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums text-ink">
                          {s.total_records}
                        </td>
                        <td className="px-2.5 py-1.5 text-right tabular-nums text-ink">
                          {s.total_data_files}
                        </td>
                        <td className="px-2.5 py-1.5 text-muted">
                          {formatDateTime(s.timestamp_iso)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Zero-Downtime Schema Evolution Panel */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-ink">
              Zero-Downtime Schema Evolution
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Adds a new column via Iceberg Field ID metadata and ClickHouse ALTER TABLE without rewriting historical Parquet files.
            </p>
          </div>

          <form onSubmit={handleEvolveSchema} className="mt-3 space-y-2.5">
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <input
                type="text"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="e.g. device_os or merchant_tier"
                aria-label="New column name"
                className="min-h-[36px] rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink placeholder:text-slate-400"
              />
              <select
                value={colType}
                onChange={(e) => setColType(e.target.value)}
                aria-label="New column type"
                className="min-h-[36px] rounded-md border border-border bg-surface px-2 py-1.5 font-mono text-xs text-ink"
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
              className="min-h-[38px] w-full rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {evolving
                ? "Evolving Iceberg + ClickHouse..."
                : `Add Column to ${selectedTable} (Cold + Hot)`}
            </button>
          </form>

          {/* Active Iceberg Schema Fields */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-muted">
              <span>Current Iceberg Schema Columns</span>
              <span className="font-mono">
                {activeMeta?.columns?.length ?? 0} fields (v{(activeMeta?.schema_id ?? 0) + 1})
              </span>
            </div>
            <div className="max-h-56 overflow-auto rounded border border-border bg-canvas p-2 font-mono text-[11px]">
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {(activeMeta?.columns || []).map((col) => (
                  <div
                    key={col.id}
                    className="flex items-center justify-between rounded border border-border bg-surface px-2 py-1"
                  >
                    <span className="truncate text-ink">
                      <span className="mr-1 text-muted">#{col.id}</span>
                      {col.name}
                    </span>
                    <span className="ml-2 text-[10px] text-muted">{col.type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
