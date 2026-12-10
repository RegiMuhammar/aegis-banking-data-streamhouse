-- =============================================================================
-- Aegis Banking Data Streamhouse — Cold Path Iceberg Sink (Phase 3)
-- Equivalent to Confluent Tableflow:
--   Materializes curated Kafka/Redpanda topics directly into Apache Iceberg
--   tables on MinIO (S3-compatible) via Iceberg REST Catalog — ZERO Batch ETL!
-- =============================================================================

SET 'execution.runtime-mode' = 'streaming';
SET 'parallelism.default' = '1';
SET 'pipeline.name' = 'aegis-streamhouse-iceberg-tableflow';
SET 'execution.checkpointing.interval' = '20 s';

-- 1. Register Apache Iceberg REST Catalog (backed by MinIO local / AWS S3 prod)
CREATE CATALOG iceberg_catalog WITH (
    'type' = 'iceberg',
    'catalog-type' = 'rest',
    'uri' = 'http://iceberg-rest:8181',
    'warehouse' = 's3://aegis-lakehouse/warehouse',
    'io-impl' = 'org.apache.iceberg.aws.s3.S3FileIO',
    's3.endpoint' = 'http://minio:9000',
    's3.path-style-access' = 'true',
    's3.access-key-id' = 'minioadmin',
    's3.secret-access-key' = 'minioadmin123',
    'client.region' = 'us-east-1'
);

CREATE DATABASE IF NOT EXISTS iceberg_catalog.streamhouse;

-- 2. Define Iceberg v2 Open Tables (Parquet + ZSTD, Partitioned by Date)
CREATE TABLE IF NOT EXISTS iceberg_catalog.streamhouse.enriched_transactions (
    tx_id                 STRING,
    card_id               STRING,
    account_id            STRING,
    customer_id           STRING,
    customer_name         STRING,
    kyc_tier              STRING,
    merchant_id           STRING,
    merchant_name         STRING,
    mcc_code              STRING,
    mcc_risk_tier         STRING,
    amount                DOUBLE,
    amount_idr            DOUBLE,
    currency              STRING,
    channel               STRING,
    tx_city               STRING,
    tx_country            STRING,
    tx_lat                DOUBLE,
    tx_lon                DOUBLE,
    card_status           STRING,
    account_status        STRING,
    daily_limit           DOUBLE,
    avg_tx_amount_30d     DOUBLE,
    merchant_blacklisted  INT,
    is_flagged            INT,
    risk_score            INT,
    event_time            STRING,
    processed_at          STRING,
    processing_latency_ms BIGINT,
    event_date            STRING
) PARTITIONED BY (event_date)
WITH (
    'format-version' = '2',
    'write.format.default' = 'parquet',
    'write.parquet.compression-codec' = 'zstd'
);

CREATE TABLE IF NOT EXISTS iceberg_catalog.streamhouse.fraud_alerts (
    alert_id              STRING,
    tx_id                 STRING,
    card_id               STRING,
    account_id            STRING,
    customer_id           STRING,
    customer_name         STRING,
    merchant_id           STRING,
    merchant_name         STRING,
    mcc_code              STRING,
    amount                DOUBLE,
    amount_idr            DOUBLE,
    currency              STRING,
    channel               STRING,
    tx_city               STRING,
    tx_country            STRING,
    rule_code             STRING,
    rule_description      STRING,
    risk_score            INT,
    severity              STRING,
    evidence_json         STRING,
    event_time            STRING,
    alert_time            STRING,
    processing_latency_ms BIGINT,
    alert_date            STRING
) PARTITIONED BY (alert_date, severity)
WITH (
    'format-version' = '2',
    'write.format.default' = 'parquet',
    'write.parquet.compression-codec' = 'zstd'
);

CREATE TABLE IF NOT EXISTS iceberg_catalog.streamhouse.dlq_transactions (
    tx_id         STRING,
    card_id       STRING,
    account_id    STRING,
    error_code    STRING,
    error_reason  STRING,
    raw_payload   STRING,
    rejected_at   STRING,
    rejected_date STRING
) PARTITIONED BY (rejected_date)
WITH (
    'format-version' = '2',
    'write.format.default' = 'parquet',
    'write.parquet.compression-codec' = 'zstd'
);

