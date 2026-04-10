"""
Shared fixtures and helpers for gateway tests.

The gateway has no database — it proxies to the Agent API via httpx.
The strategy is:
  1. Patch `src.main.lifespan_client` with a no-op that sets `_client` to a
     mock AsyncMock before yielding.
  2. All `get_client()` calls during the test return that mock.
  3. Each test configures `mock.post / .get / .request` return values.
"""
from __future__ import annotations

import os
import sys

# Make gateway/src importable as the "src" package
_GATEWAY_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if _GATEWAY_DIR not in sys.path:
    sys.path.insert(0, _GATEWAY_DIR)

import httpx
import jwt
import pytest
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

# Must match the default in gateway/src/config.py
_JWT_SECRET = "dev-secret-CHANGE-IN-PRODUCTION"
_JWT_ALGO = "HS256"


# ── Helpers ───────────────────────────────────────────────────────────────────

def make_token(
    user_id: str = "u_test",
    role: str = "CLIENT",
    *,
    expired: bool = False,
) -> str:
    delta = timedelta(seconds=-1) if expired else timedelta(hours=1)
    exp = datetime.now(timezone.utc) + delta
    return jwt.encode(
        {"sub": user_id, "role": role, "exp": exp},
        _JWT_SECRET,
        algorithm=_JWT_ALGO,
    )


def mock_resp(status_code: int, data: dict | list) -> httpx.Response:
    return httpx.Response(status_code, json=data)


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ── Fixtures ──────────────────────────────────────────────────────────────────

@pytest.fixture
def mock_agent():
    """
    Replaces the httpx.AsyncClient used by the gateway with an AsyncMock.
    Patches the app lifespan so the mock is activated instead of a real client.
    """
    import src.clients.agent_client as _ac

    mock = AsyncMock(spec=httpx.AsyncClient)

    @asynccontextmanager
    async def _fake_lifespan():
        _ac._client = mock
        yield mock
        _ac._client = None

    with patch("src.main.lifespan_client", _fake_lifespan):
        yield mock


@pytest.fixture
def gw_client(mock_agent):
    """Returns (TestClient, mock_agent) ready for use."""
    from src.main import app
    with TestClient(app) as c:
        yield c, mock_agent
