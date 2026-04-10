"""
Tests for the SSE streaming endpoint: GET /gw/v1/incidents/{id}/stream

The endpoint polls the Agent API (via client.get) every _POLL_INTERVAL seconds
and yields SSE events until a terminal status is reached.

asyncio.sleep is patched to 0 so multi-event tests run instantly.
"""
from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

import pytest

from .conftest import auth_headers, make_token, mock_resp


def _parse_sse_events(body: str) -> list[dict]:
    """Extract the JSON payloads from SSE data lines."""
    return [
        json.loads(line.removeprefix("data: "))
        for line in body.splitlines()
        if line.startswith("data:")
    ]


# ── Auth guard ────────────────────────────────────────────────────────────────

def test_stream_without_auth_returns_401(gw_client):
    c, _ = gw_client
    r = c.get("/gw/v1/incidents/i_abc/stream")
    assert r.status_code == 401


# ── Single-event terminal cases ───────────────────────────────────────────────

@pytest.mark.parametrize("terminal_status", [
    "COMPLETED",
    "FAILED",
    "ESCALATED_HEALTH_PRIORITY",
])
def test_stream_terminal_status_sends_one_event_and_closes(gw_client, terminal_status):
    c, mock = gw_client
    mock.get.return_value = mock_resp(200, {
        "incident_id": "i_abc",
        "status": terminal_status,
        "progress": "done",
    })
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/stream", headers=auth_headers(token))

    assert r.status_code == 200
    assert "text/event-stream" in r.headers["content-type"]
    events = _parse_sse_events(r.text)
    assert len(events) == 1
    assert events[0]["status"] == terminal_status
    mock.get.assert_awaited_once()


# ── Multi-event case ──────────────────────────────────────────────────────────

def test_stream_non_terminal_then_terminal_sends_two_events(gw_client):
    """Emits a progress event followed by a terminal event, then closes."""
    c, mock = gw_client
    mock.get.side_effect = [
        mock_resp(200, {"incident_id": "i_abc", "status": "PROCESSING_AGENT_1"}),
        mock_resp(200, {"incident_id": "i_abc", "status": "COMPLETED"}),
    ]
    token = make_token()

    with patch("src.routers.stream.asyncio.sleep", new=AsyncMock(return_value=None)):
        r = c.get("/gw/v1/incidents/i_abc/stream", headers=auth_headers(token))

    assert r.status_code == 200
    events = _parse_sse_events(r.text)
    assert len(events) == 2
    assert events[0]["status"] == "PROCESSING_AGENT_1"
    assert events[1]["status"] == "COMPLETED"
    assert mock.get.await_count == 2


def test_stream_three_intermediate_states_then_terminal(gw_client):
    c, mock = gw_client
    statuses = [
        "PROCESSING_AGENT_2",
        "PROCESSING_AGENT_1",
        "PROCESSING_AGENT_4",
        "COMPLETED",
    ]
    mock.get.side_effect = [
        mock_resp(200, {"incident_id": "i_1", "status": s}) for s in statuses
    ]
    token = make_token()

    with patch("src.routers.stream.asyncio.sleep", new=AsyncMock(return_value=None)):
        r = c.get("/gw/v1/incidents/i_1/stream", headers=auth_headers(token))

    events = _parse_sse_events(r.text)
    assert len(events) == 4
    assert [e["status"] for e in events] == statuses


# ── Error cases ───────────────────────────────────────────────────────────────

def test_stream_agent_404_sends_error_event_and_closes(gw_client):
    """Non-200 response from agent → error SSE event, then stream closes."""
    c, mock = gw_client
    mock.get.return_value = mock_resp(404, {"detail": "Not found"})
    token = make_token()

    r = c.get("/gw/v1/incidents/i_missing/stream", headers=auth_headers(token))

    assert r.status_code == 200  # SSE always 200; errors are in the event payload
    events = _parse_sse_events(r.text)
    assert len(events) == 1
    assert "error" in events[0]
    assert events[0]["status_code"] == 404
    mock.get.assert_awaited_once()


def test_stream_agent_exception_sends_error_event_and_closes(gw_client):
    """Network exception from agent → error SSE event, then stream closes."""
    c, mock = gw_client
    mock.get.side_effect = Exception("Connection refused")
    token = make_token()

    r = c.get("/gw/v1/incidents/i_abc/stream", headers=auth_headers(token))

    assert r.status_code == 200
    events = _parse_sse_events(r.text)
    assert len(events) == 1
    assert "error" in events[0]
    assert "Connection refused" in events[0]["error"]


# ── Response headers ──────────────────────────────────────────────────────────

def test_stream_response_has_correct_sse_headers(gw_client):
    c, mock = gw_client
    mock.get.return_value = mock_resp(200, {"incident_id": "i_1", "status": "COMPLETED"})
    token = make_token()

    r = c.get("/gw/v1/incidents/i_1/stream", headers=auth_headers(token))

    assert r.headers.get("cache-control") == "no-cache"
    assert r.headers.get("x-accel-buffering") == "no"