-- 3. Kafka Sources reading Curated & DLQ topics from Redpanda
CREATE TEMPORARY TABLE src_enriched_transactions (
    tx_id                 STRING,
    card_id               STRING,
    account_id            STRING,
    customer_id           STRING,
    customer_name         STRING,
    kyc_tier              STRING,
    merchant_id           STRING,
    merchant_name         STRING,
    mcc_code              STRING,
    mcc_risk_tier         STRING,
    amount                DOUBLE,
    amount_idr            DOUBLE,
    currency              STRING,
    channel               STRING,
    tx_city               STRING,
    tx_country            STRING,
    tx_lat                DOUBLE,
    tx_lon                DOUBLE,
    card_status           STRING,
    account_status        STRING,
    daily_limit           DOUBLE,
    avg_tx_amount_30d     DOUBLE,
    merchant_blacklisted  INT,
    is_flagged            INT,
    risk_score            INT,
    event_time            STRING,
    processed_at          STRING,
    processing_latency_ms BIGINT
) WITH (
    'connector' = 'kafka',
    'topic' = 'curated.payment.enriched_transactions',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-iceberg-sink-enriched-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'json',
    'json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE src_fraud_alerts (
    alert_id              STRING,
    tx_id                 STRING,
    card_id               STRING,
    account_id            STRING,
    customer_id           STRING,
    customer_name         STRING,
    merchant_id           STRING,
    merchant_name         STRING,
    mcc_code              STRING,
    amount                DOUBLE,
    amount_idr            DOUBLE,
    currency              STRING,
    channel               STRING,
    tx_city               STRING,
    tx_country            STRING,
    rule_code             STRING,
    rule_description      STRING,
    risk_score            INT,
    severity              STRING,
    evidence_json         STRING,
    event_time            STRING,
    alert_time            STRING,
    processing_latency_ms BIGINT
) WITH (
    'connector' = 'kafka',
    'topic' = 'curated.risk.fraud_alerts',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-iceberg-sink-alerts-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'json',
    'json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE src_dlq_transactions (
    tx_id        STRING,
    card_id      STRING,
    account_id   STRING,
    error_code   STRING,
    error_reason STRING,
    raw_payload  STRING,
    rejected_at  STRING
) WITH (
    'connector' = 'kafka',
    'topic' = 'dlq.payment.transactions',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-iceberg-sink-dlq-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'json',
    'json.ignore-parse-errors' = 'true'
);

-- 4. Unified Statement Set streaming all 3 topics directly into Apache Iceberg
EXECUTE STATEMENT SET
BEGIN
    INSERT INTO iceberg_catalog.streamhouse.enriched_transactions
    SELECT
        tx_id, card_id, account_id, customer_id, customer_name, kyc_tier,
        merchant_id, merchant_name, mcc_code, mcc_risk_tier,
        amount, amount_idr, currency, channel, tx_city, tx_country, tx_lat, tx_lon,
        card_status, account_status, daily_limit, avg_tx_amount_30d,
        merchant_blacklisted, is_flagged, risk_score,
        event_time, processed_at, processing_latency_ms,
        SUBSTRING(COALESCE(event_time, '2026-01-01'), 1, 10) AS event_date
    FROM src_enriched_transactions;

    INSERT INTO iceberg_catalog.streamhouse.fraud_alerts
    SELECT
        alert_id, tx_id, card_id, account_id, customer_id, customer_name,
        merchant_id, merchant_name, mcc_code,
        amount, amount_idr, currency, channel, tx_city, tx_country,
        rule_code, rule_description, risk_score, severity, evidence_json,
        event_time, alert_time, processing_latency_ms,
        SUBSTRING(COALESCE(alert_time, '2026-01-01'), 1, 10) AS alert_date
    FROM src_fraud_alerts;

    INSERT INTO iceberg_catalog.streamhouse.dlq_transactions
    SELECT
        tx_id, card_id, account_id, error_code, error_reason, raw_payload, rejected_at,
        SUBSTRING(COALESCE(rejected_at, '2026-01-01'), 1, 10) AS rejected_date
    FROM src_dlq_transactions;
END;
