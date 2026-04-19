# Quickstart: Kanban Agent Daemon

**Audience**: Developer setting up the application for the first time.

---

## Prerequisites

- Node.js 20 LTS (`node --version` should show `v20.x.x`)
- The `claude` CLI installed and authenticated on the server (`claude --version`)
- Git repository that agents will operate on (can be this repo)

---

## Repository Layout

```
kanbuild/
├── backend/     # Fastify daemon (Node.js + TypeScript)
├── frontend/    # React SPA (Vite + TypeScript)
└── specs/       # Feature specifications (not deployed)
```

---

## First-Time Setup

### 1. Install dependencies

```bash
# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 2. Configure the daemon

Create `backend/.env` from the example:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
# Port the server listens on
PORT=3000

# Absolute path to the SQLite database file
DATABASE_PATH=./kanbuild.db

# Absolute path to the project repository agents will work in
AGENT_WORKING_DIR=/path/to/your/project

# Path to the claude CLI binary (default: resolves from PATH)
CLAUDE_BIN=claude
```

### 3. Build the frontend

```bash
cd frontend && npm run build
```

The built files are output to `frontend/dist/` and served automatically by the Fastify daemon.

### 4. Start the daemon

```bash
cd backend && npm start
```

The daemon:
1. Creates (or migrates) the SQLite database at `DATABASE_PATH`
2. Seeds the four Kanban columns if not present
3. Reschedules any rate-limited jobs from a previous run
4. Starts the HTTP + WebSocket server on `PORT`

Open your browser at `http://localhost:3000`.

---

## Development Mode

Run backend and frontend in watch mode simultaneously:

```bash
# Terminal 1 — backend with auto-reload
cd backend && npm run dev

# Terminal 2 — frontend with HMR
cd frontend && npm run dev
```

The frontend dev server runs on `http://localhost:5173` and proxies API and WebSocket requests to `http://localhost:3000`.

---

## Running Tests

```bash
# Backend unit + integration tests
cd backend && npm test

# Frontend unit tests
cd frontend && npm test

# E2E tests (requires daemon running)
cd frontend && npm run test:e2e
```

---

## Resetting the Database

To start fresh (all cards and jobs are deleted):

```bash
rm backend/kanbuild.db
cd backend && npm start   # re-seeds columns automatically
```

---

## Production Deployment (single server)

1. Build the frontend: `cd frontend && npm run build`
2. Set environment variables in `backend/.env` (or use a process manager like `pm2`)
3. Start: `cd backend && NODE_ENV=production npm start`
4. Optionally run behind a reverse proxy (nginx/caddy) to terminate TLS

The daemon serves the built frontend at `/` and the API at `/api/v1`.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| "claude: command not found" on card move | `CLAUDE_BIN` not set or CLI not in PATH | Set `CLAUDE_BIN` in `.env` to full path |
| Card stuck in "Planning…" | Agent process hung or rate limited | Check backend logs; card will auto-recover if rate limited |
| Board shows stale data after reload | WebSocket disconnected | Page reload re-fetches snapshot; check network tab |
| SQLite "database is locked" error | Concurrent write contention | Ensure only one daemon process is running |
