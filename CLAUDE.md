# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Service Topology

Three processes + one database, all wired in `docker-compose.yml`:

```
Frontend  :3000  (Vite dev server — not in Docker)
    │  /gw/* proxy
Gateway   :9000  (FastAPI BFF — gateway/)
    │  http://api:8000
Agent API :8000  (FastAPI — code/src/, NOT exposed to host in Docker)
    │
PostgreSQL :5432
```

The frontend never talks to the Agent API directly. All traffic goes through the Gateway. The Vite dev server proxies `/gw/*` → `localhost:9000` (configured in `frontend/vite.config.js`).

## Commands

### Start everything (Docker)
```bash
docker compose up -d          # Postgres + Agent API + Gateway
cd frontend && npm run dev     # Frontend (separate terminal, not in Docker)
```

### Backend (Agent API) — run locally without Docker
```bash
# Must run from code/ so that the `src` package is resolvable
source .venv/bin/activate
cd code
python -m uvicorn src.api.app:app --reload --port 8000
```

### Gateway — run locally without Docker
```bash
source .venv/bin/activate
cd gateway
uvicorn src.main:app --reload --port 9000
```

### Migrations
```bash
# Generate after changing code/src/db/models.py (run from repo root)
source .venv/bin/activate
python -m alembic revision --autogenerate -m "describe change"
python -m alembic upgrade head
# Or inside Docker:
docker compose exec api python -m alembic upgrade head
```

### Tests
```bash
# Backend — from repo root, venv active, no Docker/Postgres needed (uses SQLite)
python -m pytest -q code/
python -m pytest -q code/tests/test_api_incidents.py   # single file
python -m pytest -q code/tests/test_agents.py::test_claim_analysis_agent_runs_and_returns_scores  # single test

# Gateway — from repo root
python -m pytest -q gateway/

# Frontend — from frontend/
npm run test:run    # single pass (CI)
npm test            # watch mode
```

## Architecture

### Agent Pipeline (`code/src/services/orchestrator.py`)

`Orchestrator.run_pipeline()` runs inside a `ThreadPoolExecutor` background thread (one DB session per job). Order:

1. **ClaimAnalysisAgent** — keyword-based health risk detection + claim confidence score. If `health_risk_flag=True` → status `ESCALATED_HEALTH_PRIORITY`, pipeline stops.
2. **UserTrustAgent** — computes `user_trust_score` from `users` table history.
3. **ContextRiskAgent** — computes `operational_risk_score` from `restaurants` table.
4. **ResolutionAgent** — `final_score = 0.4×claim + 0.3×user_trust + 0.3×operational_risk` → decision type (total_refund / partial_refund / escalate / manual_review).

Every step writes to `audit_logs` and updates `incidents.status`. Any exception → `FAILED`.

**Status flow:**
```
CREATED → QUEUED → PROCESSING_AGENT_2 → ESCALATED_HEALTH_PRIORITY (terminal)
                              ↓
               PROCESSING_AGENT_1 → PROCESSING_AGENT_3 → PROCESSING_AGENT_4 → COMPLETED | FAILED
```

### Backend layer rule

`Routers → Services → Agents → Tools` — never skip layers. Routers call services/orchestrator, not agents directly. Tools are pure functions.

### Gateway BFF (`gateway/src/`)

Validates JWT locally (`gateway/src/auth.py` — no round-trip to Agent API), then proxies via `httpx.AsyncClient` (`gateway/src/clients/agent_client.py`). Two special endpoints beyond simple proxying:
- `POST /gw/v1/incidents/submit` — creates + immediately runs in one call; returns `stream_url`.
- `GET /gw/v1/incidents/{id}/stream` — SSE polling loop (`gateway/src/routers/stream.py`).

The JWT secret is shared between Agent API (`code/src/api/deps.py`) and Gateway (`gateway/src/config.py`) via the `JWT_SECRET_KEY` env var.

### Frontend (`frontend/src/`)

- **Auth state**: `AuthProvider` in `context/AuthContext.jsx` is a React Context wrapping the whole app. `useAuth()` must be called inside it. There is also an old standalone `hooks/useAuth.js` — it is unused; do not import from it.
- **API calls**: all go through `services/api.js`, which reads `ea_token` from `localStorage` and adds `Authorization: Bearer` headers. Login uses `URLSearchParams` (OAuth2 form), everything else uses JSON.
- **Mock data**: browsing screens (Home, Buscar, Restaurante, Carrito) use `data/mockData.js`. Only auth and the claims flow hit the real backend.
- **Routing**: 9 routes in `App.jsx`. `AuthProvider` wraps `CartProvider` wraps `BrowserRouter`.

## Critical Schema Notes

- `incidents.order_id` is a plain `String(64)` — **no FK to `orders`**. This was intentional (migration `18f40b05b025`): the demo frontend sends free-form order IDs that don't exist in the DB. Do not re-add the FK.
- `Incident` ORM model has **no `order` relationship** to `Order`. Removing the FK made SQLAlchemy unable to infer the join; the relationship was removed. If you add it back you must provide an explicit `primaryjoin`.
- `incidents.user_id` still has a FK → `users.user_id`.

## Test Strategy

- **Backend unit tests** use `DummyDB` / fake repos — no SQLAlchemy, no network.
- **Backend integration tests** (`test_api_incidents.py`) use `TestClient` + in-memory SQLite with `StaticPool`. `InProcessJobRunner` is replaced with a sync runner so the full pipeline runs inside the test call.
- **Gateway tests** mock `httpx.AsyncClient` via `AsyncMock`; see `gateway/tests/conftest.py`.
- **Frontend tests** (Vitest + jsdom) mock `fetch` with `vi.stubGlobal` and mock context modules with `vi.mock`.

## Key Env Variables

| Variable | Where used |
|---|---|
| `DATABASE_URL` | Agent API + Alembic |
| `JWT_SECRET_KEY` | Agent API + Gateway (must match) |
| `AGENT_API_URL` | Gateway → Agent API URL (Docker: `http://api:8000`) |
| `CORS_ORIGINS` | Gateway CORS allowlist (JSON array) |
