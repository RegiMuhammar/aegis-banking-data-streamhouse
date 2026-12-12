-- =============================================================================
-- Aegis Banking Data Streamhouse — Unified Shift-Left Flink SQL Engine (Phase 2)
-- Single Compute Pipeline:
--   1. Shift-Left Data Contract Validation -> dlq.payment.transactions
--   2. Real-Time Debezium CDC Temporal Join Enrichment (cards, accounts, customers, merchants)
--   3. 4 Stateful Fraud Detection Rules:
--        - VELOCITY_ATTACK     (>= 5 tx/2m OR >= 3 micro card-testing tx < 50k IDR/2m)
--        - IMPOSSIBLE_TRAVEL   (Physical tx > 500 km apart within 30 min via Haversine)
--        - SPENDING_SPIKE      (amount_idr > daily_limit OR > 3x avg_tx_amount_30d & >= 2M IDR)
--        - COMPROMISED_ENTITY  (card != ACTIVE OR account != ACTIVE OR merchant_blacklisted)
--   4. Curated Output Streams -> Automatically pulled by ClickHouse Hot Serving (<1s)
-- =============================================================================

SET 'execution.runtime-mode' = 'streaming';
SET 'parallelism.default' = '1';
SET 'pipeline.name' = 'aegis-streamhouse-fraud-engine';
SET 'execution.checkpointing.interval' = '30 s';
SET 'table.exec.state.ttl' = '24 h';
SET 'table.exec.source.idle-timeout' = '1 s';

