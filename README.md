# Aegis Banking Data Streamhouse

**Real-Time Payment Fraud Detection, Live Risk Context Engine & Audit-Ready Lakehouse** implementing the **Streamhouse Architecture** (*Shift-Left Processing + Single Compute + Dual Serving*) using 100% open-source technologies tuned to run comfortably on a **16 GB RAM** developer laptop.

---

## System Architecture

```mermaid
flowchart LR
    subgraph WEB["Next.js Risk Desk (Port 3000)"]
        UI_POP["Populate OLTP &\nLive Stream Generator"]
        UI_TBL["Clickable OLTP Tables\n(Attack & CDC Triggers)"]
        UI_FLOW["Live Pipeline Flow &\nSSE Trace Monitor"]
        UI_AI["AI Fraud Copilot\n(LangGraph + Groq)"]
    end

    subgraph API_LAYER["FastAPI Orchestration & AI Backend (Port 8000)"]
        FAST["REST API + SSE Telemetry Bus"]
        LG["LangGraph 4-Node Agent\n(Groq LLM / Fallback Analyst)"]
    end

    subgraph SRC["1. Operational OLTP Source"]
        PG["PostgreSQL 16\n(WAL Logical Replication)"]
    end

    subgraph STRM["2. Connect & Stream (Shift-Left)"]
        DEB["Debezium Server\n(Quarkus CDC)"]
        RP["Redpanda\n(Kafka + Schema Registry BACKWARD)"]
    end

    subgraph PROC["3. Unified Single Compute"]
        FLK["Apache Flink 1.19 SQL\n(Validation/DLQ + CDC Temporal Join\n+ 4 Stateful Fraud Rules)"]
    end

    subgraph SERV["4. Dual Serving (Hot & Cold)"]
        direction TB
        CH["HOT PATH (<1s Latency)\nClickHouse\n(Kafka Engine + ReplacingMergeTree)"]
        ICE["COLD PATH (20s, Zero Batch ETL)\nApache Iceberg v2 + MinIO S3\n+ PostgreSQL REST Catalog + DuckDB"]
    end

    UI_POP --> FAST
    UI_TBL --> FAST
    FAST -->|"Seed / Freeze / Limit / Ban"| PG
    FAST -->|"Transactions / Attacks"| RP

    PG -->|"WAL CDC"| DEB
    DEB -->|"cdc.corebanking.*"| RP
    RP --> FLK
    FLK -->|"curated.* & dlq.*"| RP

    RP -->|"Native Sub-Second Pull"| CH
    FLK -->|"Flink Iceberg Sink (Tableflow)"| ICE

    RP -.->|"Live Event Tap"| FAST
    CH --> FAST
    ICE --> FAST
    FAST -->|"SSE Live Trace"| UI_FLOW
    CH --> LG
    ICE --> LG
    LG --> UI_AI
```

---

## 5 Banking & Finance Use Cases Implemented

| # | Use Case | Engine Logic (Apache Flink 1.19 SQL) | Real-Time Operational Impact |
| :--- | :--- | :--- | :--- |
| **1** | **Velocity Attack / Card Testing** | 2-minute sliding window per `card_id`: flags $\ge 5$ transactions or $\ge 3$ micro-probe charges (< Rp 50,000). | Detects automated carding bursts before account balances are drained. |
| **2** | **Impossible Travel (Geo-Velocity)** | Stateful previous-event comparison (`FIRST_VALUE` over `ROWS BETWEEN 1 PRECEDING`) + Haversine formula: flags physical `POS`/`ATM`/`QRIS` transactions > 500 km apart within 30 minutes. | Catches cloned card usage across domestic & international hubs (e.g., Jakarta → London ~11,719 km in 2s). |
| **3** | **Spending Spike & Dynamic Limit Breach** | Event-time Temporal Join with live Debezium CDC `accounts` & `customers`: flags spend > `daily_limit` or > $3\times$ 30-day average ($\ge$ Rp 2,000,000). | Limit reductions in Core Banking take effect immediately via CDC without waiting for batch jobs. |
| **4** | **Compromised Entity Enforcement (Live CDC)** | Event-time Temporal Join with live Debezium CDC `cards`, `accounts`, & `merchants`: flags `FROZEN`/`STOLEN` cards, `SUSPENDED` accounts, and `is_blacklisted = true` merchants. | Demonstrates real-time operational state synchronization between OLTP and stream compute. |
| **5** | **Shift-Left Data Contracts & DLQ** | Redpanda Schema Registry (`BACKWARD` compatibility) + Flink gatekeeper routes negative amounts, invalid ISO 4217 currencies, missing `card_id`, or out-of-range coordinates to `dlq.payment.transactions`. | Corrupt records never pollute fraud alerts or Cold Lakehouse Parquet tables. |

