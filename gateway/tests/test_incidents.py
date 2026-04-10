"""
Tests for gateway incident proxy routes and the /submit convenience endpoint.

The incident routes use proxy() which calls client.request(...).
Each test configures mock_agent.request.return_value (or side_effect).
"""
from __future__ import annotations

import pytest

from .conftest import auth_headers, make_token, mock_resp

_INCIDENT_PAYLOAD = {
    "order_id": "o_test",
    "incident_type": "MISSING_ITEMS",
    "description": "Missing 2 items from my order",
}

_INCIDENT_CREATED = {
    "incident_id": "i_abc",
    "status": "CREATED",
    "health_risk_flag": False,
    "created_at": "2026-04-10T10:00:00Z",
}

_INCIDENT_QUEUED = {
    "incident_id": "i_abc",
    "run_id": "run_i_abc",
    "status": "QUEUED",
}

_STATUS_COMPLETED = {
    "incident_id": "i_abc",
    "run_id": "run_i_abc",
    "status": "COMPLETED",
    "progress": "Análisis completado",
    "updated_at": "2026-04-10T10:01:00Z",
}

_RESULT_COMPLETED = {
    "incident_id": "i_abc",
    "status": "COMPLETED",
    "scores": {
        "claim_confidence_score": 70,
        "user_trust_score": 65,
        "operational_risk_score": 55,
        "final_trust_score": 64,
        "model_version": "deterministic-mvp",
        "policy_version": "v1",
    },
    "decision": {"type": "partial_refund", "refund_amount": 12.5, "currency": "EUR"},
    "explanations": [{"agent": "claim_analysis", "text": "Score 70/100"}],
}


# ── Auth guard ────────────────────────────────────────────────────────────────

def test_create_incident_without_auth_returns_401(gw_client):
    c, _ = gw_client
    r = c.post("/gw/v1/incidents", json=_INCIDENT_PAYLOAD)
    assert r.status_code == 401


def test_run_incident_without_auth_returns_401(gw_client):
    c, _ = gw_client
    r = c.post("/gw/v1/incidents/i_abc/run")
    assert r.status_code == 401


def test_status_without_auth_returns_401(gw_client):
    c, _ = gw_client
    r = c.get("/gw/v1/incidents/i_abc/status")
    assert r.status_code == 401


def test_submit_without_auth_returns_401(gw_client):
    c, _ = gw_client
    r = c.post("/gw/v1/incidents/submit", json=_INCIDENT_PAYLOAD)
    assert r.status_code == 401


# ── Individual proxy routes ───────────────────────────────────────────────────

