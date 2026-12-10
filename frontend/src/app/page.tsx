"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AccountRiskState,
  api,
  CardRecord,
  CopilotInvestigation,
  DlqEvent,
  FraudAlert,
  HotOverview,
  IcebergTableMeta,
  MerchantRecord,
  SystemHealth,
} from "@/lib/api";
import { useTelemetryStream } from "@/hooks/useTelemetryStream";
import { TopCommandBar } from "@/components/TopCommandBar";
import { PipelineFlowMonitor } from "@/components/PipelineFlowMonitor";
import { CoreBankingWorkbench } from "@/components/CoreBankingWorkbench";
import { HotServingPanel } from "@/components/HotServingPanel";
import { ColdLakehousePanel } from "@/components/ColdLakehousePanel";
import { CopilotDrawer } from "@/components/CopilotDrawer";

type MainTab = "simulator" | "hot" | "cold";

export default function AegisStreamhousePage() {
  const telemetry = useTelemetryStream();

  const [activeTab, setActiveTab] = useState<MainTab>("simulator");
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [merchants, setMerchants] = useState<MerchantRecord[]>([]);
  const [hotOverview, setHotOverview] = useState<HotOverview | null>(null);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [accounts, setAccounts] = useState<AccountRiskState[]>([]);
  const [dlqEvents, setDlqEvents] = useState<DlqEvent[]>([]);
  const [coldTables, setColdTables] = useState<IcebergTableMeta[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ msg: string; tone: "neutral" | "error" } | null>(null);

  // Copilot Drawer State
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [copilotData, setCopilotData] = useState<CopilotInvestigation | null>(null);
  const [copilotTxId, setCopilotTxId] = useState<string | null>(null);

  const notify = useCallback((msg: string, tone: "neutral" | "error" = "neutral") => {
    setNotice({ msg, tone });
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, c, m, ho, al, acc, dlq, cold] = await Promise.all([
        api.getHealth(),
        api.listCards(undefined, 80),
        api.listMerchants(80),
        api.getHotOverview(),
        api.listLiveAlerts(50),
        api.listAccountRiskStates(50),
        api.listDlqEvents(40),
        api.getColdOverview(),
      ]);
      setHealth(h);
      setCards(c.cards);
      setMerchants(m.merchants);
      setHotOverview(ho);
      setAlerts(al.alerts);
      setAccounts(acc.accounts);
      setDlqEvents(dlq.events);
      setColdTables(cold.tables);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Cannot reach FastAPI backend at http://localhost:8000"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 6000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  const handleInvestigateAlert = async (alert: FraudAlert) => {
    setCopilotOpen(true);
    setCopilotLoading(true);
    setCopilotError(null);
    setCopilotData(null);
    setCopilotTxId(alert.tx_id);
    try {
      const res = await api.investigate({
        alert_id: alert.alert_id,
        account_id: alert.account_id,
        card_id: alert.card_id,
      });
      setCopilotData(res);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : String(err));
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleInvestigateAccount = async (account: AccountRiskState) => {
    setCopilotOpen(true);
    setCopilotLoading(true);
    setCopilotError(null);
    setCopilotData(null);
    setCopilotTxId(account.last_tx_id);
    try {
      const res = await api.investigate({ account_id: account.account_id });
      setCopilotData(res);
    } catch (err) {
      setCopilotError(err instanceof Error ? err.message : String(err));
    } finally {
      setCopilotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <TopCommandBar
        health={health}
        sseConnected={telemetry.connected}
        onRefreshAll={refreshAll}
        onNotify={notify}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Action Feedback Banner */}
        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-xs ${
              notice.tone === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-border bg-surface text-ink"
            }`}
          >
            <span>{notice.msg}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded px-2 py-0.5 text-[11px] text-muted hover:bg-subtle hover:text-ink"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Always-Visible Live Pipeline Flow & Streaming SSE System Monitor */}
        <PipelineFlowMonitor
          connected={telemetry.connected}
          stageCounts={telemetry.stageCounts}
          stageLastSeen={telemetry.stageLastSeen}
          activeStages={telemetry.activeStages}
          events={telemetry.events}
          onClearLogs={telemetry.clearLocalLogs}
          avgLiveLatencyMs={hotOverview?.avg_live_latency_ms ?? 0}
        />

        {/* Workspace Navigation Tabs */}
        <nav
          aria-label="Streamhouse workbench sections"
          className="flex flex-wrap items-center gap-1 border-b border-border"
        >
          {[
            { id: "simulator" as const, label: "Core Banking OLTP & Attack Simulator" },
            {
              id: "hot" as const,
              label: `Hot Serving Desk: ClickHouse (${alerts.length} alerts)`,
            },
            {
              id: "cold" as const,
              label: `Cold Lakehouse: Apache Iceberg (${coldTables.length} tables)`,
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] border-b-2 px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-accent text-ink"
                    : "border-transparent text-muted hover:border-slate-300 hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Active Workspace View */}
        {activeTab === "simulator" && (
          <CoreBankingWorkbench
            cards={cards}
            merchants={merchants}
            loading={loading}
            error={error}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}

        {activeTab === "hot" && (
          <HotServingPanel
            overview={hotOverview}
            alerts={alerts}
            accounts={accounts}
            dlqEvents={dlqEvents}
            loading={loading}
            onInvestigateAlert={handleInvestigateAlert}
            onInvestigateAccount={handleInvestigateAccount}
          />
        )}

        {activeTab === "cold" && (
          <ColdLakehousePanel
            tables={coldTables}
            loading={loading}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}
      </main>

      <CopilotDrawer
        open={copilotOpen}
        loading={copilotLoading}
        error={copilotError}
        investigation={copilotData}
        txId={copilotTxId}
        onClose={() => setCopilotOpen(false)}
        onActionRecorded={refreshAll}
        onNotify={notify}
      />
    </div>
  );
}
