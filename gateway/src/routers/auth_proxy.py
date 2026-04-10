from fastapi import APIRouter, Form, HTTPException, Request
from fastapi.responses import JSONResponse

from ..clients.agent_client import get_client

router = APIRouter(prefix="/gw/v1/auth", tags=["auth"])


@router.post("/register", status_code=201)
async def register(request: Request):
    body = await request.json()
    resp = await get_client().post("/api/v1/auth/register", json=body)
    return JSONResponse(content=resp.json(), status_code=resp.status_code)


@router.post("/token")
async def token(
    username: str = Form(...),
    password: str = Form(...),
    grant_type: str = Form(default="password"),
):
    resp = await get_client().post(
        "/api/v1/auth/token",
        data={"username": username, "password": password, "grant_type": grant_type},
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=resp.json())
    return resp.json()
