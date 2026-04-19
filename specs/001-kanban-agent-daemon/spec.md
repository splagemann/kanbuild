# Feature Specification: Kanban Agent Daemon

**Feature Branch**: `001-kanban-agent-daemon`  
**Created**: 2026-04-19  
**Status**: Draft  
**Input**: User description: "Create an application that consists of a daemon process on a server that is executing tasks. And a web frontend to feed tasks to the server process..."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add and Track a Feature Idea (Priority: P1)

A user opens the Kanban board and types a short description of a feature they want built. The card appears in the **Ideas** column. The user can view, edit, or delete it at any time.

**Why this priority**: Without the ability to create and manage cards, no other workflow is possible. This is the entry point to the entire system.

**Independent Test**: A user creates a card with a title and description. The card appears in the Ideas column and persists after page reload.

**Acceptance Scenarios**:

1. **Given** the board is open, **When** the user submits a new feature description, **Then** a card appears in the Ideas column with the provided text.
2. **Given** a card exists in Ideas, **When** the user edits the card title, **Then** the updated title is shown immediately and persists.
3. **Given** a card exists in Ideas, **When** the user deletes it, **Then** the card is removed from the board.

---

### User Story 2 - Move a Card to Plan and Receive a Feature Plan (Priority: P1)

A user drags a card from **Ideas** to **Plan**. The system automatically triggers an AI planning agent that reads the card description and produces a feature plan. The card shows a "Planning…" status while the agent works, and when done displays the plan output.

**Why this priority**: This is the core value proposition — turning a vague idea into a structured plan without manual effort.

**Independent Test**: Drag one card to Plan. Observe status change to "Planning…" and within a reasonable time the card shows the completed plan text.

**Acceptance Scenarios**:

1. **Given** a card is in Ideas and the Plan column is empty (WIP=0), **When** the user moves the card to Plan, **Then** the card shows "Planning…" and the daemon launches the planning agent.
2. **Given** the planning agent completes, **When** the result is available, **Then** the card displays a summary of the plan and its status changes to "Done".
3. **Given** a card is already in the Plan column (WIP=1), **When** the user tries to move a second card to Plan, **Then** the move is blocked and the user sees a clear message explaining the WIP limit.

---

### User Story 3 - Move a Card to Execute and Receive an Implementation (Priority: P2)

A user moves a planned card from **Plan** to **Execute**. The system triggers an AI engineering agent that implements the feature based on the plan. Progress is shown on the card.

**Why this priority**: Implementation is the primary output of the system, but depends on planning being complete first.

**Independent Test**: Move a card with a plan to Execute. Observe the agent runs and implementation output appears on the card.

**Acceptance Scenarios**:

1. **Given** a card has completed planning and the Execute column is empty, **When** the user moves it to Execute, **Then** the daemon launches the engineering agent and the card shows "Implementing…".
2. **Given** the implementation agent completes, **When** results are ready, **Then** the card shows a summary and status "Done".
3. **Given** the Execute column already has one card, **When** the user tries to move another card in, **Then** the move is blocked with a WIP limit message.

---

### User Story 4 - Move a Card to Deploy (Priority: P2)

A user moves an implemented card to **Deploy**. The system triggers a deployment agent. The card shows deployment status and outcome.

**Why this priority**: Closes the loop from idea to shipped feature.

**Independent Test**: Move a card with implementation to Deploy. Observe deployment agent runs and deployment outcome is shown.

**Acceptance Scenarios**:

1. **Given** a card is in Execute with completed implementation and the Deploy column is empty, **When** the user moves it to Deploy, **Then** the daemon launches the deployment agent and shows "Deploying…".
2. **Given** the deployment completes, **Then** the card shows "Deployed" status with a summary.
3. **Given** the Deploy column already has one card, **When** the user tries to add another, **Then** the move is blocked with a WIP limit message.

---

### User Story 5 - System Handles Agent Rate Limits Gracefully (Priority: P3)

When the AI agent (Claude Code CLI) hits its usage limit (per-session 5-hour limit or weekly limit), the daemon detects this, marks the affected card as "Rate limited — resuming at [time]", and automatically retries when the window reopens.

**Why this priority**: Without this, the system silently fails during extended use. Users need visibility and automatic recovery.

**Independent Test**: Simulate a rate limit response from the agent. Verify the card shows the retry time and the agent automatically resumes when the window opens.

