# Tasks: Kanban Agent Daemon

**Input**: Design documents from `specs/001-kanban-agent-daemon/`  
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)

## Path Conventions

Web application layout: `backend/src/` and `frontend/src/` at repository root.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize project scaffolding for both backend daemon and frontend SPA.

- [x] T001 Create directory structure: `backend/src/{db,models,services,api/routes,middleware}` and `frontend/src/{components,hooks,services,types}` per plan.md
- [x] T002 Initialize backend Node.js project: create `backend/package.json` with TypeScript 5, Fastify, better-sqlite3, @fastify/websocket, @fastify/static; create `backend/tsconfig.json`
- [x] T003 [P] Initialize frontend Vite + React project: create `frontend/package.json` with React 18, @hello-pangea/dnd, TypeScript; create `frontend/tsconfig.json` and `frontend/vite.config.ts`
- [x] T004 [P] Configure ESLint + Prettier for backend in `backend/.eslintrc.json` and `backend/.prettierrc`
- [x] T005 [P] Configure ESLint + Prettier for frontend in `frontend/.eslintrc.json` and `frontend/.prettierrc`
- [x] T006 Create `backend/.env.example` with PORT, DATABASE_PATH, AGENT_WORKING_DIR, CLAUDE_BIN fields (see quickstart.md)
- [x] T007 [P] Add root-level `package.json` with `dev` script running backend and frontend concurrently

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure shared by all user stories — DB, server, WebSocket broadcaster, and base models.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T008 Create SQLite DDL in `backend/src/db/schema.sql` using exact schema from data-model.md (tables: columns, cards, agent_jobs, rate_limit_state; indexes; seed inserts)
- [x] T009 Implement database initializer in `backend/src/db/index.ts` — open SQLite file, run schema.sql, seed columns and rate_limit_state singleton if not present
- [x] T010 [P] Create `Column` model + repository (findAll, findById) in `backend/src/models/column.ts`
- [x] T011 [P] Create `Card` model + repository (findById, findByColumn, create, update, delete, countActiveInColumn) in `backend/src/models/card.ts`
- [x] T012 [P] Create `AgentJob` model + repository (create, update, findByCardAndStage, findRateLimited) in `backend/src/models/agent-job.ts`
- [x] T013 [P] Create `RateLimitState` model + repository (get, update) in `backend/src/models/rate-limit-state.ts`
- [x] T014 Create Fastify server factory (register @fastify/websocket, @fastify/static, error handler plugin) in `backend/src/server.ts`
- [x] T015 Implement WebSocket broadcaster (track connected clients, `broadcast(event, payload)` helper) in `backend/src/api/websocket.ts`
- [x] T016 [P] Implement structured request logger and global error handler middleware in `backend/src/middleware/error-handler.ts` and `backend/src/middleware/logger.ts`
- [x] T017 Create daemon entry point: load env, init DB, register routes, attach WS, start server in `backend/src/index.ts`

**Checkpoint**: Server starts, DB is seeded, WebSocket endpoint accepts connections.

---

## Phase 3: User Story 1 — Add and Track a Feature Idea (Priority: P1) 🎯 MVP

**Goal**: Users can create cards in Ideas, edit them, delete them, and see them persist across reloads.

**Independent Test**: Start backend, open browser at localhost:3000, create a card, reload the page — card appears with correct title and "Ideas" column placement.

### Implementation for User Story 1

