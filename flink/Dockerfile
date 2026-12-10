FROM flink:1.19.2-java17

ENV FLINK_KAFKA_VERSION=3.3.0-1.19
ENV FLINK_VERSION=1.19.2
ENV ICEBERG_VERSION=1.6.1
ENV HADOOP_UBER_VERSION=2.8.3-10.0

# Enable bundled S3 Hadoop filesystem plugin (works with both MinIO and AWS S3)
RUN mkdir -p /opt/flink/plugins/s3-fs-hadoop && \
    cp /opt/flink/opt/flink-s3-fs-hadoop-${FLINK_VERSION}.jar /opt/flink/plugins/s3-fs-hadoop/

# Download verified Flink SQL connectors (Kafka, Avro/Schema Registry, Iceberg 1.6.1, AWS S3, Hadoop)
RUN set -eux; \
    curl -fsSL -o /opt/flink/lib/flink-sql-connector-kafka-${FLINK_KAFKA_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/flink/flink-sql-connector-kafka/${FLINK_KAFKA_VERSION}/flink-sql-connector-kafka-${FLINK_KAFKA_VERSION}.jar"; \
    curl -fsSL -o /opt/flink/lib/flink-sql-avro-${FLINK_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/flink/flink-sql-avro/${FLINK_VERSION}/flink-sql-avro-${FLINK_VERSION}.jar"; \
    curl -fsSL -o /opt/flink/lib/flink-sql-avro-confluent-registry-${FLINK_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/flink/flink-sql-avro-confluent-registry/${FLINK_VERSION}/flink-sql-avro-confluent-registry-${FLINK_VERSION}.jar"; \
    curl -fsSL -o /opt/flink/lib/iceberg-flink-runtime-1.19-${ICEBERG_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/iceberg/iceberg-flink-runtime-1.19/${ICEBERG_VERSION}/iceberg-flink-runtime-1.19-${ICEBERG_VERSION}.jar"; \
    curl -fsSL -o /opt/flink/lib/iceberg-aws-bundle-${ICEBERG_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/iceberg/iceberg-aws-bundle/${ICEBERG_VERSION}/iceberg-aws-bundle-${ICEBERG_VERSION}.jar"; \
    curl -fsSL -o /opt/flink/lib/flink-shaded-hadoop-2-uber-${HADOOP_UBER_VERSION}.jar \
      "https://repo1.maven.org/maven2/org/apache/flink/flink-shaded-hadoop-2-uber/${HADOOP_UBER_VERSION}/flink-shaded-hadoop-2-uber-${HADOOP_UBER_VERSION}.jar"; \
    chmod 644 /opt/flink/lib/*.jar
