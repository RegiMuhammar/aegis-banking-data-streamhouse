-- Dedicated PostgreSQL database for Apache Iceberg REST Catalog (MVCC concurrent commits)
SELECT 'CREATE DATABASE iceberg_catalog OWNER aegis'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'iceberg_catalog')\gexec
