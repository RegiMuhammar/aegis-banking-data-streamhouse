# Modular Flink SQL Pipeline (Phase 2 & Phase 3)

Planned modular SQL layout (designed for easy multi-source OLTP extension and schema evolution):
- `01_sources_and_cdc.sql` — Redpanda Kafka sources (`raw.payment.transactions` + Debezium CDC tables)
- `02_validation_dlq.sql` — Shift-left data contract validation & DLQ routing
- `03_enrichment_and_fraud.sql` — CDC temporal/state joins + 4 stateful fraud rules & risk scoring
- `04_iceberg_cold_sink.sql` — Streaming sink to Apache Iceberg (MinIO / AWS S3 via REST Catalog)
