from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from src.api.deps import get_current_user, get_db
from src.db.models import Incident, IncidentScore, Order, User
from src.db.repositories.audit_repo import AuditRepo
from src.db.repositories.incidents_repo import IncidentsRepo
from src.domain.enums import IncidentStatus
from src.domain.schemas import (
    AuditLogOut,
    ErrorResponse,
    ExplanationOut,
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

# Human-readable progress labels for each status (used by the UI)
_STATUS_PROGRESS: dict[IncidentStatus, str] = {
    IncidentStatus.CREATED: "Incidencia registrada",
    IncidentStatus.QUEUED: "En cola de análisis",
    IncidentStatus.PROCESSING_AGENT_2: "Analizando contenido de la reclamación",
    IncidentStatus.ESCALATED_HEALTH_PRIORITY: "Escalado por riesgo sanitario — revisión humana prioritaria",
    IncidentStatus.PROCESSING_AGENT_1: "Evaluando historial del usuario",
    IncidentStatus.PROCESSING_AGENT_3: "Evaluando riesgo operativo del restaurante",
    IncidentStatus.PROCESSING_AGENT_4: "Calculando resolución final",
    IncidentStatus.COMPLETED: "Análisis completado",
    IncidentStatus.FAILED: "Error en el análisis",
}


def _build_explanations(
    status_enum: IncidentStatus,
    scores: IncidentScore | None,
) -> list[ExplanationOut]:
    explanations: list[ExplanationOut] = []

    if status_enum == IncidentStatus.ESCALATED_HEALTH_PRIORITY:
        explanations.append(
            ExplanationOut(
                agent="claim_analysis",
                text="Riesgo sanitario detectado. Escalado a revisión humana prioritaria.",
            )
        )
        return explanations

    if scores is None:
        return explanations

    if scores.claim_confidence_score is not None:
        s = scores.claim_confidence_score
        if s >= 70:
            text = f"Alta confianza en la reclamación (score {s}/100)."
        elif s >= 50:
            text = f"Confianza moderada en la reclamación (score {s}/100)."
        else:
            text = f"Baja confianza en la reclamación (score {s}/100)."
        explanations.append(ExplanationOut(agent="claim_analysis", text=text))

    if scores.user_trust_score is not None:
        s = scores.user_trust_score
        if s >= 70:
            text = f"Usuario de alta confianza — ratio bajo de incidencias (score {s}/100)."
        elif s >= 40:
            text = f"Usuario con historial normal (score {s}/100)."
        else:
            text = f"Usuario con historial de riesgo elevado (score {s}/100)."
        explanations.append(ExplanationOut(agent="user_trust", text=text))

    if scores.operational_risk_score is not None:
        s = scores.operational_risk_score
        if s >= 70:
            text = f"Riesgo operativo elevado en el restaurante (score {s}/100)."
        elif s >= 40:
            text = f"Riesgo operativo moderado en el restaurante (score {s}/100)."
        else:
            text = f"Riesgo operativo bajo en el restaurante (score {s}/100)."
        explanations.append(ExplanationOut(agent="context_risk", text=text))

    return explanations


@router.post(
    "/incidents",
    response_model=IncidentCreateOut,
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": ErrorResponse}},
    summary="Crear incidencia",
)
def create_incident(
    payload: IncidentCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentCreateOut:
    incident_id = f"i_{uuid4().hex}"
    repo = IncidentsRepo(db)
    incident = repo.create_incident(
        incident_id=incident_id,
        order_id=payload.order_id,
        user_id=current_user.user_id,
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
    summary="Arrancar análisis multi-agente",
)
def run_incident(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentRunOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INCIDENT_NOT_FOUND", "message": f"Incident {incident_id} not found"},
        )

    # Idempotence: already running or in a terminal state — return current run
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
        from src.db.session import db_session as _db_session
        with _db_session() as job_db:
            _orchestrator.run_pipeline(db=job_db, incident_id=incident_id)

    _runner.submit(run_id=run_id, fn=_job)
    return IncidentRunOut(incident_id=incident_id, run_id=run_id, status=IncidentStatus.QUEUED)


@router.get(
    "/incidents/{incident_id}/status",
    response_model=IncidentStatusOut,
    responses={404: {"model": ErrorResponse}},
    summary="Consultar estado del análisis",
)
def get_status(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentStatusOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INCIDENT_NOT_FOUND", "message": f"Incident {incident_id} not found"},
        )

    status_enum = IncidentStatus(inc.status)
    return IncidentStatusOut(
        incident_id=incident_id,
        run_id=inc.run_id,
        status=status_enum,
        progress=_STATUS_PROGRESS.get(status_enum),
        updated_at=inc.updated_at,
    )


@router.get(
    "/incidents/{incident_id}/result",
    response_model=IncidentResultOut,
    responses={202: {"model": IncidentResultOut}, 404: {"model": ErrorResponse}},
    summary="Obtener resultado del análisis",
)
def get_result(
    incident_id: str,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResultOut:
    repo = IncidentsRepo(db)
    inc = repo.get_incident(incident_id)
    if inc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INCIDENT_NOT_FOUND", "message": f"Incident {incident_id} not found"},
        )

    status_enum = IncidentStatus(inc.status)
    scores = repo.get_scores(incident_id)

    if status_enum not in {IncidentStatus.COMPLETED, IncidentStatus.ESCALATED_HEALTH_PRIORITY, IncidentStatus.FAILED}:
        response.status_code = status.HTTP_202_ACCEPTED

    decision = None
    if scores and scores.justification and scores.decision_type:
        decision = {
            "type": scores.decision_type,
            "refund_amount": scores.refund_amount,
            "currency": scores.currency,
            "justification": scores.justification,
        }

    return IncidentResultOut(
        incident_id=incident_id,
        status=status_enum,
        scores=ScoresOut(
            user_trust_score=scores.user_trust_score if scores else None,
            claim_confidence_score=scores.claim_confidence_score if scores else None,
            operational_risk_score=scores.operational_risk_score if scores else None,
            final_trust_score=scores.final_trust_score if scores else None,
            model_version=scores.model_version if scores else None,
            policy_version=scores.policy_version if scores else None,
        ),
        decision=decision,  # type: ignore[arg-type]
        explanations=_build_explanations(status_enum, scores),
    )


@router.get(
    "/incidents/{incident_id}/audit-logs",
    response_model=list[AuditLogOut],
    responses={404: {"model": ErrorResponse}},
    summary="Historial de auditoría por incidencia",
)
def get_audit_logs(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AuditLogOut]:
    repo = IncidentsRepo(db)
    if repo.get_incident(incident_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INCIDENT_NOT_FOUND", "message": f"Incident {incident_id} not found"},
        )

    audit = AuditRepo(db)
    logs = audit.list_logs(incident_id)
    return [
        AuditLogOut(
            id=log.id,
            incident_id=log.incident_id,
            agent_name=log.agent_name,
            input_payload=log.input_payload,
            output_payload=log.output_payload,
            timestamp=log.timestamp,
        )
        for log in logs
    ]


@router.get(
    "/users/{user_id}/incidents",
    response_model=list[IncidentListItemOut],
    summary="Listar incidencias de un usuario",
)
def list_user_incidents(
    user_id: str,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[IncidentListItemOut]:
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
