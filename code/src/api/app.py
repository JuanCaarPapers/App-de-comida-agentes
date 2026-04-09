from fastapi import FastAPI
from dotenv import load_dotenv
from src.api.routers.agent_graph import router as agent_graph_router
import os
import time

load_dotenv()

APP_NAME = "AI Agent Example"
APP_VERSION = "0.1.0"  # Keep in sync with pyproject.toml

app = FastAPI(title=APP_NAME)

# Record start time for uptime calculation
APP_START_TIME = time.time()

# Registrar solo el router del grafo de agentes
app.include_router(agent_graph_router, prefix="/api/agent")


@app.get("/")
def read_root():
    return {"message": f"{APP_NAME} - alive"}


@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/status")
def status():
    uptime_seconds = int(time.time() - APP_START_TIME)
    return {
        "name": APP_NAME,
        "version": APP_VERSION,
        "status": "ok",
        "uptime_seconds": uptime_seconds
        # Optionally: extend with project summary, progress, from memory bank as needed
    }
