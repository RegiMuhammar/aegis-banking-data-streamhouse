"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AccountRiskState,
  api,
  CardRecord,
  CopilotInvestigation,
  DlqEvent,
  FraudAlert,
  HotOverview,
  HotTransaction,
  IcebergTableMeta,
  MerchantRecord,
  SystemHealth,
} from "@/lib/api";
import { TelemetryState, useTelemetryStream } from "@/hooks/useTelemetryStream";

export interface DashboardNotice {
  msg: string;
  tone: "neutral" | "error";
}

interface DashboardContextValue {
  telemetry: TelemetryState;
  health: SystemHealth | null;
  cards: CardRecord[];
  merchants: MerchantRecord[];
  hotOverview: HotOverview | null;
  alerts: FraudAlert[];
  accounts: AccountRiskState[];
  recentTransactions: HotTransaction[];
  dlqEvents: DlqEvent[];
  coldTables: IcebergTableMeta[];
  loading: boolean;
  error: string | null;

  notice: DashboardNotice | null;
  notify: (msg: string, tone?: "neutral" | "error") => void;
  dismissNotice: () => void;
  refreshAll: () => Promise<void>;

  seedModalOpen: boolean;
  setSeedModalOpen: React.Dispatch<React.SetStateAction<boolean>>;

  tps: number;
  setTps: React.Dispatch<React.SetStateAction<number>>;
  dlqRatio: number;
  setDlqRatio: React.Dispatch<React.SetStateAction<number>>;
  genBusy: boolean;
  toggleGenerator: () => Promise<void>;

  copilotDrawerOpen: boolean;
  setCopilotDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copilotLoading: boolean;
  copilotError: string | null;
  copilotData: CopilotInvestigation | null;
  copilotTxId: string | null;
  selectedAlertId: string | null;
  investigateAlert: (alert: FraudAlert) => Promise<void>;
  investigateAccount: (account: AccountRiskState) => Promise<void>;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const telemetry = useTelemetryStream(Boolean(health) && !error);

  const [cards, setCards] = useState<CardRecord[]>([]);
  const [merchants, setMerchants] = useState<MerchantRecord[]>([]);
  const [hotOverview, setHotOverview] = useState<HotOverview | null>(null);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [accounts, setAccounts] = useState<AccountRiskState[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<HotTransaction[]>([]);
  const [dlqEvents, setDlqEvents] = useState<DlqEvent[]>([]);
  const [coldTables, setColdTables] = useState<IcebergTableMeta[]>([]);

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<DashboardNotice | null>(null);
  const [seedModalOpen, setSeedModalOpen] = useState(false);

  const [tps, setTps] = useState(1.5);
  const [dlqRatio, setDlqRatio] = useState(0.03);
  const [genBusy, setGenBusy] = useState(false);

  const [copilotDrawerOpen, setCopilotDrawerOpen] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [copilotData, setCopilotData] = useState<CopilotInvestigation | null>(null);
  const [copilotTxId, setCopilotTxId] = useState<string | null>(null);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const notify = useCallback((msg: string, tone: "neutral" | "error" = "neutral") => {
    setNotice({ msg, tone });
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const refreshAll = useCallback(async () => {
    const [h, c, m, ho, al, acc, txs, dlq, cold] = await Promise.allSettled([
      api.getHealth(),
      api.listCards(undefined, 80),
      api.listMerchants(80),
      api.getHotOverview(),
      api.listLiveAlerts(50),
      api.listAccountRiskStates(50),
      api.listRecentTransactions(40),
      api.listDlqEvents(40),
      api.getColdOverview(),
    ]);

    if (h.status === "fulfilled") {
      setHealth(h.value);
      setError(null);
    } else {
      setError(
        h.reason instanceof Error
          ? h.reason.message
          : "Cannot reach FastAPI backend at http://localhost:8000"
      );
    }

    if (c.status === "fulfilled" && Array.isArray(c.value?.cards)) setCards(c.value.cards);
    if (m.status === "fulfilled" && Array.isArray(m.value?.merchants)) setMerchants(m.value.merchants);
    if (ho.status === "fulfilled" && ho.value) setHotOverview(ho.value);
    if (al.status === "fulfilled" && Array.isArray(al.value?.alerts)) setAlerts(al.value.alerts);
    if (acc.status === "fulfilled" && Array.isArray(acc.value?.accounts)) setAccounts(acc.value.accounts);
    if (txs.status === "fulfilled" && Array.isArray(txs.value?.transactions)) {
      setRecentTransactions(txs.value.transactions);
    }
    if (dlq.status === "fulfilled" && Array.isArray(dlq.value?.events)) setDlqEvents(dlq.value.events);
    if (cold.status === "fulfilled" && Array.isArray(cold.value?.tables)) setColdTables(cold.value.tables);

    setLoading(false);
  }, []);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 6000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  const toggleGenerator = useCallback(async () => {
    const isRunning = Boolean(health?.generator?.running);
    setGenBusy(true);
    try {
      if (isRunning) {
        await api.stopGenerator();
        notify("Payment stream stopped.");
      } else {
        await api.startGenerator(tps, dlqRatio);
        notify(`Payment stream started at ${tps} tx/sec.`);
      }
      await refreshAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setGenBusy(false);
    }
  }, [health?.generator?.running, tps, dlqRatio, notify, refreshAll]);

  const investigateAlert = useCallback(async (alert: FraudAlert) => {
    setCopilotDrawerOpen(true);
    setSelectedAlertId(alert.alert_id);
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
  }, []);

  const investigateAccount = useCallback(async (account: AccountRiskState) => {
    setCopilotDrawerOpen(true);
    setSelectedAlertId(null);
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
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        telemetry,
        health,
        cards,
        merchants,
        hotOverview,
        alerts,
        accounts,
        recentTransactions,
        dlqEvents,
        coldTables,
        loading,
        error,
        notice,
        notify,
        dismissNotice,
        refreshAll,
        seedModalOpen,
        setSeedModalOpen,
        tps,
        setTps,
        dlqRatio,
        setDlqRatio,
        genBusy,
        toggleGenerator,
        copilotDrawerOpen,
        setCopilotDrawerOpen,
        copilotLoading,
        copilotError,
        copilotData,
        copilotTxId,
        selectedAlertId,
        investigateAlert,
        investigateAccount,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return ctx;
}
