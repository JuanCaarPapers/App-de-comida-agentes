from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .clients.agent_client import lifespan_client
from .config import settings
from .routers.auth_proxy import router as auth_router
from .routers.incidents_proxy import router as incidents_router
from .routers.stream import router as stream_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with lifespan_client():
        yield


app = FastAPI(
    title="Food Delivery Gateway",
    description="BFF/Gateway — single entry point for the React/Next.js frontend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(incidents_router)
app.include_router(stream_router)


@app.get("/health", tags=["health"])
async def health():
    return {"status": "ok"}
