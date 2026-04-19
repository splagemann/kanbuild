# REST API Contract: Kanban Agent Daemon

**Base URL**: `http://localhost:3000/api/v1`  
**Content-Type**: `application/json`

---

## Board

### GET /board

Returns the full board state: all columns with their cards, ordered by column position and card position.

**Response 200**:
```json
{
  "columns": [
    {
      "id": "ideas",
      "name": "Ideas",
      "wip_limit": 0,
      "position": 0,
      "cards": [
        {
          "id": "uuid",
          "title": "Dark mode support",
          "description": "Add a dark mode toggle to the settings page",
          "column_id": "ideas",
          "position": 0,
          "status": "idle",
          "created_at": "2026-04-19T10:00:00Z",
          "updated_at": "2026-04-19T10:00:00Z",
          "latest_job": null
        }
      ]
    },
    {
      "id": "plan",
      "name": "Plan",
      "wip_limit": 1,
      "position": 1,
      "cards": [
        {
          "id": "uuid2",
          "title": "User auth",
          "description": "...",
          "column_id": "plan",
          "position": 0,
          "status": "running",
          "created_at": "2026-04-19T09:00:00Z",
          "updated_at": "2026-04-19T10:05:00Z",
          "latest_job": {
            "id": "job-uuid",
            "stage": "plan",
            "status": "running",
            "output": null,
            "error": null,
            "retry_after": null,
            "started_at": "2026-04-19T10:05:00Z",
            "finished_at": null
          }
        }
      ]
    }
  ]
}
```

---

## Cards

### POST /cards

Create a new card in the Ideas column.

**Request body**:
```json
{
  "title": "Dark mode support",
  "description": "Add a dark mode toggle to the settings page"
}
```

**Validation**:
- `title`: required, 1–280 characters
- `description`: optional, default `""`

**Response 201**:
```json
{
  "id": "uuid",
  "title": "Dark mode support",
  "description": "Add a dark mode toggle to the settings page",
  "column_id": "ideas",
  "position": 0,
  "status": "idle",
  "created_at": "2026-04-19T10:00:00Z",
  "updated_at": "2026-04-19T10:00:00Z",
  "latest_job": null
}
```

**Response 400** (validation failure):
```json
{ "error": "title is required and must be between 1 and 280 characters" }
```

---

### PATCH /cards/:id

Update card title or description (editing, not moving).

**Request body** (all fields optional):
```json
{
  "title": "Updated title",
  "description": "Updated description"
}
```

**Response 200**: Updated card object (same shape as POST response).

**Response 404**:
```json
{ "error": "Card not found" }
```

---

### DELETE /cards/:id

Delete a card and all its agent jobs.

**Response 204**: No content.

**Response 404**:
```json
{ "error": "Card not found" }
```

---

### POST /cards/:id/move

Move a card to a different column (triggers agent if moving to an active column).

**Request body**:
```json
{
  "column_id": "plan",
  "position": 0
}
```

**Response 200**: Updated card object.

**Response 409** (WIP limit exceeded):
```json
{
  "error": "WIP limit reached",
  "message": "The Plan column already has an active card. Complete or move it before adding another.",
  "column_id": "plan",
  "wip_limit": 1,
  "current_count": 1
}
```

**Response 404**:
```json
{ "error": "Card not found" }
```

---

### GET /cards/:id/jobs

List all agent jobs for a card, newest first.

**Response 200**:
```json
{
  "jobs": [
    {
      "id": "job-uuid",
      "card_id": "card-uuid",
      "stage": "plan",
      "status": "done",
      "prompt": "You are a senior product manager...",
      "output": "## Feature Plan\n\n...",
      "error": null,
      "retry_after": null,
      "started_at": "2026-04-19T10:05:00Z",
      "finished_at": "2026-04-19T10:12:33Z",
      "created_at": "2026-04-19T10:05:00Z"
    }
  ]
}
```

---

## Error Responses

All error responses follow this shape:

```json
{
  "error": "Short machine-readable error code or message",
  "message": "Human-readable explanation (optional, for user display)"
}
```

| HTTP Code | Meaning |
|-----------|---------|
| 400 | Invalid input |
| 404 | Resource not found |
| 409 | Business rule conflict (WIP limit, invalid transition) |
| 500 | Internal server error |
