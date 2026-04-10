from contextlib import asynccontextmanager
from typing import Any

import httpx

from ..config import settings

_client: httpx.AsyncClient | None = None


def get_client() -> httpx.AsyncClient:
    if _client is None:
        raise RuntimeError("httpx client not initialised — call startup first")
    return _client


@asynccontextmanager
async def lifespan_client():
    global _client
    _client = httpx.AsyncClient(
        base_url=settings.agent_api_url,
        timeout=httpx.Timeout(30.0),
    )
    try:
        yield _client
    finally:
        await _client.aclose()
        _client = None


async def proxy(
    method: str,
    path: str,
    *,
    bearer_token: str,
    json: Any = None,
    params: dict | None = None,
    form: dict | None = None,
) -> httpx.Response:
    headers = {"Authorization": f"Bearer {bearer_token}"}
    client = get_client()
    return await client.request(
        method,
        path,
        headers=headers,
        json=json,
        params=params,
        data=form,
    )
