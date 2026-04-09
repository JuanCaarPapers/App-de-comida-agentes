from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.models import AuditLog


class AuditRepo:
    def __init__(self, db: Session):
        self.db = db

    def add_log(self, *, incident_id: str, agent_name: str, input_payload: Any, output_payload: Any) -> AuditLog:
        log = AuditLog(
            incident_id=incident_id,
            agent_name=agent_name,
            input_payload=json.dumps(input_payload, ensure_ascii=False, default=str),
            output_payload=json.dumps(output_payload, ensure_ascii=False, default=str),
            timestamp=datetime.utcnow(),
        )
        self.db.add(log)
        return log

    def list_logs(self, incident_id: str) -> list[AuditLog]:
        stmt = select(AuditLog).where(AuditLog.incident_id == incident_id).order_by(AuditLog.timestamp.asc())
        return list(self.db.scalars(stmt).all())
