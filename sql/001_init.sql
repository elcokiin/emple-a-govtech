-- Pseudonymized practice events for aggregate indicators (no PII, no free text).
-- Matches docs/producto/datos-e-indicadores.md rules.

CREATE TABLE IF NOT EXISTS practice_events (
  event_id UUID,
  occurred_at DateTime64(3, 'UTC'),
  pseudonym_id String,
  entity_code LowCardinality(String),
  point_code LowCardinality(String),
  channel LowCardinality(String),
  case_id LowCardinality(String),
  competency_code LowCardinality(String),
  score Float32,
  duration_seconds UInt32,
  completed UInt8
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(occurred_at)
ORDER BY (occurred_at, entity_code, case_id, event_id);
