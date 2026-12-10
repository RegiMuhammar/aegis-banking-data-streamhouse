-- =============================================================================
-- Aegis Banking Data Streamhouse — ClickHouse Hot Serving Layer (<1s Latency)
-- Equivalent to Confluent Lightning Tables / Real-Time Context Engine
-- Supports online schema evolution via metadata-only ALTER TABLE ADD COLUMN
-- =============================================================================

CREATE DATABASE IF NOT EXISTS streamhouse_hot;

-- -----------------------------------------------------------------------------
-- 1. HOT RECENT TRANSACTIONS (TTL: 7 Days)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS streamhouse_hot.hot_recent_transactions (
    tx_id                 String,
    card_id               String,
    account_id            String,
    customer_id           String,
    customer_name         String,
    kyc_tier              LowCardinality(String),
    merchant_id           String,
    merchant_name         String,
    mcc_code              LowCardinality(String),
    mcc_risk_tier         LowCardinality(String),
    amount                Float64,
    amount_idr            Float64,
    currency              LowCardinality(String),
    channel               LowCardinality(String),
    tx_city               String,
    tx_country            LowCardinality(String),
    tx_lat                Float64,
    tx_lon                Float64,
    card_status           LowCardinality(String),
    account_status        LowCardinality(String),
    daily_limit           Float64,
    avg_tx_amount_30d     Float64,
    merchant_blacklisted  UInt8,
    is_flagged            UInt8,
    risk_score            Int32,
    event_time            DateTime64(3, 'UTC'),
    processed_at          DateTime64(3, 'UTC'),
    processing_latency_ms Int64
)
ENGINE = MergeTree
PARTITION BY toYYYYMMDD(event_time)
ORDER BY (account_id, event_time, tx_id)
TTL toDateTime(event_time) + INTERVAL 7 DAY;

CREATE TABLE IF NOT EXISTS streamhouse_hot.kafka_enriched_transactions (
    tx_id                 String,
    card_id               String,
    account_id            String,
    customer_id           String,
    customer_name         String,
    kyc_tier              String,
    merchant_id           String,
    merchant_name         String,
    mcc_code              String,
    mcc_risk_tier         String,
    amount                Float64,
    amount_idr            Float64,
    currency              String,
    channel               String,
    tx_city               String,
    tx_country            String,
    tx_lat                Float64,
    tx_lon                Float64,
    card_status           String,
    account_status        String,
    daily_limit           Float64,
    avg_tx_amount_30d     Float64,
    merchant_blacklisted  UInt8,
    is_flagged            UInt8,
    risk_score            Int32,
    event_time            String,
    processed_at          String,
    processing_latency_ms Int64
)
ENGINE = Kafka
SETTINGS
    kafka_broker_list = 'redpanda:9092',
    kafka_topic_list = 'curated.payment.enriched_transactions',
    kafka_group_name = 'ch_hot_enriched_tx_v1',
    kafka_format = 'JSONEachRow',
    kafka_num_consumers = 1,
    kafka_skip_broken_messages = 10;

CREATE MATERIALIZED VIEW IF NOT EXISTS streamhouse_hot.mv_enriched_transactions
TO streamhouse_hot.hot_recent_transactions AS
SELECT
    tx_id,
    card_id,
    account_id,
    customer_id,
    customer_name,
    kyc_tier,
    merchant_id,
    merchant_name,
    mcc_code,
    mcc_risk_tier,
    amount,
    amount_idr,
    currency,
    channel,
    tx_city,
    tx_country,
    tx_lat,
    tx_lon,
    card_status,
    account_status,
    daily_limit,
    avg_tx_amount_30d,
    merchant_blacklisted,
    is_flagged,
    risk_score,
    parseDateTime64BestEffortOrZero(event_time, 3, 'UTC') AS event_time,
    parseDateTime64BestEffortOrZero(processed_at, 3, 'UTC') AS processed_at,
    processing_latency_ms
FROM streamhouse_hot.kafka_enriched_transactions;

-- -----------------------------------------------------------------------------
-- 2. HOT FRAUD ALERTS (TTL: 30 Days — Real-Time Command Center Feed)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS streamhouse_hot.hot_fraud_alerts (
    alert_id              String,
    tx_id                 String,
    card_id               String,
    account_id            String,
    customer_id           String,
    customer_name         String,
    merchant_id           String,
    merchant_name         String,
    mcc_code              LowCardinality(String),
    amount                Float64,
    amount_idr            Float64,
    currency              LowCardinality(String),
    channel               LowCardinality(String),
    tx_city               String,
    tx_country            LowCardinality(String),
    rule_code             LowCardinality(String),
    rule_description      String,
    risk_score            Int32,
    severity              LowCardinality(String),
    evidence_json         String,
    event_time            DateTime64(3, 'UTC'),
    alert_time            DateTime64(3, 'UTC'),
    processing_latency_ms Int64
)
ENGINE = MergeTree
PARTITION BY toYYYYMMDD(alert_time)
ORDER BY (severity, alert_time, account_id, alert_id)
TTL toDateTime(alert_time) + INTERVAL 30 DAY;