def test_create_incident_proxies_201(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(201, _INCIDENT_CREATED)
    token = make_token()

    r = c.post("/gw/v1/incidents", json=_INCIDENT_PAYLOAD, headers=auth_headers(token))

    assert r.status_code == 201
    assert r.json()["incident_id"] == "i_abc"
    assert r.json()["status"] == "CREATED"
    # Verify the underlying call forwarded the correct method and path
    mock.request.assert_awaited_once()
    call_args = mock.request.call_args
    assert call_args.args[0] == "POST"
    assert call_args.args[1] == "/api/v1/incidents"


def test_run_incident_proxies_202(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(202, _INCIDENT_QUEUED)
    token = make_token()

    r = c.post("/gw/v1/incidents/i_abc/run", headers=auth_headers(token))

    assert r.status_code == 202
    assert r.json()["run_id"] == "run_i_abc"


def test_run_incident_proxies_404_when_not_found(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(404, {"detail": "Incident not found"})
    token = make_token()

    r = c.post("/gw/v1/incidents/i_nonexistent/run", headers=auth_headers(token))

    assert r.status_code == 404


def test_status_proxies_200(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(200, _STATUS_COMPLETED)
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/status", headers=auth_headers(token))

    assert r.status_code == 200
    assert r.json()["status"] == "COMPLETED"


def test_result_proxies_200(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(200, _RESULT_COMPLETED)
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/result", headers=auth_headers(token))

    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "COMPLETED"
    assert "scores" in body
    assert "decision" in body


def test_result_returns_200_and_body_when_agent_returns_202(gw_client):
    """
    The gateway's result handler uses _raise_if_error (raises on >=400 only)
    and then returns the body with HTTP 200 regardless of the agent's 2xx code.
    Frontends must inspect the 'status' field in the body, not the HTTP status.
    """
    c, mock = gw_client
    mock.request.return_value = mock_resp(202, {"detail": "Still processing"})
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/result", headers=auth_headers(token))

    assert r.status_code == 200
    assert r.json()["detail"] == "Still processing"


def test_audit_logs_proxies_200(gw_client):
    c, mock = gw_client
    logs = [
        {"agent_name": "claim_analysis", "input_payload": "{}", "output_payload": "{}"},
        {"agent_name": "resolution", "input_payload": "{}", "output_payload": "{}"},
    ]
    mock.request.return_value = mock_resp(200, logs)
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/audit-logs", headers=auth_headers(token))

    assert r.status_code == 200
    assert len(r.json()) == 2
    assert r.json()[0]["agent_name"] == "claim_analysis"


def test_user_incidents_proxies_200(gw_client):
    c, mock = gw_client
    incidents = [_INCIDENT_CREATED, {**_INCIDENT_CREATED, "incident_id": "i_def"}]
    mock.request.return_value = mock_resp(200, incidents)
    token = make_token(user_id="u_owner")

    r = c.get("/gw/v1/users/u_owner/incidents", headers=auth_headers(token))

    assert r.status_code == 200
    assert len(r.json()) == 2


# ── /submit convenience endpoint ─────────────────────────────────────────────

def test_submit_success_calls_create_and_run_returns_stream_url(gw_client):
    c, mock = gw_client
    mock.request.side_effect = [
        mock_resp(201, _INCIDENT_CREATED),   # Step 1: create
        mock_resp(202, _INCIDENT_QUEUED),    # Step 2: run
    ]
    token = make_token()

    r = c.post("/gw/v1/incidents/submit", json=_INCIDENT_PAYLOAD, headers=auth_headers(token))

    assert r.status_code == 201
    body = r.json()
    assert body["incident_id"] == "i_abc"
    assert body["status"] == "QUEUED"
    assert body["stream_url"] == "/gw/v1/incidents/i_abc/stream"
    assert mock.request.await_count == 2


def test_submit_create_failure_propagates_error(gw_client):
    c, mock = gw_client
    mock.request.return_value = mock_resp(422, {"detail": "Validation failed"})
    token = make_token()

    r = c.post("/gw/v1/incidents/submit", json=_INCIDENT_PAYLOAD, headers=auth_headers(token))

    assert r.status_code == 422
    # Should NOT have called run (only one request)
    assert mock.request.await_count == 1


def test_submit_run_failure_propagates_error(gw_client):
    c, mock = gw_client
    mock.request.side_effect = [
        mock_resp(201, _INCIDENT_CREATED),   # create ok
        mock_resp(500, {"detail": "Internal error"}),  # run fails
    ]
    token = make_token()

    r = c.post("/gw/v1/incidents/submit", json=_INCIDENT_PAYLOAD, headers=auth_headers(token))

    assert r.status_code == 500
    assert mock.request.await_count == 2


def test_create_incident_forwards_bearer_token_to_agent(gw_client):
    """The gateway must forward the caller's Bearer token to the Agent API."""
    c, mock = gw_client
    mock.request.return_value = mock_resp(201, _INCIDENT_CREATED)
    token = make_token(user_id="u_check")

    c.post("/gw/v1/incidents", json=_INCIDENT_PAYLOAD, headers=auth_headers(token))

    call_kwargs = mock.request.call_args.kwargs
    forwarded = call_kwargs.get("headers", {}).get("Authorization", "")
    assert forwarded == f"Bearer {token}"
