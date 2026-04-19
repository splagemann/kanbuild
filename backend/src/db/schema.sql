-- Kanbuild database schema

CREATE TABLE IF NOT EXISTS columns (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  wip_limit    INTEGER NOT NULL DEFAULT 0,
  position     INTEGER NOT NULL,
  agent_stage  TEXT
);

CREATE TABLE IF NOT EXISTS cards (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  column_id    TEXT NOT NULL REFERENCES columns(id),
  position     INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'idle',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_jobs (
  id           TEXT PRIMARY KEY,
  card_id      TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  stage        TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',
  prompt       TEXT NOT NULL,
  output       TEXT,
  error        TEXT,
  retry_after  TEXT,
  started_at   TEXT,
  finished_at  TEXT,
  created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_card_stage ON agent_jobs(card_id, stage);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_status_retry ON agent_jobs(status, retry_after);

CREATE TABLE IF NOT EXISTS rate_limit_state (
  id                    INTEGER PRIMARY KEY DEFAULT 1,
  session_limit_until   TEXT,
  weekly_limit_until    TEXT,
  updated_at            TEXT NOT NULL
);
