# Research: Kanban Agent Daemon

**Phase**: 0 — Outline & Research  
**Date**: 2026-04-19  
**Feature**: [Kanban Agent Daemon](spec.md)

---

## 1. Runtime & Language Choice

**Decision**: TypeScript + Node.js 20 LTS for the daemon; React 18 + TypeScript for the frontend.

**Rationale**: Node.js is purpose-built for I/O-intensive, event-driven workloads. Spawning child processes (Claude Code CLI), maintaining WebSocket connections, and managing a job queue all map directly onto Node's async model. Using the same language across daemon and frontend reduces cognitive overhead and allows type definitions to be shared.

**Alternatives considered**:
- Python + FastAPI: Strong process-management libs, but less ergonomic for WebSocket push and shared types with a React frontend.
- Go: Excellent concurrency, but adds compile step and the ecosystem for Kanban UI integration is thinner.

---

## 2. Persistence Layer

**Decision**: SQLite via `better-sqlite3` (synchronous API, zero separate server).

**Rationale**: v1 is a single-server deployment with ≤100 cards. SQLite is transactional, ACID-compliant, and file-based — no separate database process to manage. `better-sqlite3` uses synchronous Node bindings which simplify transaction logic in a single-process daemon without callback complexity.

**Alternatives considered**:
- PostgreSQL: Overkill for single-server v1; requires a separate process and connection pooling.
- JSON file storage: Not transactional; concurrent writes from WebSocket and job queue could corrupt state.
- LevelDB / Redis: Key-value only; relational queries (e.g., count active cards per column) are more awkward.

---

## 3. Real-Time Updates (WebSocket vs. SSE)

**Decision**: WebSocket via Fastify's `@fastify/websocket` plugin.

**Rationale**: The board needs bidirectional communication: the client sends card moves; the server pushes agent status updates. WebSocket supports both in a single connection. Server-Sent Events would require a separate POST channel for client → server actions.

**Alternatives considered**:
- Polling: Simple but introduces latency and unnecessary load for a long-running agent scenario.
- SSE: Sufficient for server → client push, but requires a separate REST endpoint for client actions — increases API surface.

---

## 4. Job Queue Design

**Decision**: In-process FIFO queue per stage (Plan, Execute, Deploy) with a simple state machine. No external broker.

**Rationale**: WIP limit of 1 per column means at most 1 job is active per stage at any time. A simple in-memory queue with SQLite-backed persistence (jobs are written to DB before enqueuing) is sufficient. On daemon restart, the queue is rebuilt from the DB.

**State machine for each job**:
```
pending → running → done
                  ↘ failed
                  ↘ rate-limited → pending (after timer)
```

**Alternatives considered**:
- BullMQ (Redis-backed): Adds Redis dependency; unnecessary for WIP=1 per stage.
- Worker threads: Useful for CPU-bound work; agent execution is I/O-bound (child process + waiting).

---

## 5. Claude Code CLI Integration

**Decision**: Spawn `claude` CLI as a child process per job using Node.js `child_process.spawn`. Capture stdout/stderr streams in real-time.

**Agent prompts per stage**:
| Stage   | System instruction |
|---------|--------------------|
| Plan    | `"You are a senior product manager. Plan this feature: <card description>"` |
| Execute | `"You are a senior software engineer. Implement this feature according to the plan: <card description + plan output>"` |
| Deploy  | `"You are a DevOps engineer. Deploy this feature: <card description + implementation summary>"` |

**Rationale**: The Claude Code CLI (`claude`) is already available on the server. Spawning it as a child process gives full stdout/stderr capture without requiring an SDK.

**Alternatives considered**:
- Anthropic SDK (direct API): Would bypass Claude Code's built-in tool use, project context, and MCP integrations.
- Shell script wrapper: Less control over process lifecycle and signal handling.

---

## 6. Rate Limit Detection and Retry Strategy

**Decision**: Parse Claude Code CLI stderr/stdout for rate limit error patterns. Track two windows: per-session 5-hour limit and weekly limit. Store `retry_after` timestamp in SQLite. Use `setTimeout`-based scheduler to re-enqueue the job when the window opens.

**Rate limit signals from Claude Code CLI** (based on known behavior):
- Exit code 1 with message containing `"rate limit"`, `"usage limit"`, or `"quota exceeded"`
- Output may include a suggested wait time (parsed with regex)

**Retry windows**:
| Type    | Window  | Handling |
|---------|---------|----------|
| Session | 5 hours | `retry_after = now + 5h`; schedule retry via `setTimeout` |
| Weekly  | 7 days  | `retry_after = start_of_next_week`; schedule retry |

**Daemon restart durability**: On startup, query DB for any jobs with status `rate-limited` and `retry_after` in the future. Re-schedule their timers. Jobs where `retry_after <= now` are immediately re-enqueued.

**Alternatives considered**:
- Exponential backoff: Simpler, but doesn't respect the actual limit window, leading to wasted retries.
- Manual user retry button only: Violates FR-010 and SC-003 (must be automatic).

---

## 7. WIP Limit Enforcement

**Decision**: Server-side enforcement at the card-move REST endpoint. The endpoint checks active card count in the target column before committing the move.

**Rationale**: Client-side enforcement can be bypassed (e.g., direct API calls, concurrent users). The canonical check must be in the backend with a database transaction to prevent race conditions.

**Concurrent-move race condition**: Use a SQLite `BEGIN IMMEDIATE` transaction that counts active cards in the column and inserts the move atomically.

---

## 8. Frontend Drag-and-Drop Library

**Decision**: `@hello-pangea/dnd` (maintained fork of `react-beautiful-dnd`).

**Rationale**: Well-tested, accessible, and designed specifically for list/column drag-and-drop in React. Optimistic UI updates on drag with server-side confirmation via WebSocket.

**Alternatives considered**:
- `dnd-kit`: More flexible but requires more configuration for a simple column-based board.
- Native HTML5 drag-and-drop: Poor touch support and complex event handling.

---

## 9. Frontend Build Tooling

**Decision**: Vite 5 for development server and production build.

**Rationale**: Fast HMR, native ESM support, minimal configuration for a TypeScript + React project.

---

## 10. Serving the Frontend

**Decision**: In v1, Fastify serves the built frontend as static files from `frontend/dist/`. A single server binary handles both API and UI.

**Rationale**: Simplifies deployment — one process, one port. In v2, a CDN/separate static host is a straightforward migration.

---

## Summary of Key Decisions

| Area | Choice | Key Reason |
|------|--------|------------|
| Runtime | Node.js 20 + TypeScript | I/O-bound, child process management, shared types |
| Database | SQLite (better-sqlite3) | Zero-config, ACID, single-server v1 |
| Real-time | WebSocket (Fastify) | Bidirectional; agent push + client actions |
| Job queue | In-process + SQLite | WIP=1 per stage; no broker needed |
| Agent exec | child_process.spawn | Full stdout/stderr capture of Claude Code CLI |
| Rate limits | Parse output + timer retry | Automatic, durable across restarts |
| WIP enforcement | Server-side transaction | Race-condition safe |
| Drag-and-drop | @hello-pangea/dnd | Purpose-built for this use case |
| Frontend build | Vite 5 | Fast, minimal config |
| Deployment | Fastify static serve | Single binary, single port |
