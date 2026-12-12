export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const hasBody = Boolean(init?.body);
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export interface SystemHealth {
  status: string;
  generator: {
    running: boolean;
    tps: number;
    dlq_ratio: number;
    total_sent: number;
  };
  services: {
    postgres?: { status: string; counts?: Record<string, number>; error?: string };
    redpanda_schema_registry?: {
      status: string;
      compatibility?: string;
      subject_count?: number;
      subjects?: string[];
      subject_versions?: Record<string, { id?: number; version?: number }>;
      validation_stats?: { checked: number; valid: number; invalid: number };
      error?: string;
    };
    flink?: { status: string; running_jobs?: Array<{ name: string; jid: string; state: string }>; error?: string };
    clickhouse_hot?: { status: string; overview?: HotOverview; error?: string };
    iceberg_cold?: { status: string; tables?: number; error?: string };
    ai_copilot?: { mode: string; model: string; groq_configured: boolean };
  };
}

export interface CardRecord {
  card_id: string;
  card_number_masked: string;
  card_network: string;
  card_type: string;
  card_status: string;
  account_id: string;
  account_number: string;
  currency: string;
  balance: number;
  daily_limit: number;
  account_status: string;
  customer_id: string;
  full_name: string;
  kyc_tier: string;
  home_city: string;
  home_country: string;
  avg_tx_amount_30d: number;
  risk_status: string;
}

export interface MerchantRecord {
  merchant_id: string;
  merchant_name: string;
  mcc_code: string;
  mcc_description: string;
  mcc_risk_tier: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  is_blacklisted: boolean;
}

export interface HotOverview {
  total_transactions: number;
  total_alerts: number;
  critical_alerts: number;
  high_alerts: number;
  monitored_accounts: number;
  dlq_events: number;
  avg_live_latency_ms: number;
  p95_live_latency_ms: number;
  rule_breakdown: Array<{ rule_code: string; severity: string; count: number }>;
}

export interface FraudAlert {
  alert_id: string;
  tx_id: string;
  card_id: string;
  account_id: string;
  customer_id: string;
  customer_name: string;
  merchant_id: string;
  merchant_name: string;
  mcc_code: string;
  amount: number;
  amount_idr: number;
  currency: string;
  channel: string;
  tx_city: string;
  tx_country: string;
  rule_code: string;
  rule_description: string;
  risk_score: number;
  severity: string;
  evidence_json: string;
  event_time: string;
  alert_time: string;
  processing_latency_ms: number;
}

export interface AccountRiskState {
  account_id: string;
  customer_id: string;
  customer_name: string;
  kyc_tier: string;
  account_status: string;
  daily_limit: number;
  tx_count_window: number;
  tx_amount_idr_window: number;
  alert_count_window: number;
  max_risk_score: number;
  current_risk_level: string;
  last_tx_id: string;
  last_tx_city: string;
  last_tx_time: string;
  updated_at: string;
}

export interface DlqEvent {
  tx_id: string;
  card_id: string;
  account_id: string;
  error_code: string;
  error_reason: string;
  raw_payload: string;
  rejected_at: string;
}

export interface HotTransaction {
  tx_id: string;
  card_id: string;
  account_id: string;
  customer_id: string;
  customer_name: string;
  kyc_tier: string;
  merchant_id: string;
  merchant_name: string;
  mcc_code: string;
  mcc_risk_tier: string;
  amount: number;
  amount_idr: number;
  currency: string;
  channel: string;
  tx_city: string;
  tx_country: string;
  card_status: string;
  account_status: string;
  daily_limit: number;
  avg_tx_amount_30d: number;
  merchant_blacklisted: number;
  is_flagged: number;
  risk_score: number;
  event_time: string;
  processed_at: string;
  processing_latency_ms: number;
}

export interface IcebergSnapshot {
  snapshot_id: string;
  parent_snapshot_id: string | null;
  timestamp_ms: number;
  timestamp_iso: string;
  operation: string;
  added_records: number;
  total_records: number;
  added_data_files: number;
  total_data_files: number;
  total_files_size_bytes: number;
}

