"""
Tests for gateway auth:
  - Unit: src/auth.py  — JWT validation (no HTTP layer)
  - Integration: POST /gw/v1/auth/register|token  (mocked Agent API)
"""
from __future__ import annotations

import pytest
from fastapi import HTTPException

from .conftest import auth_headers, make_token, mock_resp


# ── Unit tests — src/auth.py ──────────────────────────────────────────────────

class TestGetCurrentUserClaims:
    """Call get_current_user_claims() directly, bypassing FastAPI Depends."""

    def setup_method(self):
        from src.auth import get_current_user_claims
        self.fn = get_current_user_claims

    def test_valid_token_returns_correct_claims(self):
        token = make_token(user_id="u_abc", role="RESTAURANT")
        claims = self.fn(token)
        assert claims.user_id == "u_abc"
        assert claims.role == "RESTAURANT"
        assert claims.raw_token == token

    def test_valid_client_token(self):
        token = make_token(user_id="u_xyz", role="CLIENT")
        claims = self.fn(token)
        assert claims.user_id == "u_xyz"
        assert claims.role == "CLIENT"

    def test_valid_courier_token(self):
        token = make_token(user_id="u_courier", role="COURIER")
        claims = self.fn(token)
        assert claims.role == "COURIER"

    def test_expired_token_raises_401_with_message(self):
        token = make_token(expired=True)
        with pytest.raises(HTTPException) as exc_info:
            self.fn(token)
        assert exc_info.value.status_code == 401
        assert "expired" in exc_info.value.detail.lower()

    def test_garbage_token_raises_401(self):
        with pytest.raises(HTTPException) as exc_info:
            self.fn("this.is.not.a.jwt")
        assert exc_info.value.status_code == 401

    def test_token_without_sub_raises_401(self):
        import jwt as _jwt
        from datetime import datetime, timedelta, timezone
        token = _jwt.encode(
            {"role": "CLIENT", "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
            "dev-secret-CHANGE-IN-PRODUCTION",
            algorithm="HS256",
        )
        with pytest.raises(HTTPException) as exc_info:
            self.fn(token)
        assert exc_info.value.status_code == 401

    def test_wrong_secret_raises_401(self):
        import jwt as _jwt
        from datetime import datetime, timedelta, timezone
        token = _jwt.encode(
            {"sub": "u_1", "role": "CLIENT", "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
            "WRONG-SECRET-COMPLETELY-DIFFERENT",
            algorithm="HS256",
        )
        with pytest.raises(HTTPException) as exc_info:
            self.fn(token)
        assert exc_info.value.status_code == 401


# ── Integration tests — auth proxy routes ────────────────────────────────────

class TestAuthProxyRegister:

    def test_register_proxies_201_from_agent(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(201, {
            "user_id": "u_new",
            "email": "new@test.com",
            "role": "CLIENT",
        })
        r = c.post(
            "/gw/v1/auth/register",
            json={"email": "new@test.com", "password": "pw123", "role": "CLIENT"},
        )
        assert r.status_code == 201
        assert r.json()["user_id"] == "u_new"
        assert r.json()["role"] == "CLIENT"

    def test_register_proxies_409_on_duplicate(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(409, {"detail": "Email already registered"})
        r = c.post(
            "/gw/v1/auth/register",
            json={"email": "dup@test.com", "password": "pw", "role": "CLIENT"},
        )
        assert r.status_code == 409

    def test_register_proxies_422_on_bad_payload(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(422, {"detail": "Validation error"})
        r = c.post("/gw/v1/auth/register", json={"email": "bad"})
        assert r.status_code == 422

    def test_register_does_not_require_bearer_token(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(201, {"user_id": "u_x", "email": "x@x.com", "role": "CLIENT"})
        # No Authorization header — should still reach the route
        r = c.post("/gw/v1/auth/register", json={"email": "x@x.com", "password": "pw", "role": "CLIENT"})
        assert r.status_code == 201


class TestAuthProxyToken:

    def test_token_proxies_200_with_access_token(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(200, {
            "access_token": "eyJ.eyJ.sig",
            "token_type": "bearer",
        })
        r = c.post(
            "/gw/v1/auth/token",
            data={"username": "user@test.com", "password": "pw"},
        )
        assert r.status_code == 200
        body = r.json()
        assert "access_token" in body
        assert body["token_type"] == "bearer"

    def test_token_raises_401_when_agent_returns_401(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(401, {"detail": "Incorrect credentials"})
        r = c.post(
            "/gw/v1/auth/token",
            data={"username": "bad@test.com", "password": "wrong"},
        )
        assert r.status_code == 401

    def test_token_does_not_require_bearer_token(self, gw_client):
        c, mock = gw_client
        mock.post.return_value = mock_resp(200, {"access_token": "tok", "token_type": "bearer"})
        r = c.post("/gw/v1/auth/token", data={"username": "u@u.com", "password": "p"})
        assert r.status_code == 200
