import asyncio
import json

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from ..auth import UserClaims, get_current_user_claims
from ..clients.agent_client import get_client

router = APIRouter(prefix="/gw/v1", tags=["stream"])

_TERMINAL_STATUSES = {"COMPLETED", "FAILED", "ESCALATED_HEALTH_PRIORITY"}
_POLL_INTERVAL = 2.0  # seconds between polls


@router.get("/incidents/{incident_id}/stream")
async def stream_incident_status(
    incident_id: str,
    claims: UserClaims = Depends(get_current_user_claims),
):
    """
    Server-Sent Events stream that polls the Agent API every 2 s and forwards
    the status payload until a terminal state is reached.
    """

    async def event_generator():
        client = get_client()
        headers = {"Authorization": f"Bearer {claims.raw_token}"}
        while True:
            try:
                resp = await client.get(
                    f"/api/v1/incidents/{incident_id}/status",
                    headers=headers,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    yield f"data: {json.dumps(data)}\n\n"
                    if data.get("status") in _TERMINAL_STATUSES:
                        break
                else:
                    error_payload = {"error": resp.text, "status_code": resp.status_code}
                    yield f"data: {json.dumps(error_payload)}\n\n"
                    break
            except Exception as exc:
                error_payload = {"error": str(exc)}
                yield f"data: {json.dumps(error_payload)}\n\n"
                break

            await asyncio.sleep(_POLL_INTERVAL)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
