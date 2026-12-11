"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api, CardRecord, MerchantRecord } from "@/lib/api";
import { formatIDR, formatNumber } from "@/lib/format";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import { TechnicalDisclosure } from "@/components/dashboard/TechnicalDisclosure";
import { PipelineFlowMonitor } from "@/components/PipelineFlowMonitor";

const ATTACK_SCENARIOS = [
  { key: "velocity_attack", label: "Velocity / Card Testing", desc: "6 rapid charges within 2 minutes" },
  { key: "impossible_travel", label: "Impossible Travel", desc: "Home city then overseas terminal (>500 km)" },
  { key: "spending_spike", label: "Spending Spike", desc: "Single charge above daily limit & 3x avg" },
  { key: "frozen_card_attack", label: "Frozen Card Attempt", desc: "Freezes card via CDC then charges it" },
  { key: "blacklisted_merchant_attack", label: "Blacklisted Merchant", desc: "Charges card at a banned merchant" },
  { key: "dlq_bad_payload", label: "Corrupt Payload (DLQ)", desc: "Invalid currency / negative amount" },
];

function statusStyle(status: string): string {
  const s = (status || "").toUpperCase();
  if (s === "ACTIVE") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (s === "FROZEN" || s === "SUSPENDED") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-red-200 bg-red-50 text-red-700";
}

