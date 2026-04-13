from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from ..auth import UserClaims, get_current_user_claims
from ..clients.agent_client import get_client, proxy

router = APIRouter(prefix="/gw/v1", tags=["incidents"])


def _safe_json(resp):
    try:
        return resp.json()
    except Exception:
        return {"detail": resp.text or f"HTTP {resp.status_code}"}


def _raise_if_error(resp, expected: int | None = None):
    if expected and resp.status_code != expected:
        raise HTTPException(status_code=resp.status_code, detail=_safe_json(resp))
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=_safe_json(resp))


# ── Individual incident routes ────────────────────────────────────────────────

@router.post("/incidents", status_code=201)
async def create_incident(
    request: Request,
    claims: UserClaims = Depends(get_current_user_claims),
):
    body = await request.json()
    resp = await proxy("POST", "/api/v1/incidents", bearer_token=claims.raw_token, json=body)
    return JSONResponse(content=resp.json(), status_code=resp.status_code)


@router.post("/incidents/{incident_id}/run")
async def run_incident(
    incident_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("POST", f"/api/v1/incidents/{incident_id}/run", bearer_token=claims.raw_token)
    return JSONResponse(content=resp.json(), status_code=resp.status_code)


@router.get("/incidents/{incident_id}/status")
async def incident_status(
    incident_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", f"/api/v1/incidents/{incident_id}/status", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


@router.get("/incidents/{incident_id}/result")
async def incident_result(
    incident_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", f"/api/v1/incidents/{incident_id}/result", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


@router.get("/incidents/{incident_id}/audit-logs")
async def incident_audit_logs(
    incident_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", f"/api/v1/incidents/{incident_id}/audit-logs", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


@router.get("/users/{user_id}/incidents")
async def user_incidents(
    user_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", f"/api/v1/users/{user_id}/incidents", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


@router.post("/users/me/orders", status_code=201)
async def create_order(
    request: Request,
    claims: UserClaims = Depends(get_current_user_claims),
):
    body = await request.json()
    resp = await proxy("POST", "/api/v1/users/me/orders", bearer_token=claims.raw_token, json=body)
    _raise_if_error(resp)
    return JSONResponse(content=resp.json(), status_code=resp.status_code)


@router.get("/users/{user_id}/orders")
async def user_orders(
    user_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", f"/api/v1/users/{user_id}/orders", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


# ── Restaurant panel ─────────────────────────────────────────────────────────

@router.get("/restaurant/orders")
async def restaurant_orders(
    claims: UserClaims = Depends(get_current_user_claims),
):
    resp = await proxy("GET", "/api/v1/restaurant/orders", bearer_token=claims.raw_token)
    _raise_if_error(resp)
    return resp.json()


# ── Combined convenience endpoint ────────────────────────────────────────────

@router.post("/incidents/submit", status_code=201)
async def submit_incident(
    request: Request,
    claims: UserClaims = Depends(get_current_user_claims),
):
    """
    Create an incident and immediately enqueue it for processing in one call.
    Returns: {incident_id, status, stream_url}
    """
    body = await request.json()

    # Step 1 — create
    create_resp = await proxy("POST", "/api/v1/incidents", bearer_token=claims.raw_token, json=body)
    if create_resp.status_code != 201:
        raise HTTPException(status_code=create_resp.status_code, detail=create_resp.json())
    incident = create_resp.json()
    incident_id = incident["incident_id"]

    # Step 2 — enqueue
    run_resp = await proxy("POST", f"/api/v1/incidents/{incident_id}/run", bearer_token=claims.raw_token)
    if run_resp.status_code not in (200, 201, 202):
        raise HTTPException(status_code=run_resp.status_code, detail=run_resp.json())
    run_data = run_resp.json()

    return {
        "incident_id": incident_id,
        "status": run_data.get("status", "QUEUED"),
        "stream_url": f"/gw/v1/incidents/{incident_id}/stream",
    }