**Acceptance Scenarios**:

1. **Given** the agent hits a rate limit, **When** the limit is detected, **Then** the card status updates to show the earliest retry time in plain language (e.g., "Paused — will resume in 2 h 30 min").
2. **Given** the rate limit window has passed, **When** the retry window opens, **Then** the daemon automatically resumes the agent without user intervention.
3. **Given** the board is reloaded during a rate-limit wait, **Then** the card still shows the correct status and retry countdown.

---

### Edge Cases

- What happens when the daemon process crashes mid-agent run? (Card should recover its last known status on restart.)
- What if the agent produces no output or an error? (Card should show "Failed" with the error message and a retry option.)
- What if the user moves a card backwards (e.g., Deploy → Execute)? (Allowed — no WIP limit applies to backward moves; the slot in the destination column is freed.)
- What if two users are viewing the board simultaneously and both try to move different cards into the same WIP=1 column? (First move wins; second sees an error.)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a web-based Kanban board with four columns: Ideas, Plan, Execute, Deploy.
- **FR-002**: Users MUST be able to create new cards in the Ideas column with a title and optional description.
- **FR-003**: Users MUST be able to move cards between columns by drag-and-drop or an equivalent gesture.
- **FR-004**: System MUST enforce a WIP limit of 1 for the Plan, Execute, and Deploy columns; moves that would exceed this limit MUST be blocked with a user-visible explanation.
- **FR-005**: When a card is moved to the Plan column, the daemon MUST launch a planning agent (Claude Code CLI) instructed to act as a senior product manager and produce a feature plan from the card description.
- **FR-006**: When a card is moved to the Execute column, the daemon MUST launch an engineering agent instructed to act as a senior engineer and implement the feature.
- **FR-007**: When a card is moved to the Deploy column, the daemon MUST launch a deployment agent instructed to act as a DevOps engineer and deploy the feature.
- **FR-008**: Agent output MUST be captured and stored; a summary MUST be displayed on the card when the agent completes.
- **FR-009**: The daemon MUST detect rate limit responses from the Claude Code CLI (5-hour session limit and weekly limit) and pause execution until the limit window resets.
- **FR-010**: Blocked cards MUST display the earliest retry time in human-readable form and automatically resume when the window opens.
- **FR-011**: Card status MUST be persisted so the board accurately reflects state after daemon restart or browser reload.
- **FR-012**: Agent actions (start, progress, completion, failure, rate-limit pause) MUST be logged and associated with the originating card.

### Key Entities

- **Card**: Represents a feature idea or work item. Attributes: id, title, description, column, status, agent output, created-at, updated-at.
- **Column**: One of Ideas, Plan, Execute, Deploy. Has a WIP limit (0 = unlimited for Ideas; 1 for others).
- **Agent Job**: A running or completed invocation of the Claude Code CLI. Attributes: id, card-id, stage (plan/execute/deploy), status (pending/running/done/failed/rate-limited), output, started-at, finished-at, retry-after.
- **Rate Limit Window**: Tracks the next available time slot for agent invocations (per-session 5h, per-week).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can go from creating a card to seeing a completed feature plan in the Plan column without any manual technical steps.
- **SC-002**: WIP limits are enforced 100% of the time — no column with a limit of 1 ever holds more than 1 active card.
- **SC-003**: Rate-limit pauses are handled automatically; 0% of rate-limit events require user intervention to recover.
- **SC-004**: Card state is durable — after a daemon restart or browser reload, all cards reflect their last known status without data loss.
- **SC-005**: Agent activity is fully auditable — every agent start, completion, and failure is logged and accessible from the card.
- **SC-006**: A non-technical user can operate the full Ideas → Plan → Execute → Deploy flow without reading documentation.

## Assumptions

- Users are operating on a single shared board (multi-user/multi-project support is out of scope for v1).
- The Claude Code CLI is already installed and authenticated on the server where the daemon runs.
- The project repository that agents will plan/implement/deploy is a single git repository accessible to the daemon.
- Mobile browser support is not required for v1; a modern desktop browser is sufficient.
- Agent prompts (system instructions for each stage) are configurable at setup time but not through the UI in v1.
- "Deploy" means running the Claude Code CLI with a devops prompt; actual deployment targets and credentials are pre-configured outside this application.
- The daemon and web frontend run on the same server in v1; distribution across multiple hosts is out of scope.