export interface IcebergTableMeta {
  exists: boolean;
  table: string;
  namespace: string;
  metadata_location?: string;
  format_version?: number;
  current_snapshot_id: string | null;
  snapshot_count: number;
  total_records: number;
  total_data_files: number;
  avg_records_per_file: number;
  needs_compaction: boolean;
  schema_id?: number;
  schema_versions_count?: number;
  columns?: Array<{ id: number; name: string; type: string; required: boolean }>;
  snapshots: IcebergSnapshot[];
}

export interface TraceEvent {
  id: string;
  ts: string;
  stage: "OLTP_CDC" | "REDPANDA" | "FLINK_ENGINE" | "CLICKHOUSE_HOT" | "ICEBERG_COLD" | "DLQ" | "COPILOT";
  level: "INFO" | "WARN" | "ALERT" | "ERROR";
  tx_id?: string | null;
  card_id?: string | null;
  account_id?: string | null;
  title: string;
  detail: string;
  latency_ms?: number | null;
  metadata?: Record<string, unknown>;
}

export interface CopilotInvestigation {
  alert_id: string | null;
  account_id: string | null;
  card_id: string | null;
  synthesis_mode: string;
  model_used: string;
  report: {
    executive_summary: string;
    verdict: string;
    recommended_action: string;
    confidence: string;
    key_findings: string[];
    next_steps: string[];
    audit_snapshot_id: string | null;
  };
  policy_assessment: Record<string, unknown>;
  hot_context_summary: {
    live_risk_state: AccountRiskState | null;
    recent_tx_count: number;
    recent_alert_count: number;
  };
  cold_context_summary: {
    iceberg_tx_snapshot_id: string | null;
    historical_tx_count: number;
    historical_avg_idr: number;
    historical_max_idr: number;
    distinct_cities: string[];
    historical_alert_count: number;
  };
  agent_trace: Array<{
    node: string;
    source: string;
    elapsed_ms: number;
    summary: string;
  }>;
}

