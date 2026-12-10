"use client";

import { useState } from "react";
import { api, CardRecord, MerchantRecord } from "@/lib/api";
import { formatIDR } from "@/lib/format";

interface CoreBankingWorkbenchProps {
  cards: CardRecord[];
  merchants: MerchantRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNotify: (msg: string, tone?: "neutral" | "error") => void;
}

const ATTACK_SCENARIOS = [
  {
    key: "velocity_attack",
    label: "Velocity / Card Testing",
    desc: "6 rapid tx (3 micro-probes + 3 escalating)",
    tone: "danger",
  },
  {
    key: "impossible_travel",
    label: "Impossible Travel (Geo)",
    desc: "Home city POS then intl POS (>500 km)",
    tone: "danger",
  },
  {
    key: "spending_spike",
    label: "Spending Spike / Limit Breach",
    desc: "Single tx exceeding daily limit & 3x avg",
    tone: "danger",
  },
  {
    key: "frozen_card_attack",
    label: "Frozen Card (Live CDC + Tx)",
    desc: "Freezes card in Postgres WAL, then transacts",
    tone: "warn",
  },
  {
    key: "blacklisted_merchant_attack",
    label: "Blacklisted Merchant Tx",
    desc: "Charges card at a high-risk blacklisted merchant",
    tone: "warn",
  },
  {
    key: "dlq_bad_payload",
    label: "Malformed Payload (DLQ)",
    desc: "Negative amount / invalid currency -> Shift-Left DLQ",
    tone: "neutral",
  },
];

function statusBadge(status: string): string {
  const s = status.toUpperCase();
  if (s === "ACTIVE") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (s === "FROZEN" || s === "SUSPENDED") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-red-200 bg-red-50 text-red-800";
}

