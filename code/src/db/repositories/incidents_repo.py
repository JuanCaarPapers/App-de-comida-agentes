from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from src.db.models import Incident, IncidentScore


class IncidentsRepo:
    def __init__(self, db: Session):
        self.db = db

    def get_incident(self, incident_id: str) -> Optional[Incident]:
        return self.db.get(Incident, incident_id)

    def create_incident(
        self,
        *,
        incident_id: str,
        order_id: str,
        user_id: str,
        incident_type: str,
        description: str,
    ) -> Incident:
        incident = Incident(
            incident_id=incident_id,
            order_id=order_id,
            user_id=user_id,
            incident_type=incident_type,
            description=description,
            status="CREATED",
            health_risk_flag=False,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        self.db.add(incident)
        # ensure score row exists to support upserts-by-merge semantics later
        score = IncidentScore(incident_id=incident_id, created_at=datetime.utcnow())
        self.db.add(score)
        return incident

    def set_status(
        self,
        *,
        incident_id: str,
        status: str,
        progress: Optional[str] = None,
        run_id: Optional[str] = None,
        health_risk_flag: Optional[bool] = None,
    ) -> None:
        values = {"status": status, "updated_at": datetime.utcnow()}
        if run_id is not None:
            values["run_id"] = run_id
        if health_risk_flag is not None:
            values["health_risk_flag"] = health_risk_flag

        self.db.execute(update(Incident).where(Incident.incident_id == incident_id).values(**values))

    def upsert_scores(
        self,
        *,
        incident_id: str,
        user_trust_score: Optional[int] = None,
        claim_confidence_score: Optional[int] = None,
        operational_risk_score: Optional[int] = None,
        final_trust_score: Optional[int] = None,
        model_version: Optional[str] = None,
        policy_version: Optional[str] = None,
        decision_type: Optional[str] = None,
        refund_amount: Optional[float] = None,
        currency: Optional[str] = None,
        justification: Optional[str] = None,
    ) -> None:
        score = self.db.get(IncidentScore, incident_id)
        if score is None:
            score = IncidentScore(incident_id=incident_id, created_at=datetime.utcnow())
            self.db.add(score)

        if user_trust_score is not None:
            score.user_trust_score = user_trust_score
        if claim_confidence_score is not None:
            score.claim_confidence_score = claim_confidence_score
        if operational_risk_score is not None:
            score.operational_risk_score = operational_risk_score
        if final_trust_score is not None:
            score.final_trust_score = final_trust_score
        if model_version is not None:
            score.model_version = model_version
        if policy_version is not None:
            score.policy_version = policy_version
        if decision_type is not None:
            score.decision_type = decision_type
        if refund_amount is not None:
            score.refund_amount = refund_amount
        if currency is not None:
            score.currency = currency
        if justification is not None:
            score.justification = justification

    def get_scores(self, incident_id: str) -> Optional[IncidentScore]:
        return self.db.get(IncidentScore, incident_id)

    def list_user_incidents(self, user_id: str, limit: int = 20) -> list[Incident]:
        stmt = select(Incident).where(Incident.user_id == user_id).order_by(Incident.created_at.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())