export const api = {
  getHealth: () => apiFetch<SystemHealth>("/api/v1/health"),

  // Core Banking OLTP & CDC
  seedCoreBanking: (body: { num_customers: number; num_merchants: number; reset: boolean }) =>
    apiFetch<{ status: string; counts: Record<string, number> }>("/api/v1/corebanking/seed", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listCards: (search?: string, limit = 50) =>
    apiFetch<{ count: number; cards: CardRecord[] }>(
      `/api/v1/corebanking/cards?limit=${limit}${search ? `&search=${encodeURIComponent(search)}` : ""}`
    ),
  listMerchants: (limit = 60) =>
    apiFetch<{ count: number; merchants: MerchantRecord[] }>(`/api/v1/corebanking/merchants?limit=${limit}`),
  updateCardStatus: (cardId: string, status: string) =>
    apiFetch(`/api/v1/corebanking/cards/${encodeURIComponent(cardId)}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    }),
  updateAccountLimit: (accountId: string, daily_limit: number) =>
    apiFetch(`/api/v1/corebanking/accounts/${encodeURIComponent(accountId)}/limit`, {
      method: "POST",
      body: JSON.stringify({ daily_limit }),
    }),
  updateAccountStatus: (accountId: string, status: string) =>
    apiFetch(`/api/v1/corebanking/accounts/${encodeURIComponent(accountId)}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    }),
  toggleMerchantBlacklist: (merchantId: string, is_blacklisted: boolean) =>
    apiFetch(`/api/v1/corebanking/merchants/${encodeURIComponent(merchantId)}/blacklist`, {
      method: "POST",
      body: JSON.stringify({ is_blacklisted }),
    }),
  recordCaseAction: (payload: {
    alert_id: string;
    tx_id: string;
    account_id: string;
    card_id?: string | null;
    decision: string;
    analyst_notes: string;
    apply_oltp_enforcement: boolean;
  }) =>
    apiFetch("/api/v1/corebanking/case-actions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Generator & Attack Simulator
  startGenerator: (tps: number, dlq_ratio: number) =>
    apiFetch("/api/v1/generator/start", {
      method: "POST",
      body: JSON.stringify({ tps, dlq_ratio }),
    }),
  stopGenerator: () => apiFetch("/api/v1/generator/stop", { method: "POST" }),
  emitNormalTx: (cardId?: string) =>
    apiFetch(`/api/v1/generator/normal${cardId ? `?card_id=${encodeURIComponent(cardId)}` : ""}`, {
      method: "POST",
    }),
  launchAttack: (scenario: string, card_id?: string | null, merchant_id?: string | null) =>
    apiFetch<{ scenario: string; events_emitted: number; cdc_actions: unknown[] }>("/api/v1/simulate/attack", {
      method: "POST",
      body: JSON.stringify({ scenario, card_id: card_id || null, merchant_id: merchant_id || null }),
    }),

  // Hot Serving (ClickHouse)
  getHotOverview: () => apiFetch<HotOverview>("/api/v1/hot/overview"),
  listLiveAlerts: (limit = 40, severity?: string, ruleCode?: string) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (severity) qs.set("severity", severity);
    if (ruleCode) qs.set("rule_code", ruleCode);
    return apiFetch<{ count: number; alerts: FraudAlert[] }>(`/api/v1/hot/alerts?${qs.toString()}`);
  },
  listAccountRiskStates: (limit = 40) =>
    apiFetch<{ count: number; accounts: AccountRiskState[] }>(`/api/v1/hot/accounts?limit=${limit}`),
  listRecentTransactions: (limit = 40, accountId?: string) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (accountId) qs.set("account_id", accountId);
    return apiFetch<{ count: number; transactions: HotTransaction[] }>(
      `/api/v1/hot/transactions?${qs.toString()}`
    );
  },
  listDlqEvents: (limit = 40) =>
    apiFetch<{ count: number; events: DlqEvent[] }>(`/api/v1/hot/dlq?limit=${limit}`),

  // Cold Serving (Apache Iceberg)
  getColdOverview: () => apiFetch<{ tables: IcebergTableMeta[] }>("/api/v1/cold/overview"),
  queryColdTable: (tableName: string, snapshotId?: string, limit = 25) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (snapshotId) qs.set("snapshot_id", snapshotId);
    return apiFetch<{
      metadata: IcebergTableMeta;
      query: { snapshot_id: string; total_rows_in_snapshot: number; rows: Record<string, unknown>[] };
    }>(`/api/v1/cold/tables/${encodeURIComponent(tableName)}?${qs.toString()}`);
  },
  compareSnapshots: (tableName: string, snapshotFrom: string, snapshotTo: string) =>
    apiFetch<{
      table: string;
      rows_before: number;
      rows_after: number;
      row_delta: number;
      sample_before: Record<string, unknown>[];
      sample_after: Record<string, unknown>[];
    }>(
      `/api/v1/cold/time-travel/${encodeURIComponent(tableName)}?snapshot_from=${encodeURIComponent(
        snapshotFrom
      )}&snapshot_to=${encodeURIComponent(snapshotTo)}`
    ),
  compactTable: (tableName: string) =>
    apiFetch<{
      status: string;
      table: string;
      files_before: number;
      files_after: number;
      records_preserved: number;
      new_snapshot_id: string;
    }>(`/api/v1/cold/compact/${encodeURIComponent(tableName)}`, { method: "POST" }),
  evolveSchema: (table_name: string, column_name: string, column_type: string) =>
    apiFetch<{
      status: string;
      schema_registry?: { subject?: string; version_after?: number; version?: number; status?: string };
      iceberg: Record<string, unknown>;
      clickhouse: Record<string, unknown>;
    }>("/api/v1/schema/evolve", {
      method: "POST",
      body: JSON.stringify({ table_name, column_name, column_type }),
    }),

  // LangGraph AI Copilot
  investigate: (payload: { alert_id?: string; account_id?: string; card_id?: string }) =>
    apiFetch<CopilotInvestigation>("/api/v1/copilot/investigate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