### Industry-Standard Banking Reference Data (Bundled / Auto-Fetched)
- **ISO 18245 Merchant Category Codes (MCC):** 981 official MCC codes in `data/reference/mcc_codes_iso18245.json` (including high-risk MCC tagging for wire transfers `4829`, quasi-cash/crypto `6051`, gambling `7995`, pawnshops `5933`).
- **ISO 4217 Currencies & FX Normalization:** `IDR`, `SGD`, `USD`, `MYR`, `JPY`, `GBP`.
- **ISO/IEC 7812 BIN/IIN Card Prefixes:** Visa, Mastercard, GPN, and JCB masked card numbers.
- **Real Geo-Coordinates:** Indonesian domestic cities + international hubs (Singapore, Kuala Lumpur, Tokyo, London, New York).

---

## Dual Serving: Hot Path vs. Cold Path

| Dimension | Hot Serving (Operational Layer) | Cold Serving (Analytical Lakehouse) |
| :--- | :--- | :--- |
| **Stack** | **ClickHouse 24.8** (`Kafka` Engine + `ReplacingMergeTree` + `MergeTree`) | **Apache Iceberg v2** (Parquet + ZSTD) on **MinIO S3** + **REST Catalog** + **DuckDB 2.0** + **PyIceberg** |
| **Confluent Equivalent** | *Lightning Tables / Real-Time Context Engine* | *Tableflow* (Kafka → Iceberg without batch ETL) |
| **Observed Latency** | **314 – 815 ms** end-to-end (sub-second) | **20s** checkpoint commits (zero batch pipelines) |
| **Retention** | Short TTL (7–30 days automatic ClickHouse TTL) | Long-term immutable history + Snapshot Time Travel |
| **Maintenance** | Automatic `MergeTree` background merges | On-demand **PyIceberg Compaction** (coalesces small files, e.g., `5 -> 1` Parquet file) + **Zero-Downtime Schema Evolution** |

---

## Architectural Decision Records (ADR)

### ADR-01: Why Streamhouse Instead of Lambda Architecture?
Lambda splits raw ingestion at the source into two separate compute stacks (Speed Layer + Batch Layer), causing duplicated business logic and metric drift. **Aegis Streamhouse** uses **one single compute pipeline** (`flink/sql/streamhouse_pipeline.sql`) and **dual materialization** at the serving boundary: ClickHouse for sub-second operational state and Apache Iceberg for immutable historical analytics.

### ADR-02: Shift-Left Streamhouse vs. Lakehouse-First Medallion (Databricks Auto Loader / Auto CDC)
Databricks Lakeflow / Auto CDC centers data gravity inside the Lakehouse (*Shift Right*: Bronze → Silver → Gold), which excels for unified BI and ML. Aegis implements **Shift-Left Streamhouse** because operational banking systems and real-time AI Agents need clean, CDC-enriched, sub-second state **before** data lands in object storage—while still exposing the exact same curated data as open Iceberg tables readable by Databricks, Snowflake, Trino, or DuckDB.