- [x] T018 [P] [US1] Implement `BoardService.getBoard()` (returns all columns with nested cards ordered by position) in `backend/src/services/board.service.ts`
- [x] T019 [P] [US1] Implement `BoardService.createCard(title, description)` (inserts card in Ideas column, assigns position) in `backend/src/services/board.service.ts`
- [x] T020 [P] [US1] Implement `BoardService.updateCard(id, {title, description})` (validates fields, updates record) in `backend/src/services/board.service.ts`
- [x] T021 [P] [US1] Implement `BoardService.deleteCard(id)` (deletes card + cascades to agent_jobs) in `backend/src/services/board.service.ts`
- [x] T022 [US1] Implement `GET /api/v1/board` route (calls getBoard, returns full board JSON per rest-api.md) in `backend/src/api/routes/board.ts`
- [x] T023 [US1] Implement `POST /api/v1/cards`, `PATCH /api/v1/cards/:id`, `DELETE /api/v1/cards/:id` routes with validation in `backend/src/api/routes/cards.ts`
- [x] T024 [US1] Emit `board:card_created`, `board:card_updated`, `board:card_deleted` WS events after each mutation; emit `board:snapshot` to each new WS client on connect — in `backend/src/api/websocket.ts`
- [x] T025 [P] [US1] Define TypeScript types for `Card`, `Column`, `AgentJob`, `WsEvent` in `frontend/src/types/index.ts`
- [x] T026 [P] [US1] Implement REST API client (`getBoard`, `createCard`, `updateCard`, `deleteCard`, `moveCard`, `getJobs`) in `frontend/src/services/api.ts`
- [x] T027 [US1] Implement `useWebSocket` hook (connect to ws://localhost:3000/ws, parse messages, expose event stream, auto-reconnect) in `frontend/src/hooks/useWebSocket.ts`
- [x] T028 [US1] Implement `useBoard` hook (fetch initial snapshot via WS, apply delta events: card_created/updated/deleted) in `frontend/src/hooks/useBoard.ts`
- [x] T029 [P] [US1] Build `AddCardForm` component (title input, optional description, submit calls createCard) in `frontend/src/components/AddCardForm.tsx`
- [x] T030 [P] [US1] Build `Card` component (displays title, status badge placeholder, edit/delete actions) in `frontend/src/components/Card.tsx`
- [x] T031 [P] [US1] Build `Column` component (header with name + WIP badge, renders card list, renders AddCardForm for Ideas column only) in `frontend/src/components/Column.tsx`
- [x] T032 [US1] Build `Board` component (renders all columns from useBoard state, wires AddCardForm callbacks) in `frontend/src/components/Board.tsx`
- [x] T033 [US1] Wire `frontend/src/main.tsx` entry point to render `<Board />` with Vite HMR support

**Checkpoint**: User Story 1 fully functional — create, edit, delete cards; board persists on reload.

---

## Phase 4: User Story 2 — Move a Card to Plan and Receive a Feature Plan (Priority: P1)

**Goal**: Dragging a card into the Plan column triggers the planning agent; status updates appear in real time; WIP=1 is enforced.

**Independent Test**: Drag an Ideas card to Plan. Card shows "Planning…". After agent completes, card shows "Done" with plan summary. Attempt to drag a second card to Plan — it is blocked with an error message.

### Implementation for User Story 2

- [x] T034 [US2] Implement `BoardService.moveCard(id, columnId, position)` with `BEGIN IMMEDIATE` WIP check (count active cards in target column, reject with 409 if limit exceeded) in `backend/src/services/board.service.ts`
- [x] T035 [US2] Implement `POST /api/v1/cards/:id/move` route (calls moveCard, returns updated card or 409 error per rest-api.md) in `backend/src/api/routes/cards.ts`
- [x] T036 [US2] Emit `board:card_moved` WS event after successful move in `backend/src/api/websocket.ts`
- [x] T037 [P] [US2] Implement `JobQueue` service: in-memory per-stage queues, `enqueue(job)`, `dequeue()`, job state machine (pending→running→done/failed/rate-limited) in `backend/src/services/job-queue.ts`
- [x] T038 [US2] Implement `AgentRunner.run(job)` — spawn `claude` CLI child process with `AGENT_WORKING_DIR` as cwd, stream stdout chunks to callback, resolve/reject on process exit in `backend/src/services/agent-runner.ts`
- [x] T039 [US2] Implement Plan stage prompt construction (`"You are a senior product manager. Plan this feature: <card.description>"`) in `backend/src/services/agent-runner.ts`
- [x] T040 [US2] Emit `agent:job_started`, `agent:job_output` (per chunk), `agent:job_completed`, `agent:job_failed` WS events from AgentRunner callbacks in `backend/src/api/websocket.ts`
- [x] T041 [US2] Wire `moveCard` to enqueue a Plan-stage AgentJob when target column has `agent_stage = 'plan'`; update card status to `running` in `backend/src/services/board.service.ts`
- [x] T042 [P] [US2] Wrap Board with `@hello-pangea/dnd` `DragDropContext`; add `onDragEnd` handler skeleton in `frontend/src/components/Board.tsx`
- [x] T043 [P] [US2] Wrap Column card list with `Droppable` (droppableId = column.id) in `frontend/src/components/Column.tsx`
- [x] T044 [P] [US2] Wrap Card with `Draggable` (draggableId = card.id, index = card.position) in `frontend/src/components/Card.tsx`
- [x] T045 [US2] Complete `onDragEnd`: call `moveCard` API, apply optimistic column update, revert on 409 or network error in `frontend/src/components/Board.tsx`
- [x] T046 [US2] Show WIP limit error notification (plain-language message from 409 response) on failed move in `frontend/src/components/Board.tsx`
- [x] T047 [US2] Update Card status badge to show "Planning…" (running), "Done" (done), "Failed" (failed) driven by `board:card_updated` WS events in `frontend/src/components/Card.tsx`
- [x] T048 [US2] Implement `GET /api/v1/cards/:id/jobs` route (returns all jobs for card, newest first) in `backend/src/api/routes/cards.ts`

**Checkpoint**: User Stories 1 and 2 both work independently. Planning agent runs end-to-end.

---

## Phase 5: User Story 3 — Move a Card to Execute and Receive an Implementation (Priority: P2)

**Goal**: Dragging a planned card into Execute triggers the engineering agent; output is shown in an expandable detail view.

**Independent Test**: Move a card with completed plan output to Execute. Card shows "Implementing…". After agent finishes, card shows "Done". Click card to expand and see full implementation output.

### Implementation for User Story 3

- [x] T049 [US3] Implement Execute stage prompt construction (appends plan output: `"You are a senior software engineer. Implement this feature: <card.description>\n\nPlan:\n<plan_job.output>"`) in `backend/src/services/agent-runner.ts`
- [x] T050 [US3] Wire `moveCard` to enqueue an Execute-stage AgentJob when target column has `agent_stage = 'execute'`; fetch latest Plan job output as context in `backend/src/services/board.service.ts`
- [x] T051 [P] [US3] Build `CardDetail` component (modal/drawer showing full agent output for each stage; reads from GET /cards/:id/jobs) in `frontend/src/components/CardDetail.tsx`
- [x] T052 [US3] Add expand toggle to Card component that opens CardDetail in `frontend/src/components/Card.tsx`
- [x] T053 [US3] Show "Implementing…" status label on cards in Execute column in `frontend/src/components/Card.tsx`
- [x] T054 [US3] Render job history by stage (Plan, Execute) in CardDetail using jobs from API in `frontend/src/components/CardDetail.tsx`

**Checkpoint**: User Stories 1, 2, and 3 all work. Execute agent runs; output is viewable.

---

## Phase 6: User Story 4 — Move a Card to Deploy (Priority: P2)

**Goal**: Dragging an implemented card to Deploy triggers the deployment agent; deployment outcome is shown on the card.

**Independent Test**: Move a card with implementation output to Deploy. Card shows "Deploying…". After agent exits, card shows "Deployed" with a summary.

### Implementation for User Story 4

- [x] T055 [US4] Implement Deploy stage prompt construction (`"You are a DevOps engineer. Deploy this feature: <card.description>\n\nImplementation:\n<execute_job.output>"`) in `backend/src/services/agent-runner.ts`
- [x] T056 [US4] Wire `moveCard` to enqueue a Deploy-stage AgentJob when target column has `agent_stage = 'deploy'`; fetch latest Execute job output as context in `backend/src/services/board.service.ts`
- [x] T057 [US4] Show "Deploying…" / "Deployed" status labels on cards in Deploy column in `frontend/src/components/Card.tsx`
- [x] T058 [US4] Render Deploy job output in CardDetail alongside Plan and Execute outputs in `frontend/src/components/CardDetail.tsx`

**Checkpoint**: Full Ideas → Plan → Execute → Deploy flow works end-to-end.

---

## Phase 7: User Story 5 — Rate Limit Handling (Priority: P3)

**Goal**: When the Claude CLI hits its usage limit, the daemon detects it, parks the job with a retry time, and resumes automatically. Cards show a human-readable pause message.

**Independent Test**: Simulate a rate-limit exit from the agent (mock exit code 1 with rate-limit message). Card shows "Paused — will resume in X h Y min". After the mocked timer fires, the card resumes "Planning…".

### Implementation for User Story 5

- [x] T059 [US5] Implement `RateLimiter` service: `parseExitForRateLimit(stderr, exitCode)` returns `{isRateLimited, type: 'session'|'weekly', retryAfter: Date}` — detect rate-limit patterns in Claude CLI output in `backend/src/services/rate-limiter.ts`
- [x] T060 [US5] Update `AgentRunner` to call `RateLimiter.parseExitForRateLimit` on process exit; if rate-limited, update job status to `rate-limited`, set `retry_after`, update card status to `rate-limited` in `backend/src/services/agent-runner.ts`
- [x] T061 [US5] Implement retry scheduler in `RateLimiter`: `scheduleRetry(job)` sets `setTimeout` to re-enqueue job at `retry_after`; expose `cancelRetry(jobId)` in `backend/src/services/rate-limiter.ts`
- [x] T062 [US5] Update `RateLimitState` row in SQLite with `session_limit_until` or `weekly_limit_until` when a limit is detected; clear on successful agent run in `backend/src/services/rate-limiter.ts`
- [x] T063 [US5] On daemon startup in `backend/src/index.ts`: query `agent_jobs` for `status = 'rate-limited'`; reschedule timers for future `retry_after`; immediately re-enqueue jobs where `retry_after <= now`
- [x] T064 [US5] Emit `agent:rate_limited` WS event (with `retry_after` and `human_readable` fields per websocket-events.md) when limit detected in `backend/src/api/websocket.ts`
- [x] T065 [US5] Emit `agent:job_retrying` WS event when a rate-limited job is re-enqueued in `backend/src/api/websocket.ts`
- [x] T066 [P] [US5] Show rate-limited status on Card component with human-readable retry message (e.g., "Paused — will resume in 2 h 30 min") in `frontend/src/components/Card.tsx`
- [x] T067 [US5] Handle `agent:rate_limited` and `agent:job_retrying` WS events in `useBoard` hook to update card status and retry display in `frontend/src/hooks/useBoard.ts`

**Checkpoint**: All five user stories work. Rate limits are handled automatically without user intervention.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Wiring, UX compliance, and production readiness.

- [x] T068 [P] Configure Fastify to serve `frontend/dist/` as static files with SPA fallback (serve index.html for all non-API routes) in `backend/src/server.ts`
- [x] T069 [P] Add Vite dev proxy in `frontend/vite.config.ts`: forward `/api/v1/*` and `/ws` to `http://localhost:3000`
- [x] T070 [P] Add `npm run dev` script to root `package.json` using `concurrently` to start backend (`ts-node-dev`) and frontend (`vite`) in parallel
- [x] T071 [P] Add human-readable loading state text for each agent stage ("Writing your feature plan…", "Building your feature…", "Deploying your feature…") in `frontend/src/components/Card.tsx`
- [x] T072 [P] Replace all raw error codes / technical messages with plain-language equivalents across `frontend/src/components/` per Constitution Principle I
- [ ] T073 Validate end-to-end flow per `quickstart.md`: start daemon, open browser, create card → Plan → Execute → Deploy; verify each status transition and agent output display
- [x] T074 [P] Add structured JSON logging for all agent events (start/chunk/complete/fail/rate-limit) with card_id and job_id context in `backend/src/services/agent-runner.ts` and `backend/src/services/rate-limiter.ts`
- [x] T075 Review all user-facing text (card status labels, error messages, WIP limit messages) for plain-language compliance; update any technical strings found in `frontend/src/`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Requires Phase 1 complete — **BLOCKS all user stories**
- **US1 (Phase 3)**: Requires Phase 2 complete
- **US2 (Phase 4)**: Requires Phase 3 complete (drag-and-drop extends Board/Column/Card built in US1)
- **US3 (Phase 5)**: Requires Phase 4 complete (Execute prompt appends Plan output)
- **US4 (Phase 6)**: Requires Phase 5 complete (Deploy prompt appends Execute output)
- **US5 (Phase 7)**: Requires Phase 4 complete (rate limits affect any agent stage, but foundation is the agent runner from US2)
- **Polish (Phase 8)**: Requires all desired stories complete

### User Story Dependencies

- **US1 (P1)**: Foundational → US1. No other story dependencies.
- **US2 (P1)**: US1 → US2. Extends Board/Card/Column with drag-and-drop; adds move API + agent runner.
- **US3 (P2)**: US2 → US3. Reuses AgentRunner; adds Execute prompt + CardDetail.
- **US4 (P2)**: US3 → US4. Reuses AgentRunner; adds Deploy prompt.
- **US5 (P3)**: US2 → US5. Wraps AgentRunner exit handling; independent of US3/US4.

### Within Each Phase

- [P]-marked tasks have no intra-phase dependencies and can run concurrently
- Models (T010–T013) before services (T014–T017)
- Services before routes
- Backend routes before frontend hooks that call them
- Frontend hooks before components that use them

---

## Parallel Opportunities

### Phase 2 — Foundational (run concurrently after T008–T009)

```
T010 Column model
T011 Card model        ← all four models in parallel
T012 AgentJob model
T013 RateLimitState model
```

### Phase 3 — US1 (run concurrently after T022–T024)

```
T025 Frontend types
T026 API client        ← parallel
T029 AddCardForm
T030 Card component    ← parallel
T031 Column component
```

### Phase 4 — US2 (run concurrently after T034–T041)

```
T042 DragDropContext
T043 Droppable Column  ← all three dnd wrappers in parallel
T044 Draggable Card
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks everything)
3. Complete Phase 3: US1 — card creation and persistence
4. **Validate**: Create, edit, delete cards; board survives reload
5. Complete Phase 4: US2 — drag to Plan, agent runs
6. **Validate**: End-to-end planning agent flow with WIP enforcement
7. **Ship MVP** — core value delivered

### Incremental Delivery

1. Setup + Foundational → server starts, DB seeded
2. + US1 → working Kanban board (no agents yet)
3. + US2 → planning agent active; core product loop working
4. + US3 → implementation agent active
5. + US4 → full pipeline: idea → plan → build → deploy
6. + US5 → production-grade: rate limits handled automatically
7. + Polish → ready for real users

---

## Notes

- [P] = different files, no intra-phase dependencies; safe to parallelize
- Story labels [US1]–[US5] map directly to User Stories in spec.md
- Each phase checkpoint is independently demonstrable
- Backend and frontend tasks within the same phase can often be worked in parallel by two developers
- Commit after each checkpoint (T033, T048, T054, T058, T067, T075)
