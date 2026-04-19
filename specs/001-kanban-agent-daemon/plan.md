# Implementation Plan: Kanban Agent Daemon

**Branch**: `001-kanban-agent-daemon` | **Date**: 2026-04-19 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `specs/001-kanban-agent-daemon/spec.md`

## Summary

Build a two-component application: a persistent Node.js daemon that manages a job queue and spawns Claude Code CLI agents per workflow stage, and a React web frontend providing a drag-and-drop Kanban board. The daemon enforces WIP limits server-side, persists all state in SQLite, broadcasts real-time updates over WebSocket, and handles Claude rate limits by parking jobs and auto-retrying when the window reopens.

## Technical Context

**Language/Version**: TypeScript 5.x (Node.js 20 LTS for daemon; React 18 for frontend)  
**Primary Dependencies**: Fastify (HTTP + WebSocket), better-sqlite3, @hello-pangea/dnd (drag-and-drop), Vite (frontend build)  
**Storage**: SQLite via better-sqlite3 — file-based, zero-config, sufficient for single-server v1  
**Testing**: Vitest (unit + integration), Playwright (E2E board interactions)  
**Target Platform**: Linux server (single host); modern desktop browser (Chrome/Firefox/Safari)  
**Project Type**: Web application (daemon backend + SPA frontend)  
**Performance Goals**: Board loads in under 1 s; card status updates appear within 500 ms of agent event  
**Constraints**: Single server deployment; SQLite file must survive daemon restarts; no external message broker required  
**Scale/Scope**: Single board, single project repository, ≤ 100 cards in v1

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| **I. Non-Technical Accessibility** | Board UI exposes only drag-and-drop actions and card text fields. No CLI or code required after setup. Error messages use plain language. Agent progress shown as human-readable status ("Planning your feature…"). | ✅ PASS |
| **II. AI-Agent Execution** | Every active column (Plan, Execute, Deploy) triggers an AI agent automatically on card entry. No manual coding or shell commands required from the user. All agent actions logged and surfaced on the card. | ✅ PASS |
| **III. Spec-Driven Development** | This plan is derived from an approved spec. v1 does not yet implement the full Refine stage (user approval loop) — this is a known scope reduction. Cards move directly Ideas → Plan → Execute → Deploy. | ⚠ PARTIAL — Refine stage deferred to v2; document as assumption |
| **IV. Kanban Transparency** | Board reflects real-time state via WebSocket. Cards show explicit status (Idle, Planning, Done, Failed, Rate-Limited). Transitions are logged. WIP violations are blocked with visible feedback. | ✅ PASS |
| **V. Progressive Complexity Hiding** | Agent prompts, CLI arguments, and SQLite internals are hidden from users. A future "details" drawer can expose logs; not required for normal operation. | ✅ PASS |

**Gate result**: PASS with one justified partial. The Refine stage (user sign-off between Plan and Execute) is deferred to v2 — v1 focuses on the automated pipeline end-to-end.

## Project Structure

### Documentation (this feature)

```text
specs/001-kanban-agent-daemon/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── rest-api.md
│   └── websocket-events.md
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── db/
│   │   ├── schema.ts          # SQLite schema definitions
│   │   └── migrations/        # SQL migration files
│   ├── models/
│   │   ├── card.ts
│   │   ├── column.ts
│   │   └── agent-job.ts
│   ├── services/
│   │   ├── board.service.ts   # Card CRUD + WIP enforcement
│   │   ├── job-queue.ts       # In-process job queue + state machine
│   │   ├── agent-runner.ts    # Spawns Claude Code CLI child process
│   │   └── rate-limiter.ts    # Detects limits, schedules retries
│   ├── api/
│   │   ├── routes/
│   │   │   ├── cards.ts
│   │   │   └── board.ts
│   │   └── websocket.ts       # Real-time event broadcaster
│   └── index.ts               # Daemon entry point
├── tests/
│   ├── unit/
│   └── integration/
├── package.json
└── tsconfig.json

frontend/
├── src/
│   ├── components/
│   │   ├── Board.tsx
│   │   ├── Column.tsx
│   │   ├── Card.tsx
│   │   ├── CardDetail.tsx     # Expandable agent output view
│   │   └── AddCardForm.tsx
│   ├── hooks/
│   │   ├── useWebSocket.ts
│   │   └── useBoard.ts
│   ├── services/
│   │   └── api.ts             # REST + WS client
│   ├── types/
│   │   └── index.ts
│   └── main.tsx
├── tests/
│   ├── e2e/                   # Playwright tests
│   └── unit/
├── index.html
├── vite.config.ts
└── package.json
```

**Structure Decision**: Web application (Option 2) — separate `backend/` and `frontend/` directories at repo root. The daemon is a long-running Node.js process; the frontend is a static SPA served by the same Fastify server in v1.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Refine stage omitted | v1 scope reduction for faster delivery | Full spec-driven workflow requires user sign-off loop; deferred to v2 to ship a usable automated pipeline first |