### ADR-03: 16 GB RAM Engineering Budget
- **Redpanda** replaces Apache Kafka + ZooKeeper + standalone Schema Registry + Kafka UI (~185 MB total vs. >2 GB JVM).
- **Debezium Server (Quarkus)** replaces full Kafka Connect distributed workers (~240 MB vs. ~1 GB) with declarative `application.properties`.
- **PostgreSQL MVCC Catalog Backend** for `tabulario/iceberg-rest` eliminates SQLite `SQLITE_BUSY` locking during concurrent 3-table Flink Iceberg commits at zero extra RAM cost.
- **Measured Total Idle Footprint (all 9 Docker containers):** ~1.1–1.4 GB RAM (well within Docker Desktop's ~7.4 GB allocation on a 16 GB laptop).

### ADR-04: Migrating MinIO (Local) to AWS S3 (Production)
All object storage settings are externalized in `.env`. Switching from local MinIO to AWS S3 requires **zero code changes** in Flink SQL, DuckDB, or PyIceberg:
```env
# Clear S3_ENDPOINT / S3_EXTERNAL_ENDPOINT to use native AWS S3 endpoints
S3_ENDPOINT=
S3_EXTERNAL_ENDPOINT=
S3_PATH_STYLE_ACCESS=false
S3_REGION=ap-southeast-3
ICEBERG_WAREHOUSE=s3://your-production-lakehouse-bucket/warehouse
```

### ADR-05: Multi-Source OLTP & Zero-Downtime Schema Evolution
- **Adding a 2nd OLTP Database:** Duplicate `debezium/corebanking/` (e.g., `debezium/ewallet/`), point it to a 2nd PostgreSQL/MySQL source with prefix `cdc.ewallet`, add the service in `docker-compose.yml`, and add a `CREATE TEMPORARY TABLE` + `JOIN` in `flink/sql/streamhouse_pipeline.sql`.
- **Zero-Downtime Schema Evolution:** Supported end-to-end via Redpanda Schema Registry (`BACKWARD` mode), Iceberg native Field-ID metadata (`POST /api/v1/schema/evolve` or the Next.js Cold Lakehouse UI), and metadata-only ClickHouse `ALTER TABLE ... ADD COLUMN`—requiring zero Parquet rewrites.

---

## Quick Start (Windows PowerShell)

### Prerequisites
- **Docker Desktop** running (recommended allocation: 6–8 GB RAM, 10 GB free disk)
- **Python 3.11+** and **Node.js 20+**
- *(Optional)* Free **Groq API Key** from [console.groq.com/keys](https://console.groq.com/keys) in `.env` (`GROQ_API_KEY=...`). If left empty, the LangGraph Copilot automatically uses its built-in **Deterministic Fallback Analyst**.

### 1. Start Streamhouse Infrastructure (9 Containers)
```powershell
.\scripts\dev.ps1 up
.\scripts\dev.ps1 health
```

### 2. Populate Core Banking OLTP & Deploy Flink Jobs
```powershell
.\scripts\dev.ps1 seed
.\scripts\dev.ps1 deploy-flink
.\scripts\dev.ps1 deploy-iceberg
```

### 3. Start FastAPI Backend & Next.js Risk Desk
```powershell
# Terminal 1 — FastAPI Backend + SSE Telemetry + LangGraph Copilot (http://localhost:8000)
.\scripts\dev.ps1 backend

# Terminal 2 — Next.js Interactive Risk Desk (http://localhost:3000)
.\scripts\dev.ps1 frontend
```

### 4. Run Automated End-to-End Test Suite
```powershell
.\scripts\dev.ps1 test
```

---

## Local Service Consoles

| Service | URL | Notes |
| :--- | :--- | :--- |
| **Aegis Risk Desk (Next.js Web App)** | http://localhost:3000 | Interactive tables, attack triggers, SSE logs, Time Travel, Copilot |
| **FastAPI Interactive OpenAPI Docs** | http://localhost:8000/docs | All REST + SSE endpoints |
| **Redpanda Console** | http://localhost:8080 | Inspect CDC/curated topics, messages, & Schema Registry |
| **Apache Flink 1.19 Web UI** | http://localhost:8081 | Monitor Fraud Engine & Iceberg Tableflow jobs |
| **MinIO S3 Console** | http://localhost:9001 | `minioadmin` / `minioadmin123` → bucket `aegis-lakehouse` |
| **ClickHouse SQL Play** | http://localhost:8123/play | `aegis` / `aegis_hot_secret` → DB `streamhouse_hot` |
| **Iceberg REST Catalog** | http://localhost:8181/v1/config | Catalog metadata endpoint |