export function CoreBankingWorkbench({
  cards,
  merchants,
  loading,
  error,
  onRefresh,
  onNotify,
}: CoreBankingWorkbenchProps) {
  const [subTab, setSubTab] = useState<"cards" | "merchants">("cards");
  const [search, setSearch] = useState("");
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [newLimit, setNewLimit] = useState<string>("");

  const filteredCards = cards.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.card_id.toLowerCase().includes(q) ||
      c.account_id.toLowerCase().includes(q) ||
      c.home_city.toLowerCase().includes(q) ||
      c.card_status.toLowerCase().includes(q)
    );
  });

  const filteredMerchants = merchants.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.merchant_name.toLowerCase().includes(q) ||
      m.mcc_code.toLowerCase().includes(q) ||
      m.city.toLowerCase().includes(q)
    );
  });

  const selectedCard =
    cards.find((c) => c.card_id === selectedCardId) || filteredCards[0] || null;
  const selectedMerchant =
    merchants.find((m) => m.merchant_id === selectedMerchantId) || filteredMerchants[0] || null;

  const handleAttack = async (scenario: string) => {
    setBusyAction(scenario);
    try {
      const res = await api.launchAttack(
        scenario,
        selectedCard?.card_id,
        subTab === "merchants" ? selectedMerchant?.merchant_id : null
      );
      onNotify(
        `Scenario "${scenario}" emitted ${res.events_emitted} event(s) for ${
          selectedCard?.card_id || "selected target"
        }. Watch Live Streamhouse Flow above.`
      );
      setTimeout(onRefresh, 1200);
    } catch (err) {
      onNotify(`Attack failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleNormalTx = async () => {
    setBusyAction("normal");
    try {
      await api.emitNormalTx(selectedCard?.card_id);
      onNotify(`Normal payment emitted for ${selectedCard?.card_id}.`);
      setTimeout(onRefresh, 1000);
    } catch (err) {
      onNotify(`Transaction failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCardStatus = async (status: string) => {
    if (!selectedCard) return;
    setBusyAction(`status_${status}`);
    try {
      await api.updateCardStatus(selectedCard.card_id, status);
      onNotify(
        `PostgreSQL OLTP updated: ${selectedCard.card_id} -> ${status}. Debezium CDC event emitted.`
      );
      onRefresh();
    } catch (err) {
      onNotify(`Status update failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard) return;
    const val = Number(newLimit);
    if (!val || val <= 0) {
      onNotify("Enter a valid positive IDR daily limit.", "error");
      return;
    }
    setBusyAction("limit");
    try {
      await api.updateAccountLimit(selectedCard.account_id, val);
      onNotify(
        `PostgreSQL OLTP updated: ${selectedCard.account_id} daily_limit -> ${formatIDR(val)}. CDC propagated.`
      );
      setNewLimit("");
      onRefresh();
    } catch (err) {
      onNotify(`Limit update failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMerchantBlacklist = async (merchant: MerchantRecord) => {
    setBusyAction(`mch_${merchant.merchant_id}`);
    try {
      const nextVal = !merchant.is_blacklisted;
      await api.toggleMerchantBlacklist(merchant.merchant_id, nextVal);
      onNotify(
        `PostgreSQL OLTP updated: ${merchant.merchant_name} is_blacklisted=${nextVal}. Debezium CDC propagated.`
      );
      onRefresh();
    } catch (err) {
      onNotify(`Blacklist toggle failed: ${err instanceof Error ? err.message : String(err)}`, "error");
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
      {/* Left: Clickable Core Banking OLTP Table */}
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab("cards")}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === "cards"
                  ? "bg-ink text-white"
                  : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Cards & Accounts ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("merchants")}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === "merchants"
                  ? "bg-ink text-white"
                  : "border border-border bg-surface text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              Merchants ISO 18245 ({merchants.length})
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={subTab === "cards" ? "Search customer, card_id, city..." : "Search merchant, MCC, city..."}
            aria-label="Search Core Banking table"
            className="min-h-[34px] w-full rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-ink placeholder:text-slate-400 sm:w-60"
          />
        </div>

        {error && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            Could not load PostgreSQL OLTP records: {error}
          </div>
        )}

        {loading && cards.length === 0 ? (
          <div className="px-4 py-12 text-center text-xs text-muted">
            Loading Core Banking PostgreSQL records...
          </div>
        ) : subTab === "cards" ? (
          <div className="max-h-[540px] overflow-auto">
            {filteredCards.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted">
                No cards found. Click &quot;Populate OLTP&quot; in the top bar to seed PostgreSQL.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                  <tr>
                    <th className="border-b border-border px-3 py-2.5">Card / Account</th>
                    <th className="border-b border-border px-3 py-2.5">Customer & Home</th>
                    <th className="border-b border-border px-3 py-2.5">KYC</th>
                    <th className="border-b border-border px-3 py-2.5 text-right">Daily Limit</th>
                    <th className="border-b border-border px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCards.map((c) => {
                    const active = selectedCard?.card_id === c.card_id;
                    return (
                      <tr
                        key={c.card_id}
                        tabIndex={0}
                        onClick={() => setSelectedCardId(c.card_id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedCardId(c.card_id);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          active ? "bg-blue-50/70" : "hover:bg-canvas"
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-medium text-ink">{c.card_id}</div>
                          <div className="font-mono text-[11px] text-muted">
                            {c.card_network} {c.card_number_masked}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink">{c.full_name}</div>
                          <div className="text-[11px] text-muted">
                            {c.home_city}, {c.home_country} | Avg {formatIDR(c.avg_tx_amount_30d)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-muted">{c.kyc_tier}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">
                          {formatIDR(c.daily_limit)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${statusBadge(
                              c.card_status
                            )}`}
                          >
                            {c.card_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="max-h-[540px] overflow-auto">
            {filteredMerchants.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted">
                No merchants found. Click &quot;Populate OLTP&quot; to seed ISO 18245 merchants.
              </div>
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-subtle text-[11px] font-semibold text-muted">
                  <tr>
                    <th className="border-b border-border px-3 py-2.5">Merchant</th>
                    <th className="border-b border-border px-3 py-2.5">ISO 18245 MCC</th>
                    <th className="border-b border-border px-3 py-2.5">City</th>
                    <th className="border-b border-border px-3 py-2.5">Blacklist (CDC)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredMerchants.map((m) => {
                    const active = selectedMerchant?.merchant_id === m.merchant_id;
                    return (
                      <tr
                        key={m.merchant_id}
                        tabIndex={0}
                        onClick={() => setSelectedMerchantId(m.merchant_id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedMerchantId(m.merchant_id);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          active ? "bg-blue-50/70" : "hover:bg-canvas"
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink">{m.merchant_name}</div>
                          <div className="font-mono text-[11px] text-muted">{m.merchant_id}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-mono font-medium text-ink">{m.mcc_code}</span>
                          <span
                            className={`ml-1.5 rounded border px-1 py-0.5 font-mono text-[10px] ${
                              m.mcc_risk_tier === "HIGH"
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-border bg-subtle text-muted"
                            }`}
                          >
                            {m.mcc_risk_tier}
                          </span>
                          <div className="max-w-[200px] truncate text-[11px] text-muted">
                            {m.mcc_description}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-muted">
                          {m.city}, {m.country}
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMerchantBlacklist(m);
                            }}
                            disabled={busyAction === `mch_${m.merchant_id}`}
                            className={`min-h-[30px] rounded border px-2 py-1 font-mono text-[11px] font-medium ${
                              m.is_blacklisted
                                ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                                : "border-border bg-surface text-ink hover:bg-subtle"
                            }`}
                          >
                            {m.is_blacklisted ? "BLACKLISTED" : "Allow (Click to Ban)"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Right: Targeted Attack Simulator & Live CDC Mutation Dock */}
      <aside className="space-y-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="border-b border-border pb-3">
            <div className="text-[11px] font-medium text-muted">Selected Target Row</div>
            {selectedCard ? (
              <div className="mt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{selectedCard.full_name}</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${statusBadge(
                      selectedCard.card_status
                    )}`}
                  >
                    {selectedCard.card_status}
                  </span>
                </div>
                <div className="mt-1 font-mono text-xs text-muted">
                  {selectedCard.card_id} | {selectedCard.account_id} | {selectedCard.home_city}
                </div>
                <div className="mt-1 font-mono text-xs text-ink tabular-nums">
                  Limit: {formatIDR(selectedCard.daily_limit)} | 30d Avg: {formatIDR(selectedCard.avg_tx_amount_30d)}
                </div>
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted">Select a card row from the table.</p>
            )}
          </div>

          {/* 1-Click Payment & Attack Launchers */}
          <div className="mt-3 space-y-2">
            <div className="text-xs font-semibold text-ink">Launch Targeted Test</div>

            <button
              type="button"
              onClick={handleNormalTx}
              disabled={!selectedCard || busyAction !== null}
              className="flex min-h-[40px] w-full items-center justify-between rounded-md border border-border bg-canvas px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-subtle disabled:opacity-50"
            >
              <span>Normal Payment</span>
              <span className="font-mono text-[11px] text-muted">
                {busyAction === "normal" ? "Sending..." : "Emit 1 tx"}
              </span>
            </button>

            {ATTACK_SCENARIOS.map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => handleAttack(sc.key)}
                disabled={!selectedCard || busyAction !== null}
                className="flex min-h-[44px] w-full flex-col rounded-md border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-slate-400 hover:bg-canvas disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      sc.tone === "danger"
                        ? "text-red-700"
                        : sc.tone === "warn"
                          ? "text-amber-800"
                          : "text-ink"
                    }`}
                  >
                    {sc.label}
                  </span>
                  <span className="font-mono text-[10px] text-muted">
                    {busyAction === sc.key ? "Running..." : "Trigger"}
                  </span>
                </div>
                <span className="text-[11px] text-muted">{sc.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Live PostgreSQL OLTP Mutations (Debezium CDC Demo) */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <h3 className="text-xs font-semibold text-ink">
            Live PostgreSQL OLTP Mutation (Debezium CDC)
          </h3>
          <p className="mt-1 text-[11px] text-muted">
            Writes directly to PostgreSQL WAL. Debezium streams the change to Redpanda and updates Flink Temporal Join state in real time.
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(["ACTIVE", "FROZEN", "STOLEN"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => handleCardStatus(st)}
                disabled={!selectedCard || busyAction !== null}
                className={`min-h-[34px] flex-1 rounded-md border px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                  selectedCard?.card_status === st
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-surface text-ink hover:bg-subtle"
                } disabled:opacity-50`}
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
              aria-label="New account daily limit in IDR"
              className="min-h-[36px] min-w-0 flex-1 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs text-ink"
            />
            <button
              type="submit"
              disabled={!selectedCard || busyAction !== null}
              className="min-h-[36px] rounded-md bg-accent px-3 py-1 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Set Limit
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
