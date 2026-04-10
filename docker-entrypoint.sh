#!/bin/sh
set -e

echo "[entrypoint] Running database migrations..."
python -m alembic upgrade head

echo "[entrypoint] Starting API on :8000..."
cd code
exec python -m uvicorn src.api.app:app --host 0.0.0.0 --port 8000 --reload