export default function CoreBankingPage() {
  const {
    telemetry,
    health,
    cards,
    merchants,
    hotOverview,
    loading,
    setSeedModalOpen,
    tps,
    setTps,
    dlqRatio,
    setDlqRatio,
    genBusy,
    toggleGenerator,
    refreshAll,
    notify,
  } = useDashboard();

  const [tab, setTab] = useState<"cards" | "merchants">("cards");
  const [search, setSearch] = useState("");
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [newLimit, setNewLimit] = useState("");
  const [lastTriggerMsg, setLastTriggerMsg] = useState<string | null>(null);

  const isGenRunning = Boolean(health?.generator?.running);
  const activeCard: CardRecord | null =
    cards.find((c) => c.card_id === activeCardId) || null;

  useEffect(() => {
    if (!activeCardId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCardId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCardId]);

  const filteredCards = cards.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.full_name || "").toLowerCase().includes(q) ||
      (c.card_id || "").toLowerCase().includes(q) ||
      (c.account_id || "").toLowerCase().includes(q) ||
      (c.home_city || "").toLowerCase().includes(q)
    );
  });

  const filteredMerchants = merchants.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.merchant_name || "").toLowerCase().includes(q) ||
      (m.mcc_code || "").toLowerCase().includes(q) ||
      (m.city || "").toLowerCase().includes(q)
    );
  });

  const handleNormalTx = async () => {
    if (!activeCard) return;
    setBusyAction("normal");
    try {
      await api.emitNormalTx(activeCard.card_id);
      setLastTriggerMsg(`Normal payment sent for ${activeCard.card_id}.`);
      notify(`Normal payment emitted for ${activeCard.card_id}.`);
      setTimeout(refreshAll, 1000);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleAttack = async (scenario: string, label: string) => {
    if (!activeCard) return;
    setBusyAction(scenario);
    try {
      const res = await api.launchAttack(scenario, activeCard.card_id, null);
      setLastTriggerMsg(`${label} emitted ${res.events_emitted} event(s).`);
      notify(`${label}: emitted ${res.events_emitted} event(s) for ${activeCard.card_id}.`);
      setTimeout(refreshAll, 1200);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCardStatus = async (status: string) => {
    if (!activeCard) return;
    setBusyAction(`st_${status}`);
    try {
      await api.updateCardStatus(activeCard.card_id, status);
      notify(`Card ${activeCard.card_id} updated to ${status}.`);
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    const val = Number(newLimit);
    if (!val || val <= 0) {
      notify("Enter a valid positive IDR limit.", "error");
      return;
    }
    setBusyAction("limit");
    try {
      await api.updateAccountLimit(activeCard.account_id, val);
      notify(`Daily limit updated to ${formatIDR(val)}.`);
      setNewLimit("");
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMerchantBlacklist = async (m: MerchantRecord) => {
    setBusyAction(`m_${m.merchant_id}`);
    try {
      await api.toggleMerchantBlacklist(m.merchant_id, !m.is_blacklisted);
      notify(`Merchant "${m.merchant_name}" ${!m.is_blacklisted ? "blacklisted" : "allowed"}.`);
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: DATASET & STREAM GENERATOR BAR */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="text-sm font-semibold text-ink">
              Core Banking OLTP &amp; Traffic Generator
            </div>
            <div className="mt-0.5 font-mono text-xs text-muted">
              {formatNumber(cards.length)} cards · {formatNumber(merchants.length)} merchants ·{" "}
              {formatNumber(health?.generator?.total_sent)} emitted
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSeedModalOpen(true)}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
          >
            Populate Data
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <span>TPS</span>
            <input
              type="number"
              min={0.2}
              max={10}
              step={0.5}
              value={tps}
              onChange={(e) => setTps(Number(e.target.value))}
              disabled={isGenRunning}
              className="w-16 rounded-md border border-border bg-canvas px-2 py-1.5 font-mono text-xs text-ink disabled:opacity-60"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <span>DLQ%</span>
            <input
              type="number"
              min={0}
              max={40}
              step={1}
              value={Math.round(dlqRatio * 100)}
              onChange={(e) => setDlqRatio(Number(e.target.value) / 100)}
              disabled={isGenRunning}
              className="w-14 rounded-md border border-border bg-canvas px-2 py-1.5 font-mono text-xs text-ink disabled:opacity-60"
            />
          </label>
          <button
            type="button"
            onClick={toggleGenerator}
            disabled={genBusy || cards.length === 0}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              isGenRunning
                ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                : "bg-accent text-white hover:bg-blue-800"
            } disabled:opacity-50`}
          >
            {genBusy ? "Updating..." : isGenRunning ? "Stop Stream" : "Start Stream"}
          </button>
        </div>
      </section>

      {/* SECTION 2: OPERATIONAL LEDGER TABLE (CLICK ROW FOR SIMULATOR DRAWER) */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab("cards")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === "cards"
                  ? "bg-blue-50 text-accent"
                  : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Cards &amp; Accounts ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("merchants")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === "merchants"
                  ? "bg-blue-50 text-accent"
                  : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Merchants ({merchants.length})
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "cards" ? "Search customer or card..." : "Search merchant or MCC..."}
            aria-label="Search ledger"
            className="w-full rounded-md border border-border bg-canvas px-3 py-1.5 text-xs text-ink sm:w-60"
          />
        </div>

        {loading && cards.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-muted">
            Loading PostgreSQL OLTP records...
          </div>
        ) : tab === "cards" ? (
          <div className="max-h-[520px] overflow-auto">
            {filteredCards.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                <p>No cards found yet.</p>
                {cards.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setSeedModalOpen(true)}
                    className="mt-3 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Populate Core Banking Data
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Customer</th>
                    <th className="border-b border-border px-4 py-2.5">Card</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Daily Limit</th>
                    <th className="border-b border-border px-4 py-2.5">Status</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCards.map((c) => (
                    <tr
                      key={c.card_id}
                      onClick={() => {
                        setActiveCardId(c.card_id);
                        setLastTriggerMsg(null);
                      }}
                      className="cursor-pointer transition-colors hover:bg-canvas"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{c.full_name}</div>
                        <div className="text-[11px] text-muted">
                          {c.home_city} · {c.kyc_tier}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-ink">{c.card_id}</div>
                        <div className="font-mono text-[11px] text-muted">
                          {c.card_network} {c.card_number_masked}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                        {formatIDR(c.daily_limit)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle(
                            c.card_status
                          )}`}
                        >
                          {c.card_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveCardId(c.card_id);
                            setLastTriggerMsg(null);
                          }}
                          className="rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-accent hover:bg-blue-50"
                        >
                          Simulate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="max-h-[520px] overflow-auto">
            {filteredMerchants.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-muted">
                No merchants found. Click Populate Data above.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-medium text-muted">
                  <tr>
                    <th className="border-b border-border px-4 py-2.5">Merchant</th>
                    <th className="border-b border-border px-4 py-2.5">MCC Category</th>
                    <th className="border-b border-border px-4 py-2.5">City</th>
                    <th className="border-b border-border px-4 py-2.5 text-right">Policy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredMerchants.map((m) => (
                    <tr key={m.merchant_id} className="hover:bg-canvas">
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{m.merchant_name}</div>
                        <div className="font-mono text-[11px] text-muted">{m.merchant_id}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-ink">{m.mcc_code}</span>
                        <span className="ml-2 text-[11px] text-muted">{m.mcc_description}</span>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {m.city}, {m.country}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleMerchantBlacklist(m)}
                          disabled={busyAction === `m_${m.merchant_id}`}
                          className={`rounded-md border px-3 py-1 text-xs font-medium ${
                            m.is_blacklisted
                              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                              : "border-border bg-surface text-ink hover:bg-subtle"
                          }`}
                        >
                          {m.is_blacklisted ? "Blacklisted" : "Ban Merchant"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <TechnicalDisclosure
          label="Technical Details: PostgreSQL WAL, Debezium CDC & Source Logs"
          hint="Live CDC propagation to Redpanda & Flink"
        >
          <PipelineFlowMonitor
            connected={telemetry.connected}
            stageCounts={telemetry.stageCounts}
            stageLastSeen={telemetry.stageLastSeen}
            activeStages={telemetry.activeStages}
            events={telemetry.events}
            onClearLogs={telemetry.clearLocalLogs}
            avgLiveLatencyMs={hotOverview?.avg_live_latency_ms ?? 0}
            allowedStages={["OLTP_CDC", "REDPANDA", "DLQ"]}
          />
        </TechnicalDisclosure>
      </section>

      {/* ON-DEMAND SLIDE-OVER DRAWER: CARD CONTROLS & ATTACK SIMULATOR */}
      {activeCard && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          onClick={() => setActiveCardId(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col border-l border-border bg-canvas shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {activeCard.full_name}
                </h2>
                <p className="font-mono text-xs text-muted">
                  {activeCard.card_id} · {activeCard.home_city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCardId(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-subtle hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {lastTriggerMsg && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3.5 text-xs">
                  <div className="font-medium text-ink">{lastTriggerMsg}</div>
                  <Link
                    href="/dashboard/hot-path"
                    className="mt-2 inline-block font-semibold text-accent hover:underline"
                  >
                    Open Hot Path &amp; AI to inspect alert &rarr;
                  </Link>
                </div>
              )}

              {/* Account Controls */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">Card Status &amp; Daily Limit</span>
                  <span className="font-mono text-muted">
                    {formatIDR(activeCard.daily_limit)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(["ACTIVE", "FROZEN", "STOLEN"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleCardStatus(st)}
                      className={`rounded-md border py-1.5 font-mono text-xs font-medium ${
                        activeCard.card_status === st
                          ? "border-accent bg-blue-50 text-accent"
                          : "border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleUpdateLimit} className="mt-3 flex gap-2">
                  <input
                    type="number"
                    min={100000}
                    step={500000}
                    value={newLimit}
                    onChange={(e) => setNewLimit(e.target.value)}
                    placeholder="New daily limit (IDR)"
                    className="min-w-0 flex-1 rounded-md border border-border bg-canvas px-3 py-1.5 font-mono text-xs text-ink"
                  />
                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Update
                  </button>
                </form>
              </div>

              {/* Payment & Fraud Scenarios */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <div className="text-xs font-semibold text-ink">
                  Emit Payment or Fraud Scenario
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleNormalTx}
                    className="flex w-full items-center justify-between rounded-md border border-border bg-canvas px-3.5 py-2.5 text-left text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
                  >
                    <span>Normal Legitimate Payment</span>
                    <span className="font-mono text-[11px] text-muted">
                      {busyAction === "normal" ? "Sending..." : "Emit 1 tx"}
                    </span>
                  </button>

                  {ATTACK_SCENARIOS.map((sc) => (
                    <button
                      key={sc.key}
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleAttack(sc.key, sc.label)}
                      className="flex w-full flex-col rounded-md border border-border bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/30 disabled:opacity-50"
                    >
                      <div className="flex w-full items-center justify-between text-xs font-medium text-ink">
                        <span>{sc.label}</span>
                        <span className="font-mono text-[11px] text-accent">
                          {busyAction === sc.key ? "Running..." : "Trigger"}
                        </span>
                      </div>
                      <span className="mt-0.5 text-[11px] text-muted">{sc.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
