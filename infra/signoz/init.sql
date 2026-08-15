CREATE DATABASE IF NOT EXISTS signoz;

-- SigNoz traces table
CREATE TABLE IF NOT EXISTS signoz.traces_v3 (
    timestamp DateTime64(9) DEFAULT now64(9),
    trace_id String,
    span_id String,
    parent_span_id String DEFAULT '',
    service_name String,
    name String,
    kind String DEFAULT 'internal',
    duration_nano UInt64,
    status_code String DEFAULT 'UNSET',
    status_message String DEFAULT '',
    resource Map(String, String) DEFAULT map(),
    attributes Map(String, String) DEFAULT map(),
    events String DEFAULT '[]',
    links String DEFAULT '[]'
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (timestamp, service_name, name)
TTL timestamp + INTERVAL 30 DAY;

-- SigNoz spans table (for querying)
CREATE TABLE IF NOT EXISTS signoz.span_attributes (
    timestamp DateTime64(9),
    trace_id String,
    span_id String,
    attribute_key String,
    attribute_value String,
    attribute_type String
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (timestamp, attribute_key, attribute_value);

-- Materialized view for quick stats
CREATE MATERIALIZED VIEW IF NOT EXISTS signoz.trace_stats_mv
ENGINE = SummingMergeTree()
ORDER BY (timestamp, service_name, name)
AS SELECT
    toStartOfMinute(timestamp) as timestamp,
    service_name,
    name,
    count() as count,
    avg(duration_nano / 1000000) as avg_duration_ms,
    max(duration_nano / 1000000) as max_duration_ms,
    countIf(status_code = 'ERROR') as error_count
FROM signoz.traces_v3
GROUP BY timestamp, service_name, name;
