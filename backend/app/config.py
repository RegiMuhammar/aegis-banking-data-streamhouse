"""Centralized environment configuration for Aegis Banking Data Streamhouse."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # PostgreSQL Core Banking OLTP (Source #1)
    postgres_host: str = "localhost"
    postgres_port: int = 5433
    postgres_db: str = "corebanking"
    postgres_user: str = "aegis"
    postgres_password: str = "aegis_secret"

    # Redpanda (Kafka + Schema Registry)
    kafka_bootstrap_servers: str = "localhost:19092"
    schema_registry_url: str = "http://localhost:18081"

    # ClickHouse Hot Serving
    clickhouse_host: str = "localhost"
    clickhouse_http_port: int = 8123
    clickhouse_db: str = "streamhouse_hot"
    clickhouse_user: str = "aegis"
    clickhouse_password: str = "aegis_hot_secret"

    # Object Storage (MinIO local / AWS S3 prod)
    s3_external_endpoint: str = "http://localhost:9002"
    s3_path_style_access: bool = True
    s3_region: str = "us-east-1"
    s3_bucket: str = "aegis-lakehouse"
    iceberg_warehouse: str = "s3://aegis-lakehouse/warehouse"
    aws_access_key_id: str = "minioadmin"
    aws_secret_access_key: str = "minioadmin123"

    # Iceberg REST Catalog
    iceberg_rest_external_uri: str = "http://localhost:8181"

    # API & AI Copilot
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"

    @property
    def postgres_dsn(self) -> str:
        return (
            f"postgresql://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )

    @property
    def reference_dir(self) -> Path:
        return PROJECT_ROOT / "data" / "reference"

    @property
    def external_data_dir(self) -> Path:
        return PROJECT_ROOT / "data" / "external"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
