# Data Model: Kanban Agent Daemon

**Phase**: 1 — Design  
**Date**: 2026-04-19  
**Feature**: [Kanban Agent Daemon](spec.md)

---

## Entities

### Card

Represents a feature idea or work item on the board.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | TEXT (UUID) | PRIMARY KEY | Unique identifier |
| `title` | TEXT | NOT NULL | Short display name for the card |
| `description` | TEXT | NOT NULL, default `''` | Full feature description provided by user |
| `column_id` | TEXT | NOT NULL, FK → Column.id | Current column the card is in |
| `position` | INTEGER | NOT NULL | Ordering within the column (0-based) |
| `status` | TEXT | NOT NULL | One of: `idle`, `running`, `done`, `failed`, `rate-limited` |
| `created_at` | TEXT (ISO 8601) | NOT NULL | Timestamp of card creation |
| `updated_at` | TEXT (ISO 8601) | NOT NULL | Timestamp of last update |

**Validation rules**:
- `title` must be non-empty and ≤ 280 characters.
- `description` can be empty only when `column_id = 'ideas'`.
- `status` must be `idle` when `column_id = 'ideas'`.

**State transitions**:
```
idle → running    (card moved to active column, agent starts)
running → done    (agent completed successfully)
running → failed  (agent exited with error)
running → rate-limited  (agent hit usage limit)
rate-limited → running  (retry window opened)
failed → idle     (user resets card / moves back to ideas)
done → idle       (user moves card backward)
```

---

### Column

Represents a Kanban column (static, seeded at startup).

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | TEXT | PRIMARY KEY | One of: `ideas`, `plan`, `execute`, `deploy` |
| `name` | TEXT | NOT NULL | Display name (e.g., "Ideas", "Plan") |
| `wip_limit` | INTEGER | NOT NULL | 0 = unlimited; 1 for Plan/Execute/Deploy |
| `position` | INTEGER | NOT NULL | Column order on board (0-based) |
| `agent_stage` | TEXT | NULLABLE | One of: `plan`, `execute`, `deploy`, or NULL for ideas |

**Seed data**:
| id | name | wip_limit | position | agent_stage |
|----|------|-----------|----------|-------------|
| `ideas` | Ideas | 0 | 0 | NULL |
| `plan` | Plan | 1 | 1 | `plan` |
| `execute` | Execute | 1 | 2 | `execute` |
| `deploy` | Deploy | 1 | 3 | `deploy` |

---

### AgentJob

A record of a single agent invocation tied to a card and stage.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | TEXT (UUID) | PRIMARY KEY | Unique job identifier |
| `card_id` | TEXT | NOT NULL, FK → Card.id | The card this job belongs to |
| `stage` | TEXT | NOT NULL | One of: `plan`, `execute`, `deploy` |
| `status` | TEXT | NOT NULL | One of: `pending`, `running`, `done`, `failed`, `rate-limited` |
| `prompt` | TEXT | NOT NULL | Full prompt sent to the agent |
| `output` | TEXT | NULLABLE | Full captured stdout from the agent |
| `error` | TEXT | NULLABLE | Error message or stderr (if failed/rate-limited) |
| `retry_after` | TEXT (ISO 8601) | NULLABLE | Earliest time to retry (set when rate-limited) |
| `started_at` | TEXT (ISO 8601) | NULLABLE | When the agent process was spawned |
| `finished_at` | TEXT (ISO 8601) | NULLABLE | When the agent process exited |
| `created_at` | TEXT (ISO 8601) | NOT NULL | When the job record was created |

**Indexes**:
- `(card_id, stage)` — look up all jobs for a card by stage
- `(status, retry_after)` — find pending rate-limited jobs to reschedule on startup

---

### RateLimitWindow (in-memory + persisted)

Tracks the global rate-limit state for the Claude Code CLI. A single row in SQLite acts as a global lock.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | INTEGER | PRIMARY KEY (always 1) | Singleton row |
| `session_limit_until` | TEXT (ISO 8601) | NULLABLE | End of 5-hour session limit block |
| `weekly_limit_until` | TEXT (ISO 8601) | NULLABLE | End of weekly limit block |
| `updated_at` | TEXT (ISO 8601) | NOT NULL | Last update time |

---

## Relationships

```
Column (1) ──< (many) Card
Card   (1) ──< (many) AgentJob
```

---

## Schema (SQLite DDL)

```sql
CREATE TABLE columns (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  wip_limit    INTEGER NOT NULL DEFAULT 0,
  position     INTEGER NOT NULL,
  agent_stage  TEXT
);

CREATE TABLE cards (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  column_id    TEXT NOT NULL REFERENCES columns(id),
  position     INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'idle',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE agent_jobs (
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

CREATE INDEX idx_agent_jobs_card_stage ON agent_jobs(card_id, stage);
CREATE INDEX idx_agent_jobs_status_retry ON agent_jobs(status, retry_after);

CREATE TABLE rate_limit_state (
  id                    INTEGER PRIMARY KEY DEFAULT 1,
  session_limit_until   TEXT,
  weekly_limit_until    TEXT,
  updated_at            TEXT NOT NULL
);

-- Seed columns
INSERT INTO columns VALUES ('ideas',   'Ideas',   0, 0, NULL);
INSERT INTO columns VALUES ('plan',    'Plan',    1, 1, 'plan');
INSERT INTO columns VALUES ('execute', 'Execute', 1, 2, 'execute');
INSERT INTO columns VALUES ('deploy',  'Deploy',  1, 3, 'deploy');

-- Seed rate limit state
INSERT INTO rate_limit_state VALUES (1, NULL, NULL, CURRENT_TIMESTAMP);
```

---

## Derived / Computed Values (not stored)

- **Active card count per column**: `SELECT COUNT(*) FROM cards WHERE column_id = ? AND status != 'done'` — used for WIP limit enforcement.
- **Latest job per card per stage**: `SELECT * FROM agent_jobs WHERE card_id = ? AND stage = ? ORDER BY created_at DESC LIMIT 1` — used to display current agent output on a card.
