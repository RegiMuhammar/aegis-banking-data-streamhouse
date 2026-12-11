"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import {
  ClickHouseIcon,
  IcebergIcon,
  PostgresIcon,
  ShieldLockIcon,
} from "@/components/landing/TechIcons";
import { useDashboard } from "./DashboardContext";
import { CopilotInvestigationView } from "./CopilotInvestigationView";

interface NavItem {
  href: string;
  label: string;
  pageTitle: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    pageTitle: "System Overview",
    icon: <ShieldLockIcon className="h-4 w-4" />,
  },
  {
    href: "/dashboard/core-banking",
    label: "Core Banking",
    pageTitle: "Core Banking & Traffic",
    icon: <PostgresIcon className="h-4 w-4" />,
  },
  {
    href: "/dashboard/hot-path",
    label: "Hot Path & AI",
    pageTitle: "Hot Path & AI Copilot",
    icon: <ClickHouseIcon className="h-4 w-4" />,
  },
  {
    href: "/dashboard/cold-lakehouse",
    label: "Cold Lakehouse",
    pageTitle: "Cold Path Lakehouse",
    icon: <IcebergIcon className="h-4 w-4" />,
  },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    telemetry,
    health,
    alerts,
    error,
    notice,
    notify,
    dismissNotice,
    refreshAll,
    seedModalOpen,
    setSeedModalOpen,
    copilotDrawerOpen,
    setCopilotDrawerOpen,
    copilotLoading,
    copilotError,
    copilotData,
    copilotTxId,
  } = useDashboard();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [offlineHidden, setOfflineHidden] = useState(false);

  const [numCustomers, setNumCustomers] = useState(50);
  const [numMerchants, setNumMerchants] = useState(40);
  const [resetDb, setResetDb] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/dashboard"
        ? pathname === "/dashboard"
        : pathname.startsWith(item.href)
    ) || NAV_ITEMS[0];

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setSeedModalOpen(false);
        setCopilotDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setSeedModalOpen, setCopilotDrawerOpen]);

  const handleSeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeeding(true);
    try {
      const res = await api.seedCoreBanking({
        num_customers: numCustomers,
        num_merchants: numMerchants,
        reset: resetDb,
      });
      notify(
        `Seeded ${res.counts.customers} customers, ${res.counts.cards} cards, ${res.counts.merchants} merchants.`
      );
      setSeedModalOpen(false);
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSeeding(false);
    }
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div>
        {/* Brand */}
        <div className="flex h-14 items-center gap-2.5 border-b border-border px-5">
          <Link
            href="/"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-ink font-mono text-[11px] font-semibold text-white"
          >
            AS
          </Link>
          <Link href="/" className="text-sm font-semibold tracking-tight text-ink">
            Aegis Streamhouse
          </Link>
        </div>

        {/* Clean 4-Item Menu (No numbering, no scrollbar) */}
        <nav aria-label="Dashboard navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === activeNav.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-accent"
                    : "text-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={isActive ? "text-accent" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>

                {item.href === "/dashboard/hot-path" && alerts.length > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-700">
                    {alerts.length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Minimal Footer */}
      <div className="border-t border-border p-3 text-xs">
        <div className="flex items-center gap-2 px-3 py-1.5 text-muted">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              health && !error ? "bg-emerald-500" : "bg-slate-300"
            }`}
          />
          <span>
            {health && !error
              ? telemetry.connected
                ? "Live Connected"
                : "Backend Ready"
              : "Backend Offline"}
          </span>
        </div>
        <Link
          href="/"
          className="mt-1 block rounded-md px-3 py-2 text-muted transition-colors hover:bg-subtle hover:text-ink"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      {/* Light Fixed Left Sidebar (Desktop) */}
      <aside className="hidden w-56 shrink-0 border-r border-border bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarBody}
      </aside>

      {/* Mobile Top Header */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink font-mono text-[11px] font-semibold text-white">
            AS
          </span>
          <span className="text-sm font-semibold text-ink">{activeNav.label}</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
        >
          {mobileMenuOpen ? "Close" : "Menu"}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex bg-slate-900/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="h-full w-60 border-r border-border bg-surface shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Light Top Bar */}
        <header className="hidden h-14 items-center justify-between border-b border-border bg-surface px-6 lg:flex">
          <h1 className="text-base font-semibold text-ink">
            {activeNav.pageTitle}
          </h1>
          <button
            type="button"
            onClick={() => refreshAll()}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            Refresh
          </button>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          {error && !offlineHidden && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-xs text-muted">
              <span>
                Backend offline (<code className="font-mono text-ink">localhost:8000</code>).
                Jalankan <code className="font-mono text-ink">.\scripts\dev.ps1 up</code> &amp;{" "}
                <code className="font-mono text-ink">.\scripts\dev.ps1 backend</code> untuk data live.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => refreshAll()}
                  className="font-medium text-accent hover:underline"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setOfflineHidden(true)}
                  className="text-muted hover:text-ink"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
                notice.tone === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-border bg-surface text-ink"
              }`}
            >
              <span>{notice.msg}</span>
              <button
                type="button"
                onClick={dismissNotice}
                className="text-muted hover:text-ink"
              >
                Dismiss
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Populate OLTP Modal */}
      {seedModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          onClick={() => setSeedModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold text-ink">
                Populate Core Banking Data
              </h2>
              <button
                type="button"
                onClick={() => setSeedModalOpen(false)}
                className="text-xs text-muted hover:text-ink"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSeedSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-ink">
                  Customers
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={numCustomers}
                    onChange={(e) => setNumCustomers(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink"
                  />
                </label>
                <label className="block text-xs font-medium text-ink">
                  Merchants
                  <input
                    type="number"
                    min={10}
                    max={150}
                    value={numMerchants}
                    onChange={(e) => setNumMerchants(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 font-mono text-xs text-ink"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={resetDb}
                  onChange={(e) => setResetDb(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
                Reset existing rows before seeding
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSeedModalOpen(false)}
                  className="rounded-md border border-border px-3.5 py-2 text-xs font-medium text-muted hover:bg-subtle hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={seeding}
                  className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {seeding ? "Seeding..." : "Populate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* On-Demand AI Copilot Slide-Over Drawer */}
      {copilotDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          onClick={() => setCopilotDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xl flex-col border-l border-border bg-canvas shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  AI Fraud Investigation Copilot
                </h2>
                <p className="text-xs text-muted">
                  LangGraph Hot + Cold Analysis
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCopilotDrawerOpen(false)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-subtle hover:text-ink"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <CopilotInvestigationView
                loading={copilotLoading}
                error={copilotError}
                investigation={copilotData}
                txId={copilotTxId}
                onActionRecorded={refreshAll}
                onNotify={notify}
                onAfterDecision={() => setCopilotDrawerOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
