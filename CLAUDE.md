# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Setup

**1. Start Postgres (required before anything else):**
```bash
docker compose up -d
```

**2. Copy env file and configure:**
```bash
cp .env.example .env
```
Key variables: `DATABASE_URL`, `OPENAI_LLM_MODEL`, `PROJECT_ID`.

**3. Run migrations (from repo root):**
```bash
python -m alembic upgrade head
```

**4. Start the API (must run from `code/` directory — `src` package lives there):**
```bash
cd code
python -m uvicorn src.api.app:app --reload --port 8000
```
- Swagger UI: http://127.0.0.1:8000/docs

## Testing

Run all tests from the **repo root**:
```bash
python -m pytest -q code
```

Run a single test file:
```bash
python -m pytest -q code/tests/test_agents.py
```

## Architecture

This is a **multi-agent FastAPI backend** for evaluating food delivery incidents. The system analyzes claims and produces refund decisions using 4 specialist agents run sequentially.

### Request Flow

```
POST /api/v1/incidents          → create incident (DB record)
POST /api/v1/incidents/{id}/run → enqueue async job (ThreadPoolExecutor)
GET  /api/v1/incidents/{id}/status  → poll status
GET  /api/v1/incidents/{id}/result  → fetch decision when COMPLETED
GET  /api/v1/users/{id}/incidents   → list user incidents
```

### Agent Pipeline (`code/src/services/orchestrator.py`)

The `Orchestrator.run_pipeline()` runs agents in order inside a background thread:

1. **Agent 2 — ClaimAnalysisAgent**: detects health risk from description text; if `health_risk_flag=True`, status → `ESCALATED_HEALTH_PRIORITY` and pipeline stops.
2. **Agent 1 — UserTrustAgent**: computes `user_trust_score` from user's order/claim history in DB.
3. **Agent 3 — ContextRiskAgent**: computes `operational_risk_score` from restaurant data.
4. **Agent 4 — ResolutionAgent**: computes `final_trust_score = 0.4*claim + 0.3*user_trust + 0.3*operational_risk`, then decides refund type (total/partial/escalate/manual).

Each agent step updates `incidents.status`, writes scores to `incident_scores`, and logs to `audit_logs`. If any step throws, status → `FAILED`.

### Key Layers

| Layer | Path | Responsibility |
|---|---|---|
| API routers | `code/src/api/routers/` | HTTP contracts, request/response schemas |
| Services | `code/src/services/` | `Orchestrator` (pipeline), `InProcessJobRunner` (threadpool) |
| Agents | `code/src/agents/` | Each agent calls its tools and returns a typed dataclass result |
| Tools | `code/src/tools/` | Pure functions / DB queries used by agents |
| Repositories | `code/src/db/repositories/` | SQL access (`IncidentsRepo`, `AuditRepo`) |
| Domain | `code/src/domain/` | Pydantic schemas (`schemas.py`) and enums (`enums.py`) |
| DB models | `code/src/db/models.py` | SQLAlchemy ORM: `User`, `Order`, `Incident`, `IncidentScore`, `AuditLog`, `Restaurant` |

### Incident Status Enum (`IncidentStatus`)

`CREATED` → `QUEUED` → `PROCESSING_AGENT_2` → (if health risk) `ESCALATED_HEALTH_PRIORITY`  
otherwise → `PROCESSING_AGENT_1` → `PROCESSING_AGENT_3` → `PROCESSING_AGENT_4` → `COMPLETED` | `FAILED`

### Legacy Demo Router

`/api/agent/*` (in `code/src/api/routers/agent_graph.py`) is a legacy LangGraph demo. Do not remove it or couple domain logic to it.

### Background Jobs

`InProcessJobRunner` (`code/src/services/jobs.py`) uses a `ThreadPoolExecutor`. Each job gets its own DB session. For production, this should be replaced with Redis + workers (Celery/RQ/Arq).

## Conventions

- **Routers → Services → Agents → Tools**: never skip layers (routers must not call agents directly).
- **Every agent step must write to `audit_logs`** via `AuditRepo.add_log()`.
- **Idempotence on `/run`**: re-calling run on an already-processing or completed incident returns the existing run without launching a new job.
- Agents return frozen `@dataclass` results; tools are plain functions with typed inputs/outputs.
- Pydantic v2 with explicit types throughout (`code/src/domain/schemas.py`).
- The `src` package root is `code/src`; always run pytest and uvicorn from the correct directory (see above).

## Migrations

Generate a new migration after changing `code/src/db/models.py`:
```bash
python -m alembic revision --autogenerate -m "describe change"
python -m alembic upgrade head
```
Alembic config is `alembic.ini` at repo root; migration scripts live in `code/src/db/migrations/versions/`.