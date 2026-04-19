<!--
SYNC IMPACT REPORT
==================
Version change: [template/unversioned] → 1.0.0
Bump rationale: Initial constitution — all placeholders replaced for the first time (MAJOR).

Principles defined:
  - I. Non-Technical Accessibility (new)
  - II. AI-Agent Execution (new)
  - III. Spec-Driven Development (new)
  - IV. Kanban Transparency (new)
  - V. Progressive Complexity Hiding (new)

Added sections:
  - User Experience Standards
  - Agent Workflow Standards
  - Governance

Removed sections: none

Templates reviewed:
  ✅ .specify/templates/plan-template.md — Constitution Check section references spec-driven gates; aligned.
  ✅ .specify/templates/spec-template.md — User story independence model aligns with Kanban-column-per-stage.
  ✅ .specify/templates/tasks-template.md — Phase structure maps to Plan→Refine→Execute→Review→Deploy stages.
  ⚠  .specify/templates/commands/ — Directory does not exist; no command files to review.
  ⚠  README.md — Does not exist yet; create when project is public-facing.

Deferred TODOs: none
-->

# Kanbuild Constitution

## Core Principles

### I. Non-Technical Accessibility

Every feature exposed through the Kanbuild interface MUST be operable by a non-technical
user without requiring knowledge of programming, infrastructure, or CLI tooling.
The sole exception is initial project setup, which MAY require one-time technical
configuration (e.g., API keys, repository access).

All UI copy, error messages, and workflow prompts MUST use plain language. Technical
terms MUST be either hidden from the user or explained inline. A feature fails this
principle if a non-technical user cannot complete it unassisted.

### II. AI-Agent Execution

Every workflow stage (Plan, Refine, Execute, Review, Deploy) MUST be driven by AI
agents. Users express intent; agents perform implementation. No workflow step MUST
require the user to write code, run shell commands, or manually configure services
after initial setup.

Agent actions MUST be auditable: each action taken by an agent MUST be logged and
surfaced to the user in human-readable form on the Kanban board.

### III. Spec-Driven Development

No implementation work MUST begin without a written, user-approved specification.
The mandatory workflow sequence is:

1. **Plan** — AI agent drafts a feature specification from user intent.
2. **Refine** — User reviews and the AI agent iterates until the spec is approved.
3. **Execute** — AI agent implements according to the approved spec.
4. **Review** — AI agent runs validation; results are surfaced for user sign-off.
5. **Deploy** — AI agent deploys only after Review sign-off is recorded.

Skipping or reordering stages is not permitted. Each stage MUST produce a durable
artifact (spec, diff, test report, deployment record).

### IV. Kanban Transparency

The Kanban board MUST reflect the real-time, accurate state of every project item.
Each column corresponds to exactly one workflow stage (Plan, Refine, Execute, Review,
Deploy). A card MUST reside in at most one column at a time.

Transitions between columns MUST be explicit: either user-triggered (Refine approval,
Review sign-off) or agent-triggered with a visible event logged. Cards MUST never
move silently. Blocked or failed items MUST be visually distinguished from in-progress
items.

### V. Progressive Complexity Hiding

Implementation details MUST be hidden from users by default. The system MUST expose
only the decisions a non-technical user can meaningfully make (what to build, whether
a result looks correct, whether to deploy).

Agent internals, infra configuration, and code diffs MAY be accessible in an
"advanced" or "details" view, but MUST NOT be required for normal operation.
Complexity introduced for one user's project MUST NOT leak into another user's view.

## User Experience Standards

All user-facing text MUST be reviewed for plain-language compliance before shipping.
Acceptance criteria: a person unfamiliar with software development can read any
on-screen message and understand what action is needed or what happened.

Error states MUST always offer a clear next step or recovery action — never a raw
stack trace or technical error code as the primary message.

Loading/processing states driven by AI agents MUST display progress indicators with
human-readable status descriptions (e.g., "Writing your feature plan…" not
"Invoking LLM endpoint").

## Agent Workflow Standards

AI agents MUST operate within the spec-driven stages defined in Principle III. An
agent MUST NOT autonomously advance a card past a stage that requires user sign-off
(Refine approval, Review sign-off).

Agents MUST be stateless between sessions: all context required to resume work MUST
be persisted in the feature's durable artifacts (spec, plan, task list, logs).

Agent output quality gates:
- **Plan stage**: Spec MUST be human-readable and cover user stories, acceptance
  criteria, and assumptions.
- **Execute stage**: Implementation MUST pass automated checks (lint, tests where
  applicable) before card moves to Review.
- **Deploy stage**: Deployment MUST be reproducible and rollback MUST be possible.

## Governance

This constitution supersedes all other development practices for the Kanbuild project.
Any practice that conflicts with these principles MUST be resolved in favour of this
constitution or an amendment MUST be formally ratified.

**Amendment procedure**:
1. Propose the change with a written rationale referencing which principle is affected.
2. Increment version per semantic versioning (MAJOR for principle removal/redefinition,
   MINOR for new principle or section, PATCH for clarifications).
3. Update this file and re-run the consistency propagation checklist (templates,
   command files, README).
4. Commit with message: `docs: amend constitution to vX.Y.Z (<summary>)`.

**Compliance**: All feature specifications and implementation plans MUST include a
Constitution Check section verifying adherence to Principles I–V before work begins.
PRs and agent-generated diffs MUST be reviewed against these principles.

**Version**: 1.0.0 | **Ratified**: 2026-04-19 | **Last Amended**: 2026-04-19