-- =============================================================================
-- SECTION 1: SOURCES (Raw Payment Events + Debezium CDC OLTP Source #1)
-- =============================================================================

CREATE TEMPORARY TABLE raw_transactions (
    tx_id          STRING,
    card_id        STRING,
    account_id     STRING,
    merchant_id    STRING,
    amount         DOUBLE,
    currency       STRING,
    channel        STRING,
    tx_city        STRING,
    tx_country     STRING,
    tx_lat         DOUBLE,
    tx_lon         DOUBLE,
    device_id      STRING,
    ip_address     STRING,
    event_time     STRING,
    simulation_tag STRING,
    kafka_ts       TIMESTAMP_LTZ(3) METADATA FROM 'timestamp' VIRTUAL,
    proc_time AS PROCTIME(),
    event_ts AS COALESCE(
        TRY_CAST(TO_TIMESTAMP_LTZ(
            UNIX_TIMESTAMP(SUBSTRING(REPLACE(event_time, 'T', ' '), 1, 19), 'yyyy-MM-dd HH:mm:ss') * 1000
            + COALESCE(TRY_CAST(SUBSTRING(event_time, 21, 3) AS BIGINT), 0),
            3
        ) AS TIMESTAMP_LTZ(3)),
        kafka_ts
    ),
    WATERMARK FOR event_ts AS event_ts
) WITH (
    'connector' = 'kafka',
    'topic' = 'raw.payment.transactions',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-aegis-raw-tx-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'json',
    'json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE cdc_customers (
    customer_id       STRING,
    full_name         STRING,
    email             STRING,
    phone             STRING,
    kyc_tier          STRING,
    home_city         STRING,
    home_country      STRING,
    home_lat          DOUBLE,
    home_lon          DOUBLE,
    avg_tx_amount_30d DOUBLE,
    risk_status       STRING,
    updated_at        STRING,
    cdc_ts            TIMESTAMP_LTZ(3) METADATA FROM 'timestamp' VIRTUAL,
    WATERMARK FOR cdc_ts AS cdc_ts,
    PRIMARY KEY (customer_id) NOT ENFORCED
) WITH (
    'connector' = 'kafka',
    'topic' = 'cdc.corebanking.customers',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-aegis-cdc-customers-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'debezium-json',
    'debezium-json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE cdc_accounts (
    account_id     STRING,
    customer_id    STRING,
    account_number STRING,
    currency       STRING,
    balance        DOUBLE,
    daily_limit    DOUBLE,
    status         STRING,
    updated_at     STRING,
    cdc_ts         TIMESTAMP_LTZ(3) METADATA FROM 'timestamp' VIRTUAL,
    WATERMARK FOR cdc_ts AS cdc_ts,
    PRIMARY KEY (account_id) NOT ENFORCED
) WITH (
    'connector' = 'kafka',
    'topic' = 'cdc.corebanking.accounts',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-aegis-cdc-accounts-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'debezium-json',
    'debezium-json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE cdc_cards (
    card_id            STRING,
    account_id         STRING,
    card_number_masked STRING,
    card_network       STRING,
    card_type          STRING,
    status             STRING,
    updated_at         STRING,
    cdc_ts             TIMESTAMP_LTZ(3) METADATA FROM 'timestamp' VIRTUAL,
    WATERMARK FOR cdc_ts AS cdc_ts,
    PRIMARY KEY (card_id) NOT ENFORCED
) WITH (
    'connector' = 'kafka',
    'topic' = 'cdc.corebanking.cards',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-aegis-cdc-cards-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'debezium-json',
    'debezium-json.ignore-parse-errors' = 'true'
);

CREATE TEMPORARY TABLE cdc_merchants (
    merchant_id     STRING,
    merchant_name   STRING,
    mcc_code        STRING,
    mcc_description STRING,
    mcc_risk_tier   STRING,
    city            STRING,
    country         STRING,
    lat             DOUBLE,
    lon             DOUBLE,
    is_blacklisted  BOOLEAN,
    updated_at      STRING,
    cdc_ts          TIMESTAMP_LTZ(3) METADATA FROM 'timestamp' VIRTUAL,
    WATERMARK FOR cdc_ts AS cdc_ts,
    PRIMARY KEY (merchant_id) NOT ENFORCED
) WITH (
    'connector' = 'kafka',
    'topic' = 'cdc.corebanking.merchants',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'properties.group.id' = 'flink-aegis-cdc-merchants-v1',
    'scan.startup.mode' = 'earliest-offset',
    'format' = 'debezium-json',
    'debezium-json.ignore-parse-errors' = 'true'
);

-- =============================================================================
-- SECTION 2: SHIFT-LEFT DATA CONTRACT VALIDATION & DLQ ROUTING
-- =============================================================================

CREATE TEMPORARY VIEW v_dlq_transactions AS
SELECT
    COALESCE(tx_id, 'tx_unknown') AS tx_id,
    COALESCE(card_id, '') AS card_id,
    COALESCE(account_id, '') AS account_id,
    CASE
        WHEN tx_id IS NULL OR CHAR_LENGTH(TRIM(tx_id)) < 4 THEN 'MISSING_TX_ID'
        WHEN card_id IS NULL OR CHAR_LENGTH(TRIM(card_id)) < 4 THEN 'MISSING_CARD_ID'
        WHEN account_id IS NULL OR CHAR_LENGTH(TRIM(account_id)) < 4 THEN 'MISSING_ACCOUNT_ID'
        WHEN merchant_id IS NULL OR CHAR_LENGTH(TRIM(merchant_id)) < 4 THEN 'MISSING_MERCHANT_ID'
        WHEN amount IS NULL OR amount <= 0 THEN 'INVALID_AMOUNT'
        WHEN currency IS NULL OR currency NOT IN ('IDR', 'SGD', 'USD', 'MYR', 'JPY', 'GBP') THEN 'UNSUPPORTED_CURRENCY'
        WHEN channel IS NULL OR channel NOT IN ('POS', 'ECOM', 'QRIS', 'ATM', 'TRANSFER') THEN 'INVALID_CHANNEL'
        WHEN tx_country IS NULL OR CHAR_LENGTH(TRIM(tx_country)) < 2 OR CHAR_LENGTH(TRIM(tx_country)) > 4 THEN 'INVALID_COUNTRY'
        WHEN tx_lat IS NULL OR tx_lat < -90.0 OR tx_lat > 90.0 OR tx_lon IS NULL OR tx_lon < -180.0 OR tx_lon > 180.0 THEN 'INVALID_COORDINATES'
        ELSE 'CONTRACT_VIOLATION'
    END AS error_code,
    CASE
        WHEN tx_id IS NULL OR CHAR_LENGTH(TRIM(tx_id)) < 4 THEN 'tx_id is null or shorter than 4 chars'
        WHEN card_id IS NULL OR CHAR_LENGTH(TRIM(card_id)) < 4 THEN 'card_id is null or shorter than 4 chars'
        WHEN account_id IS NULL OR CHAR_LENGTH(TRIM(account_id)) < 4 THEN 'account_id is null or shorter than 4 chars'
        WHEN merchant_id IS NULL OR CHAR_LENGTH(TRIM(merchant_id)) < 4 THEN 'merchant_id is null or shorter than 4 chars'
        WHEN amount IS NULL OR amount <= 0 THEN CONCAT('Non-positive amount: ', COALESCE(CAST(amount AS STRING), 'NULL'))
        WHEN currency IS NULL OR currency NOT IN ('IDR', 'SGD', 'USD', 'MYR', 'JPY', 'GBP') THEN CONCAT('Unsupported ISO 4217 currency: ', COALESCE(currency, 'NULL'))
        WHEN channel IS NULL OR channel NOT IN ('POS', 'ECOM', 'QRIS', 'ATM', 'TRANSFER') THEN CONCAT('Invalid channel: ', COALESCE(channel, 'NULL'))
        WHEN tx_country IS NULL OR CHAR_LENGTH(TRIM(tx_country)) < 2 OR CHAR_LENGTH(TRIM(tx_country)) > 4 THEN CONCAT('Invalid ISO country code: ', COALESCE(tx_country, 'NULL'))
        WHEN tx_lat IS NULL OR tx_lat < -90.0 OR tx_lat > 90.0 OR tx_lon IS NULL OR tx_lon < -180.0 OR tx_lon > 180.0 THEN 'Out-of-range geo coordinates'
        ELSE 'General data contract violation'
    END AS error_reason,
    CONCAT(
        '{"tx_id":"', COALESCE(tx_id, ''),
        '","card_id":"', COALESCE(card_id, ''),
        '","amount":', COALESCE(CAST(amount AS STRING), 'null'),
        ',"currency":"', COALESCE(currency, ''),
        '","channel":"', COALESCE(channel, ''),
        '","simulation_tag":"', COALESCE(simulation_tag, ''), '"}'
    ) AS raw_payload,
    DATE_FORMAT(CURRENT_TIMESTAMP, 'yyyy-MM-dd''T''HH:mm:ss.SSS''Z''') AS rejected_at
FROM raw_transactions
WHERE
    tx_id IS NULL OR CHAR_LENGTH(TRIM(tx_id)) < 4
    OR card_id IS NULL OR CHAR_LENGTH(TRIM(card_id)) < 4
    OR account_id IS NULL OR CHAR_LENGTH(TRIM(account_id)) < 4
    OR merchant_id IS NULL OR CHAR_LENGTH(TRIM(merchant_id)) < 4
    OR amount IS NULL OR amount <= 0
    OR currency IS NULL OR currency NOT IN ('IDR', 'SGD', 'USD', 'MYR', 'JPY', 'GBP')
    OR channel IS NULL OR channel NOT IN ('POS', 'ECOM', 'QRIS', 'ATM', 'TRANSFER')
    OR tx_country IS NULL OR CHAR_LENGTH(TRIM(tx_country)) < 2 OR CHAR_LENGTH(TRIM(tx_country)) > 4
    OR tx_lat IS NULL OR tx_lat < -90.0 OR tx_lat > 90.0
    OR tx_lon IS NULL OR tx_lon < -180.0 OR tx_lon > 180.0;

CREATE TEMPORARY VIEW v_valid_transactions AS
SELECT
    tx_id,
    card_id,
    account_id,
    merchant_id,
    amount,
    currency,
    ROUND(
        CASE currency
            WHEN 'SGD' THEN amount * 11900.0
            WHEN 'USD' THEN amount * 15800.0
            WHEN 'MYR' THEN amount * 3600.0
            WHEN 'JPY' THEN amount * 105.0
            WHEN 'GBP' THEN amount * 20100.0
            ELSE amount
        END,
        2
    ) AS amount_idr,
    channel,
    COALESCE(tx_city, 'Unknown') AS tx_city,
    tx_country,
    tx_lat,
    tx_lon,
    event_time,
    event_ts,
    proc_time
FROM raw_transactions
WHERE
    tx_id IS NOT NULL AND CHAR_LENGTH(TRIM(tx_id)) >= 4
    AND card_id IS NOT NULL AND CHAR_LENGTH(TRIM(card_id)) >= 4
    AND account_id IS NOT NULL AND CHAR_LENGTH(TRIM(account_id)) >= 4
    AND merchant_id IS NOT NULL AND CHAR_LENGTH(TRIM(merchant_id)) >= 4
    AND amount IS NOT NULL AND amount > 0
    AND currency IN ('IDR', 'SGD', 'USD', 'MYR', 'JPY', 'GBP')
    AND channel IN ('POS', 'ECOM', 'QRIS', 'ATM', 'TRANSFER')
    AND tx_country IS NOT NULL AND CHAR_LENGTH(TRIM(tx_country)) BETWEEN 2 AND 4
    AND tx_lat BETWEEN -90.0 AND 90.0
    AND tx_lon BETWEEN -180.0 AND 180.0;

-- =============================================================================
-- SECTION 3: REAL-TIME CDC ENRICHMENT (Event-Time Temporal Join)
-- =============================================================================

CREATE TEMPORARY VIEW v_enriched_base AS
SELECT
    t.tx_id,
    t.card_id,
    c.account_id,
    cu.customer_id,
    cu.full_name AS customer_name,
    cu.kyc_tier,
    m.merchant_id,
    m.merchant_name,
    m.mcc_code,
    m.mcc_risk_tier,
    t.amount,
    t.amount_idr,
    t.currency,
    t.channel,
    t.tx_city,
    t.tx_country,
    t.tx_lat,
    t.tx_lon,
    c.status AS card_status,
    a.status AS account_status,
    a.daily_limit,
    cu.avg_tx_amount_30d,
    m.is_blacklisted AS merchant_blacklisted,
    t.event_time,
    t.event_ts,
    UNIX_TIMESTAMP(DATE_FORMAT(t.event_ts, 'yyyy-MM-dd HH:mm:ss')) AS event_epoch_sec,
    t.proc_time
FROM v_valid_transactions AS t
JOIN cdc_cards FOR SYSTEM_TIME AS OF t.event_ts AS c
    ON t.card_id = c.card_id
JOIN cdc_accounts FOR SYSTEM_TIME AS OF t.event_ts AS a
    ON c.account_id = a.account_id
JOIN cdc_customers FOR SYSTEM_TIME AS OF t.event_ts AS cu
    ON a.customer_id = cu.customer_id
JOIN cdc_merchants FOR SYSTEM_TIME AS OF t.event_ts AS m
    ON t.merchant_id = m.merchant_id;

-- =============================================================================
-- SECTION 4: 4 STATEFUL FRAUD RULES + RISK SCORING
-- (Using proc_time OVER windows for sub-second immediate emission on every tx)
-- =============================================================================

-- Step 4A: Velocity features (2-minute sliding window per card)
CREATE TEMPORARY VIEW v_tx_velocity AS
SELECT
    e.*,
    COUNT(*) OVER w_vel AS tx_count_2m,
    SUM(CASE WHEN e.amount_idr < 50000.0 THEN 1 ELSE 0 END) OVER w_vel AS micro_tx_count_2m
FROM v_enriched_base AS e
WINDOW w_vel AS (
    PARTITION BY e.card_id
    ORDER BY e.proc_time
    RANGE BETWEEN INTERVAL '2' MINUTE PRECEDING AND CURRENT ROW
);

-- Step 4B: Previous transaction coordinates per card (for Impossible Travel Haversine check)
CREATE TEMPORARY VIEW v_tx_geo_features AS
SELECT
    v.*,
    FIRST_VALUE(v.tx_lat) OVER w_prev AS prev_lat,
    FIRST_VALUE(v.tx_lon) OVER w_prev AS prev_lon,
    FIRST_VALUE(v.tx_city) OVER w_prev AS prev_city,
    FIRST_VALUE(v.channel) OVER w_prev AS prev_channel,
    FIRST_VALUE(v.event_epoch_sec) OVER w_prev AS prev_event_epoch_sec
FROM v_tx_velocity AS v
WINDOW w_prev AS (
    PARTITION BY v.card_id
    ORDER BY v.proc_time
    ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
);

-- Step 4C: Compute Haversine distance (km), rule flags, risk score (0-100), and severity
CREATE TEMPORARY VIEW v_tx_scored AS
SELECT
    g.*,
    ROUND(
        6371.0 * ACOS(
            LEAST(1.0, GREATEST(-1.0,
                COS(RADIANS(g.prev_lat)) * COS(RADIANS(g.tx_lat)) * COS(RADIANS(g.tx_lon) - RADIANS(g.prev_lon))
                + SIN(RADIANS(g.prev_lat)) * SIN(RADIANS(g.tx_lat))
            ))
        ),
        1
    ) AS distance_km,
    (g.event_epoch_sec - g.prev_event_epoch_sec) AS seconds_since_prev,
    -- Rule 1: Velocity Attack / Card Testing
    (g.tx_count_2m >= 5 OR g.micro_tx_count_2m >= 3) AS rule_velocity,
    -- Rule 2: Impossible Travel (> 500 km physical tx within 30 minutes)
    (
        g.channel IN ('POS', 'ATM', 'QRIS')
        AND g.prev_channel IN ('POS', 'ATM', 'QRIS')
        AND g.tx_city <> g.prev_city
        AND (g.event_epoch_sec - g.prev_event_epoch_sec) BETWEEN 0 AND 1800
        AND (
            6371.0 * ACOS(
                LEAST(1.0, GREATEST(-1.0,
                    COS(RADIANS(g.prev_lat)) * COS(RADIANS(g.tx_lat)) * COS(RADIANS(g.tx_lon) - RADIANS(g.prev_lon))
                    + SIN(RADIANS(g.prev_lat)) * SIN(RADIANS(g.tx_lat))
                ))
            )
        ) > 500.0
    ) AS rule_impossible_travel,
    -- Rule 3: Spending Spike / Dynamic Daily Limit Breach
    (
        g.amount_idr > g.daily_limit
        OR (g.amount_idr >= 2000000.0 AND g.amount_idr > g.avg_tx_amount_30d * 3.0)
    ) AS rule_spending_spike,
    -- Rule 4: Compromised Entity via Live CDC (Frozen/Stolen Card, Suspended Account, Blacklisted Merchant)
    (
        g.card_status <> 'ACTIVE'
        OR g.account_status <> 'ACTIVE'
        OR g.merchant_blacklisted = TRUE
    ) AS rule_compromised_entity,
    -- High-risk ISO 18245 MCC bonus risk
    (g.mcc_risk_tier = 'HIGH') AS is_high_risk_mcc
FROM v_tx_geo_features AS g;

CREATE TEMPORARY VIEW v_tx_final AS
SELECT
    s.*,
    LEAST(
        100,
        (CASE WHEN s.rule_compromised_entity THEN 92 ELSE 0 END)
        + (CASE WHEN s.rule_impossible_travel THEN 90 ELSE 0 END)
        + (CASE WHEN s.rule_velocity THEN 85 ELSE 0 END)
        + (CASE WHEN s.rule_spending_spike THEN 72 ELSE 0 END)
        + (CASE WHEN s.is_high_risk_mcc THEN 15 ELSE 0 END)
    ) AS risk_score,
    CASE
        WHEN s.rule_compromised_entity OR s.rule_impossible_travel OR s.rule_velocity OR s.rule_spending_spike THEN 1
        ELSE 0
    END AS is_flagged,
    CASE
        WHEN s.rule_compromised_entity THEN 'COMPROMISED_ENTITY'
        WHEN s.rule_impossible_travel THEN 'IMPOSSIBLE_TRAVEL'
        WHEN s.rule_velocity THEN 'VELOCITY_ATTACK'
        WHEN s.rule_spending_spike THEN 'SPENDING_SPIKE'
        ELSE 'NONE'
    END AS primary_rule_code,
    CASE
        WHEN s.rule_compromised_entity THEN CONCAT(
            'Blocked entity via Live CDC: card_status=', s.card_status,
            ', account_status=', s.account_status,
            ', merchant_blacklisted=', CAST(s.merchant_blacklisted AS STRING)
        )
        WHEN s.rule_impossible_travel THEN CONCAT(
            'Impossible physical travel: ', s.prev_city, ' -> ', s.tx_city,
            ' (', CAST(s.distance_km AS STRING), ' km in ', CAST(s.seconds_since_prev AS STRING), 's)'
        )
        WHEN s.rule_velocity THEN CONCAT(
            'High card velocity: ', CAST(s.tx_count_2m AS STRING),
            ' tx in 2m (micro probes: ', CAST(s.micro_tx_count_2m AS STRING), ')'
        )
        WHEN s.rule_spending_spike THEN CONCAT(
            'Amount IDR ', CAST(CAST(s.amount_idr AS BIGINT) AS STRING),
            ' exceeded limit IDR ', CAST(CAST(s.daily_limit AS BIGINT) AS STRING),
            ' or >3x 30d avg IDR ', CAST(CAST(s.avg_tx_amount_30d AS BIGINT) AS STRING)
        )
        ELSE 'Normal transaction'
    END AS primary_rule_description,
    DATE_FORMAT(CURRENT_TIMESTAMP, 'yyyy-MM-dd''T''HH:mm:ss.SSS''Z''') AS processed_at,
    GREATEST(
        1,
        (UNIX_TIMESTAMP(DATE_FORMAT(CURRENT_TIMESTAMP, 'yyyy-MM-dd HH:mm:ss')) * 1000
         + CAST(DATE_FORMAT(CURRENT_TIMESTAMP, 'SSS') AS BIGINT))
        - (UNIX_TIMESTAMP(DATE_FORMAT(s.event_ts, 'yyyy-MM-dd HH:mm:ss')) * 1000
           + CAST(DATE_FORMAT(s.event_ts, 'SSS') AS BIGINT))
    ) AS processing_latency_ms
FROM v_tx_scored AS s;

-- Rolling 1-hour account risk summary (feeds ClickHouse ReplacingMergeTree Lightning Table)
CREATE TEMPORARY VIEW v_account_live_state AS
SELECT
    f.account_id,
    f.customer_id,
    f.customer_name,
    f.kyc_tier,
    f.account_status,
    f.daily_limit,
    COUNT(*) OVER w_acc AS tx_count_window,
    ROUND(SUM(f.amount_idr) OVER w_acc, 2) AS tx_amount_idr_window,
    SUM(CAST(f.is_flagged AS BIGINT)) OVER w_acc AS alert_count_window,
    MAX(f.risk_score) OVER w_acc AS max_risk_score,
    CASE
        WHEN MAX(f.risk_score) OVER w_acc >= 85 THEN 'CRITICAL'
        WHEN MAX(f.risk_score) OVER w_acc >= 65 THEN 'HIGH'
        WHEN MAX(f.risk_score) OVER w_acc >= 30 THEN 'MEDIUM'
        ELSE 'LOW'
    END AS current_risk_level,
    f.tx_id AS last_tx_id,
    f.tx_city AS last_tx_city,
    f.event_time AS last_tx_time,
    f.processed_at AS updated_at
FROM v_tx_final AS f
WINDOW w_acc AS (
    PARTITION BY f.account_id
    ORDER BY f.proc_time
    RANGE BETWEEN INTERVAL '1' HOUR PRECEDING AND CURRENT ROW
);

-- =============================================================================
-- SECTION 5: CURATED & DLQ KAFKA SINKS (Pulled Sub-Second by ClickHouse Hot)
-- =============================================================================

CREATE TEMPORARY TABLE sink_dlq_transactions (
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
    'format' = 'json'
);

CREATE TEMPORARY TABLE sink_enriched_transactions (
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
    'format' = 'json'
);

CREATE TEMPORARY TABLE sink_fraud_alerts (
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
    'format' = 'json'
);

CREATE TEMPORARY TABLE sink_account_live_state (
    account_id            STRING,
    customer_id           STRING,
    customer_name         STRING,
    kyc_tier              STRING,
    account_status        STRING,
    daily_limit           DOUBLE,
    tx_count_window       BIGINT,
    tx_amount_idr_window  DOUBLE,
    alert_count_window    BIGINT,
    max_risk_score        INT,
    current_risk_level    STRING,
    last_tx_id            STRING,
    last_tx_city          STRING,
    last_tx_time          STRING,
    updated_at            STRING
) WITH (
    'connector' = 'kafka',
    'topic' = 'curated.risk.account_live_state',
    'properties.bootstrap.servers' = 'redpanda:9092',
    'format' = 'json'
);

-- =============================================================================
-- SECTION 6: EXECUTE UNIFIED STREAMHOUSE STATEMENT SET (1 Single Flink Job!)
-- =============================================================================

EXECUTE STATEMENT SET
BEGIN
    -- 1. Shift-Left DLQ Sink
    INSERT INTO sink_dlq_transactions
    SELECT tx_id, card_id, account_id, error_code, error_reason, raw_payload, rejected_at
    FROM v_dlq_transactions;

    -- 2. Enriched Curated Transactions Sink
    INSERT INTO sink_enriched_transactions
    SELECT
        tx_id, card_id, account_id, customer_id, customer_name, kyc_tier,
        merchant_id, merchant_name, mcc_code, mcc_risk_tier,
        amount, amount_idr, currency, channel, tx_city, tx_country, tx_lat, tx_lon,
        card_status, account_status, daily_limit, avg_tx_amount_30d,
        CASE WHEN merchant_blacklisted THEN 1 ELSE 0 END AS merchant_blacklisted,
        is_flagged,
        CAST(risk_score AS INT) AS risk_score,
        event_time,
        processed_at,
        processing_latency_ms
    FROM v_tx_final;

    -- 3. Real-Time Fraud Alerts Sink
    INSERT INTO sink_fraud_alerts
    SELECT
        CONCAT('alrt_', tx_id) AS alert_id,
        tx_id, card_id, account_id, customer_id, customer_name,
        merchant_id, merchant_name, mcc_code,
        amount, amount_idr, currency, channel, tx_city, tx_country,
        primary_rule_code AS rule_code,
        primary_rule_description AS rule_description,
        CAST(risk_score AS INT) AS risk_score,
        CASE
            WHEN risk_score >= 85 THEN 'CRITICAL'
            WHEN risk_score >= 65 THEN 'HIGH'
            ELSE 'MEDIUM'
        END AS severity,
        CONCAT(
            '{"tx_count_2m":', CAST(tx_count_2m AS STRING),
            ',"micro_tx_count_2m":', CAST(micro_tx_count_2m AS STRING),
            ',"distance_km":', CAST(distance_km AS STRING),
            ',"prev_city":"', COALESCE(prev_city, ''),
            '","seconds_since_prev":', CAST(COALESCE(seconds_since_prev, 0) AS STRING),
            ',"card_status":"', card_status,
            '","account_status":"', account_status,
            '","merchant_blacklisted":', CASE WHEN merchant_blacklisted THEN 'true' ELSE 'false' END,
            ',"daily_limit":', CAST(CAST(daily_limit AS BIGINT) AS STRING),
            ',"avg_tx_amount_30d":', CAST(CAST(avg_tx_amount_30d AS BIGINT) AS STRING),
            '}'
        ) AS evidence_json,
        event_time,
        processed_at AS alert_time,
        processing_latency_ms
    FROM v_tx_final
    WHERE is_flagged = 1;

    -- 4. Live Account Risk State Sink (Lightning Table Equivalent)
    INSERT INTO sink_account_live_state
    SELECT
        account_id, customer_id, customer_name, kyc_tier, account_status, daily_limit,
        tx_count_window, tx_amount_idr_window, alert_count_window,
        CAST(max_risk_score AS INT) AS max_risk_score,
        current_risk_level, last_tx_id, last_tx_city, last_tx_time, updated_at
    FROM v_account_live_state;
END;
