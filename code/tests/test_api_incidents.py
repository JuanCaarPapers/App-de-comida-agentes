"""
Integration tests for the incidents API.
Uses an in-memory SQLite DB and overrides the get_db and job runner dependencies.
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.api.app import app
from src.api.deps import get_db
from src.api.routers import incidents as incidents_module
from src.db.models import Base, Order, Restaurant, User

SQLITE_URL = "sqlite://"


@pytest.fixture()
def db_engine():
    # StaticPool ensures all connections share the same in-memory DB
    engine = create_engine(
        SQLITE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)


@pytest.fixture()
def db_session_factory(db_engine):
    return sessionmaker(bind=db_engine, autocommit=False, autoflush=False)


@pytest.fixture()
def client(db_session_factory, monkeypatch):
    """TestClient with SQLite DB override and synchronous job runner."""
    from contextlib import contextmanager
    import src.db.session as session_module

    def override_get_db():
        db = db_session_factory()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    # Also patch the module-level db_session used by the orchestrator job thread
    @contextmanager
    def _test_db_session():
        db = db_session_factory()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    monkeypatch.setattr(session_module, "db_session", _test_db_session)

    # Make background jobs run synchronously so we can test the full pipeline
    class _SyncRunner:
        def submit(self, *, run_id: str, fn) -> None:  # noqa: ANN001
            fn()

    monkeypatch.setattr(incidents_module, "_runner", _SyncRunner())
    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()


@pytest.fixture()
def seed_data(db_session_factory):
    """Insert a restaurant, order and user into the test DB."""
    db = db_session_factory()
    try:
        restaurant = Restaurant(
            restaurant_id="r_test",
            incident_rate_30d=0.05,
            avg_rating=4.2,
            operational_risk_index=10.0,
        )
        db.add(restaurant)

        order = Order(
            order_id="o_test",
            user_id="u_seed",
            restaurant_id="r_test",
            order_value=25.0,
            status="DELIVERED",
        )
        db.add(order)
        db.commit()
    finally:
        db.close()


# ── Auth helpers ──────────────────────────────────────────────────────────────

def _register_and_login(client: TestClient, email: str, password: str, role: str = "CLIENT") -> str:
    """Register a user, login and return the bearer token."""
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "role": role},
    )
    assert r.status_code == 201, r.json()

    r = client.post(
        "/api/v1/auth/token",
        data={"username": email, "password": password},
    )
    assert r.status_code == 200, r.json()
    return r.json()["access_token"]


def _auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ── Auth tests ────────────────────────────────────────────────────────────────

def test_register_creates_user(client):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "a@test.com", "password": "secret", "role": "CLIENT"},
    )
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "a@test.com"
    assert body["role"] == "CLIENT"
    assert body["user_id"].startswith("u_")


def test_register_duplicate_email_returns_409(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "dup@test.com", "password": "p", "role": "CLIENT"},
    )
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "dup@test.com", "password": "p2", "role": "COURIER"},
    )
    assert r.status_code == 409


def test_login_wrong_password_returns_401(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "b@test.com", "password": "real", "role": "CLIENT"},
    )
    r = client.post("/api/v1/auth/token", data={"username": "b@test.com", "password": "wrong"})
    assert r.status_code == 401


def test_protected_route_without_token_returns_401(client):
    r = client.get("/api/v1/incidents/i_fake/status")
    assert r.status_code == 401


# ── User profile tests ────────────────────────────────────────────────────────

def test_get_own_profile(client):
    token = _register_and_login(client, "me@test.com", "pw")
    user_id = client.post(
        "/api/v1/auth/register",
        json={"email": "me2@test.com", "password": "pw", "role": "RESTAURANT"},
    )
    # get user_id from register response
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "profile@test.com", "password": "pw", "role": "CLIENT"},
    )
    uid = reg.json()["user_id"]
    tok = client.post("/api/v1/auth/token", data={"username": "profile@test.com", "password": "pw"}).json()["access_token"]
    r = client.get(f"/api/v1/users/{uid}", headers=_auth_headers(tok))
    assert r.status_code == 200
    assert r.json()["user_id"] == uid
    assert r.json()["role"] == "CLIENT"


def test_get_other_profile_returns_403(client):
    tok1 = _register_and_login(client, "u1@test.com", "pw")
    reg2 = client.post(
        "/api/v1/auth/register",
        json={"email": "u2@test.com", "password": "pw", "role": "CLIENT"},
    )
    uid2 = reg2.json()["user_id"]
    r = client.get(f"/api/v1/users/{uid2}", headers=_auth_headers(tok1))
    assert r.status_code == 403


# ── Incidents tests ───────────────────────────────────────────────────────────

def test_create_incident_requires_auth(client, seed_data):
    r = client.post(
        "/api/v1/incidents",
        json={"order_id": "o_test", "incident_type": "MISSING_ITEMS", "description": "Faltan 2 productos"},
    )
    assert r.status_code == 401


def test_create_incident_returns_201(client, seed_data):
    token = _register_and_login(client, "cli@test.com", "pw", "CLIENT")
    r = client.post(
        "/api/v1/incidents",
        json={"order_id": "o_test", "incident_type": "MISSING_ITEMS", "description": "Faltan 2 productos"},
        headers=_auth_headers(token),
    )
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "CREATED"
    assert body["incident_id"].startswith("i_")
    assert body["health_risk_flag"] is False


def test_create_incident_health_risk_flag(client, seed_data):
    token = _register_and_login(client, "cli2@test.com", "pw", "CLIENT")
    r = client.post(
        "/api/v1/incidents",
        json={
            "order_id": "o_test",
            "incident_type": "FOOD_SAFETY",
            "description": "Encontré moho en la comida y me intoxiqué",
        },
        headers=_auth_headers(token),
    )
    assert r.status_code == 201
    # health_risk_flag is set after /run; at create time it's False


def test_run_incident_not_found_returns_404(client):
    token = _register_and_login(client, "r@test.com", "pw")
    r = client.post("/api/v1/incidents/i_nonexistent/run", headers=_auth_headers(token))
    assert r.status_code == 404


def test_full_pipeline_create_run_result(client, seed_data):
    """
    Full integration: register → create incident → run (sync) → result shows COMPLETED.
    """
    token = _register_and_login(client, "full@test.com", "pw", "CLIENT")
    headers = _auth_headers(token)

    # 1. Create
    create_r = client.post(
        "/api/v1/incidents",
        json={"order_id": "o_test", "incident_type": "MISSING_ITEMS", "description": "Faltan 3 productos del pedido"},
        headers=headers,
    )
    assert create_r.status_code == 201
    incident_id = create_r.json()["incident_id"]

    # 2. Run (synchronous in tests)
    run_r = client.post(f"/api/v1/incidents/{incident_id}/run", headers=headers)
    assert run_r.status_code == 202
    assert run_r.json()["run_id"] == f"run_{incident_id}"

    # 3. Status — should be COMPLETED since job ran synchronously
    status_r = client.get(f"/api/v1/incidents/{incident_id}/status", headers=headers)
    assert status_r.status_code == 200
    body = status_r.json()
    assert body["status"] == "COMPLETED"
    assert body["progress"] == "Análisis completado"

    # 4. Result — should be 200 with scores and decision
    result_r = client.get(f"/api/v1/incidents/{incident_id}/result", headers=headers)
    assert result_r.status_code == 200
    body = result_r.json()
    assert body["status"] == "COMPLETED"
    assert body["scores"]["final_trust_score"] is not None
    assert body["decision"] is not None
    assert body["decision"]["type"] in {"total_refund", "partial_refund", "escalate", "manual_review"}
    assert len(body["explanations"]) > 0

    # 5. Audit logs
    audit_r = client.get(f"/api/v1/incidents/{incident_id}/audit-logs", headers=headers)
    assert audit_r.status_code == 200
    logs = audit_r.json()
    agent_names = [log["agent_name"] for log in logs]
    assert "claim_analysis" in agent_names
    assert "user_trust" in agent_names
    assert "context_risk" in agent_names
    assert "resolution" in agent_names


def test_health_risk_escalates_pipeline(client, seed_data):
    token = _register_and_login(client, "health@test.com", "pw", "CLIENT")
    headers = _auth_headers(token)

    create_r = client.post(
        "/api/v1/incidents",
        json={
            "order_id": "o_test",
            "incident_type": "FOOD_SAFETY",
            "description": "Encontré gusanos en la comida y tuve que ir a urgencias",
        },
        headers=headers,
    )
    incident_id = create_r.json()["incident_id"]

    client.post(f"/api/v1/incidents/{incident_id}/run", headers=headers)

    result_r = client.get(f"/api/v1/incidents/{incident_id}/result", headers=headers)
    assert result_r.status_code == 200
    body = result_r.json()
    assert body["status"] == "ESCALATED_HEALTH_PRIORITY"
    assert any(e["agent"] == "claim_analysis" for e in body["explanations"])


def test_run_idempotent_when_completed(client, seed_data):
    token = _register_and_login(client, "idem@test.com", "pw", "CLIENT")
    headers = _auth_headers(token)

    create_r = client.post(
        "/api/v1/incidents",
        json={"order_id": "o_test", "incident_type": "MISSING_ITEMS", "description": "Falta un item"},
        headers=headers,
    )
    incident_id = create_r.json()["incident_id"]

    run1 = client.post(f"/api/v1/incidents/{incident_id}/run", headers=headers)
    run2 = client.post(f"/api/v1/incidents/{incident_id}/run", headers=headers)

    assert run1.json()["run_id"] == run2.json()["run_id"]
    assert run2.json()["status"] == "COMPLETED"


def test_create_incident_with_arbitrary_order_id(client):
    """
    After removing the FK constraint on incidents.order_id,
    creating an incident with an order_id that does NOT exist in the
    orders table must succeed (no IntegrityError).
    """
    token = _register_and_login(client, "fk@test.com", "pw", "CLIENT")
    r = client.post(
        "/api/v1/incidents",
        json={
            "order_id": "nonexistent_order_xyz",  # not seeded in DB
            "incident_type": "MISSING_ITEMS",
            "description": "Faltan productos del pedido",
        },
        headers=_auth_headers(token),
    )
    assert r.status_code == 201
    assert r.json()["incident_id"].startswith("i_")
    assert r.json()["status"] == "CREATED"


def test_list_user_incidents(client, seed_data):
    token = _register_and_login(client, "list@test.com", "pw", "CLIENT")
    headers = _auth_headers(token)

    # get the logged-in user_id via profile
    # Create 2 incidents
    for _ in range(2):
        client.post(
            "/api/v1/incidents",
            json={"order_id": "o_test", "incident_type": "MISSING_ITEMS", "description": "desc"},
            headers=headers,
        )

    # Decode user_id from token to list their incidents
    import jwt as _jwt
    from src.api.deps import SECRET_KEY, ALGORITHM
    payload = _jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    uid = payload["sub"]

    r = client.get(f"/api/v1/users/{uid}/incidents", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 2
