from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from src.db.models import Incident, IncidentScore
from src.db.repositories.audit_repo import AuditRepo
from src.db.repositories.incidents_repo import IncidentsRepo
from src.db.session import db_session
from src.domain.enums import IncidentStatus
from src.domain.schemas import (
    ErrorResponse,
    IncidentCreateIn,
    IncidentCreateOut,
    IncidentListItemOut,
    IncidentResultOut,
    IncidentRunOut,
    IncidentStatusOut,
    ScoresOut,
)
from src.services.jobs import InProcessJobRunner
from src.services.orchestrator import Orchestrator

router = APIRouter(prefix="/api/v1", tags=["incidents"])

_runner = InProcessJobRunner(max_workers=4)
_orchestrator = Orchestrator()


def get_db() -> Session:
    with db_session() as db:
        yield db


def error(code: str, message: str, details: dict | None = None) -> ErrorResponse:
    return ErrorResponse(error={"code": code, "message": message, "details": details or {}})  # type: ignore[arg-type]


@router.post(
    "/incidents",
    response_model=IncidentCreateOut,
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": ErrorResponse}},
)
def create_incident(payload: IncidentCreateIn, db: Session = Depends(get_db)) -> IncidentCreateOut:
    incident_id = f"i_{uuid4().hex}"
    repo = IncidentsRepo(db)
    incident = repo.create_incident(
        incident_id=incident_id,
        order_id=payload.order_id,
        user_id=payload.user_id,
        incident_type=payload.incident_type,
        description=payload.description,
    )
    return IncidentCreateOut(
        incident_id=incident.incident_id,
        status=IncidentStatus.CREATED,
        health_risk_flag=incident.health_risk_flag,
        created_at=incident.created_at,
    )


@router.post(
    "/incidents/{incident_id}/run",
    response_model=IncidentRunOut,
    status_code=status.HTTP_202_ACCEPTED,
    responses={404: {"model": ErrorResponse}},
)
def run_incident(incident_id: str, db: Session = Depends(get_db)) -> IncidentRunOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise Exception(error("INCIDENT_NOT_FOUND", f"Incident {incident_id} not found").model_dump())

    # idempotence: if already terminal/running, just return
    if inc.run_id and inc.status in {
        IncidentStatus.QUEUED.value,
        IncidentStatus.PROCESSING_AGENT_1.value,
        IncidentStatus.PROCESSING_AGENT_2.value,
        IncidentStatus.PROCESSING_AGENT_3.value,
        IncidentStatus.PROCESSING_AGENT_4.value,
        IncidentStatus.COMPLETED.value,
        IncidentStatus.ESCALATED_HEALTH_PRIORITY.value,
    }:
        return IncidentRunOut(incident_id=incident_id, run_id=inc.run_id, status=IncidentStatus(inc.status))

    run_id = f"run_{incident_id}"
    repo.set_status(incident_id=incident_id, status=IncidentStatus.QUEUED.value, run_id=run_id)

    def _job() -> None:
        # new session per thread
        with db_session() as job_db:
            _orchestrator.run_pipeline(db=job_db, incident_id=incident_id)

    _runner.submit(run_id=run_id, fn=_job)

    return IncidentRunOut(incident_id=incident_id, run_id=run_id, status=IncidentStatus.QUEUED)


@router.get(
    "/incidents/{incident_id}/status",
    response_model=IncidentStatusOut,
    responses={404: {"model": ErrorResponse}},
)
def get_status(incident_id: str, db: Session = Depends(get_db)) -> IncidentStatusOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise Exception(error("INCIDENT_NOT_FOUND", f"Incident {incident_id} not found").model_dump())

    return IncidentStatusOut(
        incident_id=incident_id,
        run_id=inc.run_id,
        status=IncidentStatus(inc.status),
        progress=None,
        updated_at=inc.updated_at,
    )


@router.get(
    "/incidents/{incident_id}/result",
    response_model=IncidentResultOut,
    responses={202: {"model": IncidentResultOut}, 404: {"model": ErrorResponse}},
)
def get_result(incident_id: str, response: Response, db: Session = Depends(get_db)) -> IncidentResultOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise Exception(error("INCIDENT_NOT_FOUND", f"Incident {incident_id} not found").model_dump())

    status_enum = IncidentStatus(inc.status)
    scores = repo.get_scores(incident_id)

    if status_enum not in {IncidentStatus.COMPLETED, IncidentStatus.ESCALATED_HEALTH_PRIORITY, IncidentStatus.FAILED}:
        response.status_code = status.HTTP_202_ACCEPTED

    decision = None
    explanations = []
    if scores and scores.justification and scores.decision_type:
        decision = {
            "type": scores.decision_type,
            "refund_amount": scores.refund_amount,
            "currency": scores.currency,
            "justification": scores.justification,
        }

    if status_enum == IncidentStatus.ESCALATED_HEALTH_PRIORITY:
        explanations.append({"agent": "claim_analysis", "text": "Riesgo sanitario detectado. Escalado prioritario."})

    return IncidentResultOut(
        incident_id=incident_id,
        status=status_enum,
        scores=ScoresOut(
            user_trust_score=getattr(scores, "user_trust_score", None) if scores else None,
            claim_confidence_score=getattr(scores, "claim_confidence_score", None) if scores else None,
            operational_risk_score=getattr(scores, "operational_risk_score", None) if scores else None,
            final_trust_score=getattr(scores, "final_trust_score", None) if scores else None,
            model_version=getattr(scores, "model_version", None) if scores else None,
            policy_version=getattr(scores, "policy_version", None) if scores else None,
        ),
        decision=decision,  # type: ignore[arg-type]
        explanations=explanations,  # type: ignore[arg-type]
    )


@router.get(
    "/users/{user_id}/incidents",
    response_model=list[IncidentListItemOut],
)
def list_user_incidents(user_id: str, limit: int = 20, db: Session = Depends(get_db)) -> list[IncidentListItemOut]:
    repo = IncidentsRepo(db)
    incidents = repo.list_user_incidents(user_id=user_id, limit=limit)
    return [
        IncidentListItemOut(
            incident_id=i.incident_id,
            order_id=i.order_id,
            incident_type=i.incident_type,
            status=IncidentStatus(i.status),
            created_at=i.created_at,
        )
        for i in incidents
    ]
