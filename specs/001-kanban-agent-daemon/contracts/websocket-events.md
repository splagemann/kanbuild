# WebSocket Events Contract: Kanban Agent Daemon

**Connection URL**: `ws://localhost:3000/ws`

The server broadcasts events to all connected clients whenever board state changes. Clients send events to trigger actions (card moves are also sent via REST, but WS is the primary real-time channel for status updates).

All messages are JSON-encoded strings.

---

## Message Envelope

Every message (server → client and client → server) uses this envelope:

```json
{
  "type": "EVENT_TYPE",
  "payload": { ... }
}
```

---

## Server → Client Events

### `board:card_created`

A new card was created.

```json
{
  "type": "board:card_created",
  "payload": {
    "card": {
      "id": "uuid",
      "title": "Dark mode support",
      "description": "...",
      "column_id": "ideas",
      "position": 0,
      "status": "idle",
      "created_at": "2026-04-19T10:00:00Z",
      "updated_at": "2026-04-19T10:00:00Z",
      "latest_job": null
    }
  }
}
```

---

### `board:card_moved`

A card was successfully moved to a new column.

```json
{
  "type": "board:card_moved",
  "payload": {
    "card_id": "uuid",
    "from_column": "ideas",
    "to_column": "plan",
    "position": 0
  }
}
```

---

### `board:card_updated`

A card's title, description, or status changed.

```json
{
  "type": "board:card_updated",
  "payload": {
    "card": { "...full card object..." }
  }
}
```

---

### `board:card_deleted`

A card was deleted.

```json
{
  "type": "board:card_deleted",
  "payload": {
    "card_id": "uuid"
  }
}
```

---

### `agent:job_started`

An agent job began running.

```json
{
  "type": "agent:job_started",
  "payload": {
    "job": {
      "id": "job-uuid",
      "card_id": "card-uuid",
      "stage": "plan",
      "status": "running",
      "started_at": "2026-04-19T10:05:00Z"
    }
  }
}
```

---

### `agent:job_output`

A chunk of output was received from the running agent. May fire multiple times for a single job.

```json
{
  "type": "agent:job_output",
  "payload": {
    "job_id": "job-uuid",
    "card_id": "card-uuid",
    "chunk": "## Feature Plan\n\n### Overview\n..."
  }
}
```

---

### `agent:job_completed`

An agent job finished successfully.

```json
{
  "type": "agent:job_completed",
  "payload": {
    "job": {
      "id": "job-uuid",
      "card_id": "card-uuid",
      "stage": "plan",
      "status": "done",
      "output": "## Feature Plan\n\n...",
      "finished_at": "2026-04-19T10:12:33Z"
    }
  }
}
```

---

### `agent:job_failed`

An agent job failed with an error.

```json
{
  "type": "agent:job_failed",
  "payload": {
    "job": {
      "id": "job-uuid",
      "card_id": "card-uuid",
      "stage": "plan",
      "status": "failed",
      "error": "Agent exited with code 1: ...",
      "finished_at": "2026-04-19T10:13:00Z"
    }
  }
}
```

---

### `agent:rate_limited`

The agent hit a usage limit. The card will be retried automatically.

```json
{
  "type": "agent:rate_limited",
  "payload": {
    "job_id": "job-uuid",
    "card_id": "card-uuid",
    "stage": "plan",
    "retry_after": "2026-04-19T15:05:00Z",
    "human_readable": "Paused — will resume in 5 hours"
  }
}
```

---

### `agent:job_retrying`

A previously rate-limited job is retrying.

```json
{
  "type": "agent:job_retrying",
  "payload": {
    "job_id": "job-uuid",
    "card_id": "card-uuid",
    "stage": "plan"
  }
}
```

---

## Client → Server Events

Clients may optionally send events over WebSocket. The primary action channel is the REST API; these are supplemental.

### `client:ping`

Keepalive ping.

```json
{ "type": "client:ping" }
```

Server responds with:

```json
{ "type": "server:pong" }
```

---

## Connection Lifecycle

1. Client connects to `ws://localhost:3000/ws`.
2. Server immediately sends a `board:snapshot` event with the full current board state (so clients that reconnect don't need to issue a separate REST call).

### `board:snapshot` (sent on connect)

```json
{
  "type": "board:snapshot",
  "payload": {
    "columns": [ "...same shape as GET /board response..." ]
  }
}
```

3. Client applies subsequent delta events (`card_created`, `card_moved`, `card_updated`, etc.) on top of the snapshot.
4. On disconnect/reconnect, the client receives a fresh `board:snapshot`.
