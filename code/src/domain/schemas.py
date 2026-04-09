from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from src.domain.enums import IncidentStatus


class ApiError(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    error: ApiError


class AttachmentIn(BaseModel):
    type: str
    url: str


class IncidentCreateIn(BaseModel):
    user_id: str
    order_id: str
    incident_type: str
    description: str
    attachments: list[AttachmentIn] = Field(default_factory=list)


class IncidentCreateOut(BaseModel):
    incident_id: str
    status: IncidentStatus
    health_risk_flag: bool
    created_at: datetime


class IncidentRunOut(BaseModel):
    incident_id: str
    run_id: str
    status: IncidentStatus


class IncidentStatusOut(BaseModel):
    incident_id: str
    run_id: Optional[str] = None
    status: IncidentStatus
    progress: Optional[str] = None
    updated_at: datetime


class ScoresOut(BaseModel):
    user_trust_score: Optional[int] = None
    claim_confidence_score: Optional[int] = None
    operational_risk_score: Optional[int] = None
    final_trust_score: Optional[int] = None
    model_version: Optional[str] = None
    policy_version: Optional[str] = None


class DecisionOut(BaseModel):
    type: str
    refund_amount: Optional[float] = None
    currency: Optional[str] = None
    justification: str


class ExplanationOut(BaseModel):
    agent: str
    text: str


class IncidentResultOut(BaseModel):
    incident_id: str
    status: IncidentStatus
    scores: ScoresOut
    decision: Optional[DecisionOut] = None
    explanations: list[ExplanationOut] = Field(default_factory=list)


class IncidentListItemOut(BaseModel):
    incident_id: str
    order_id: str
    incident_type: str
    status: IncidentStatus
    created_at: datetime