CREATE TABLE IF NOT EXISTS streamhouse_hot.kafka_fraud_alerts (
    alert_id              String,
    tx_id                 String,
    card_id               String,
    account_id            String,
    customer_id           String,
    customer_name         String,
    merchant_id           String,
    merchant_name         String,
    mcc_code              String,
    amount                Float64,
    amount_idr            Float64,
    currency              String,
    channel               String,
    tx_city               String,
    tx_country            String,
    rule_code             String,
    rule_description      String,
    risk_score            Int32,
    severity              String,
    evidence_json         String,
    event_time            String,
    alert_time            String,
    processing_latency_ms Int64
)
ENGINE = Kafka
SETTINGS
    kafka_broker_list = 'redpanda:9092',
    kafka_topic_list = 'curated.risk.fraud_alerts',
    kafka_group_name = 'ch_hot_fraud_alerts_v1',
    kafka_format = 'JSONEachRow',
    kafka_num_consumers = 1,
    kafka_skip_broken_messages = 10;

CREATE MATERIALIZED VIEW IF NOT EXISTS streamhouse_hot.mv_fraud_alerts
TO streamhouse_hot.hot_fraud_alerts AS
SELECT
    alert_id,
    tx_id,
    card_id,
    account_id,
    customer_id,
    customer_name,
    merchant_id,
    merchant_name,
    mcc_code,
    amount,
    amount_idr,
    currency,
    channel,
    tx_city,
    tx_country,
    rule_code,
    rule_description,
    risk_score,
    severity,
    evidence_json,
    parseDateTime64BestEffortOrZero(event_time, 3, 'UTC') AS event_time,
    parseDateTime64BestEffortOrZero(alert_time, 3, 'UTC') AS alert_time,
    processing_latency_ms
FROM streamhouse_hot.kafka_fraud_alerts;

-- -----------------------------------------------------------------------------
-- 3. HOT ACCOUNT LIVE RISK STATE (Lightning Table Equivalent — ReplacingMergeTree)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS streamhouse_hot.hot_account_risk_state (
    account_id            String,
    customer_id           String,
    customer_name         String,
    kyc_tier              LowCardinality(String),
    account_status        LowCardinality(String),
    daily_limit           Float64,
    tx_count_window       Int64,
    tx_amount_idr_window  Float64,
    alert_count_window    Int64,
    max_risk_score        Int32,
    current_risk_level    LowCardinality(String),
    last_tx_id            String,
    last_tx_city          String,
    last_tx_time          DateTime64(3, 'UTC'),
    updated_at            DateTime64(3, 'UTC')
)
ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (account_id);

CREATE TABLE IF NOT EXISTS streamhouse_hot.kafka_account_live_state (
    account_id            String,
    customer_id           String,
    customer_name         String,
    kyc_tier              String,
    account_status        String,
    daily_limit           Float64,
    tx_count_window       Int64,
    tx_amount_idr_window  Float64,
    alert_count_window    Int64,
    max_risk_score        Int32,
    current_risk_level    String,
    last_tx_id            String,
    last_tx_city          String,
    last_tx_time          String,
    updated_at            String
)
ENGINE = Kafka
SETTINGS
    kafka_broker_list = 'redpanda:9092',
    kafka_topic_list = 'curated.risk.account_live_state',
    kafka_group_name = 'ch_hot_account_state_v1',
    kafka_format = 'JSONEachRow',
    kafka_num_consumers = 1,
    kafka_skip_broken_messages = 10;

CREATE MATERIALIZED VIEW IF NOT EXISTS streamhouse_hot.mv_account_live_state
TO streamhouse_hot.hot_account_risk_state AS
SELECT
    account_id,
    customer_id,
    customer_name,
    kyc_tier,
    account_status,
    daily_limit,
    tx_count_window,
    tx_amount_idr_window,
    alert_count_window,
    max_risk_score,
    current_risk_level,
    last_tx_id,
    last_tx_city,
    parseDateTime64BestEffortOrZero(last_tx_time, 3, 'UTC') AS last_tx_time,
    parseDateTime64BestEffortOrZero(updated_at, 3, 'UTC') AS updated_at
FROM streamhouse_hot.kafka_account_live_state;

-- -----------------------------------------------------------------------------
-- 4. HOT DLQ MONITOR (Shift-Left Data Contract Violations — TTL: 14 Days)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS streamhouse_hot.hot_dlq_events (
    tx_id                 String,
    card_id               String,
    account_id            String,
    error_code            LowCardinality(String),
    error_reason          String,
    raw_payload           String,
    rejected_at           DateTime64(3, 'UTC')
)
ENGINE = MergeTree
PARTITION BY toYYYYMMDD(rejected_at)
ORDER BY (rejected_at, error_code, tx_id)
TTL toDateTime(rejected_at) + INTERVAL 14 DAY;

CREATE TABLE IF NOT EXISTS streamhouse_hot.kafka_dlq_transactions (
    tx_id                 String,
    card_id               String,
    account_id            String,
    error_code            String,
    error_reason          String,
    raw_payload           String,
    rejected_at           String
)
ENGINE = Kafka
SETTINGS
    kafka_broker_list = 'redpanda:9092',
    kafka_topic_list = 'dlq.payment.transactions',
    kafka_group_name = 'ch_hot_dlq_v1',
    kafka_format = 'JSONEachRow',
    kafka_num_consumers = 1,
    kafka_skip_broken_messages = 10;

CREATE MATERIALIZED VIEW IF NOT EXISTS streamhouse_hot.mv_dlq_transactions
TO streamhouse_hot.hot_dlq_events AS
SELECT
    tx_id,
    card_id,
    account_id,
    error_code,
    error_reason,
    raw_payload,
    parseDateTime64BestEffortOrZero(rejected_at, 3, 'UTC') AS rejected_at
FROM streamhouse_hot.kafka_dlq_transactions;
