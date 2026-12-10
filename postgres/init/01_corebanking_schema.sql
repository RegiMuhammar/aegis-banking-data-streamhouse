-- =============================================================================
-- Aegis Banking Data Streamhouse — Core Banking OLTP Schema (Source #1)
-- Configured for PostgreSQL Logical Replication (Debezium CDC)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Auto-update updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Customers Table
CREATE TABLE IF NOT EXISTS customers (
    customer_id       VARCHAR(36) PRIMARY KEY,
    full_name         VARCHAR(120) NOT NULL,
    email             VARCHAR(160) NOT NULL,
    phone             VARCHAR(32) NOT NULL,
    kyc_tier          VARCHAR(20) NOT NULL CHECK (kyc_tier IN ('BASIC', 'VERIFIED', 'PRIORITY')),
    home_city         VARCHAR(64) NOT NULL,
    home_country      VARCHAR(8) NOT NULL DEFAULT 'ID',
    home_lat          DOUBLE PRECISION NOT NULL,
    home_lon          DOUBLE PRECISION NOT NULL,
    avg_tx_amount_30d DOUBLE PRECISION NOT NULL DEFAULT 500000.0,
    risk_status       VARCHAR(20) NOT NULL DEFAULT 'LOW' CHECK (risk_status IN ('LOW', 'MEDIUM', 'HIGH')),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Accounts Table
CREATE TABLE IF NOT EXISTS accounts (
    account_id        VARCHAR(36) PRIMARY KEY,
    customer_id       VARCHAR(36) NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
    account_number    VARCHAR(32) NOT NULL UNIQUE,
    currency          VARCHAR(8) NOT NULL DEFAULT 'IDR',
    balance           DOUBLE PRECISION NOT NULL DEFAULT 25000000.0,
    daily_limit       DOUBLE PRECISION NOT NULL DEFAULT 15000000.0,
    status            VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FROZEN', 'SUSPENDED', 'CLOSED')),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Cards Table
CREATE TABLE IF NOT EXISTS cards (
    card_id            VARCHAR(36) PRIMARY KEY,
    account_id         VARCHAR(36) NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
    card_number_masked VARCHAR(24) NOT NULL,
    card_network       VARCHAR(20) NOT NULL DEFAULT 'VISA',
    card_type          VARCHAR(20) NOT NULL CHECK (card_type IN ('DEBIT', 'CREDIT')),
    status             VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FROZEN', 'STOLEN', 'EXPIRED')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Merchants Table (ISO 18245 MCC + Real Geo Coordinates)
CREATE TABLE IF NOT EXISTS merchants (
    merchant_id       VARCHAR(36) PRIMARY KEY,
    merchant_name     VARCHAR(140) NOT NULL,
    mcc_code          VARCHAR(8) NOT NULL,
    mcc_description   VARCHAR(160) NOT NULL,
    mcc_risk_tier     VARCHAR(20) NOT NULL DEFAULT 'STANDARD' CHECK (mcc_risk_tier IN ('STANDARD', 'HIGH')),
    city              VARCHAR(64) NOT NULL,
    country           VARCHAR(8) NOT NULL DEFAULT 'ID',
    lat               DOUBLE PRECISION NOT NULL,
    lon               DOUBLE PRECISION NOT NULL,
    is_blacklisted    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Fraud Case Actions (Analyst / AI Copilot Decisions recorded back in OLTP)
CREATE TABLE IF NOT EXISTS fraud_case_actions (
    action_id         VARCHAR(36) PRIMARY KEY,
    alert_id          VARCHAR(64) NOT NULL,
    tx_id             VARCHAR(64) NOT NULL,
    account_id        VARCHAR(36) NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
    card_id           VARCHAR(36),
    decision          VARCHAR(32) NOT NULL CHECK (decision IN ('BLOCK_CARD', 'FREEZE_ACCOUNT', 'ESCALATE', 'FALSE_POSITIVE', 'UNDER_REVIEW')),
    analyst_notes     TEXT,
    actor             VARCHAR(64) NOT NULL DEFAULT 'fraud_analyst',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast UI & API queries
CREATE INDEX IF NOT EXISTS idx_accounts_customer ON accounts(customer_id);
CREATE INDEX IF NOT EXISTS idx_cards_account ON cards(account_id);
CREATE INDEX IF NOT EXISTS idx_merchants_city ON merchants(city);
CREATE INDEX IF NOT EXISTS idx_merchants_blacklisted ON merchants(is_blacklisted);
CREATE INDEX IF NOT EXISTS idx_fraud_actions_account ON fraud_case_actions(account_id);

-- Auto-update triggers
DROP TRIGGER IF EXISTS trg_customers_updated_at ON customers;
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_accounts_updated_at ON accounts;
CREATE TRIGGER trg_accounts_updated_at BEFORE UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_cards_updated_at ON cards;
CREATE TRIGGER trg_cards_updated_at BEFORE UPDATE ON cards FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_merchants_updated_at ON merchants;
CREATE TRIGGER trg_merchants_updated_at BEFORE UPDATE ON merchants FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_fraud_actions_updated_at ON fraud_case_actions;
CREATE TRIGGER trg_fraud_actions_updated_at BEFORE UPDATE ON fraud_case_actions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enable FULL replica identity so Debezium emits complete before/after state on UPDATE/DELETE
ALTER TABLE customers REPLICA IDENTITY FULL;
ALTER TABLE accounts REPLICA IDENTITY FULL;
ALTER TABLE cards REPLICA IDENTITY FULL;
ALTER TABLE merchants REPLICA IDENTITY FULL;
ALTER TABLE fraud_case_actions REPLICA IDENTITY FULL;

-- Explicit logical replication publication for Debezium Server
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'dbz_corebanking_pub') THEN
        CREATE PUBLICATION dbz_corebanking_pub FOR TABLE
            customers,
            accounts,
            cards,
            merchants,
            fraud_case_actions;
    END IF;
END
$$;
