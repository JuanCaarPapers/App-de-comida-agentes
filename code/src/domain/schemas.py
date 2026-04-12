from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from src.domain.enums import IncidentStatus, UserRole


# ── Error ────────────────────────────────────────────────────────────────────

class ApiError(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    error: ApiError


# ── Auth ─────────────────────────────────────────────────────────────────────

class RegisterIn(BaseModel):
    email: str
    password: str
    role: UserRole = UserRole.CLIENT


class RegisterOut(BaseModel):
    user_id: str
    email: str
    role: UserRole


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str


# ── Users ─────────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    user_id: str
    email: Optional[str]
    role: str
    account_status: Optional[str]
    lifetime_value: float
    total_orders: int
    total_claims: int
    trust_score_current: Optional[int]
    fraud_flag: bool
    created_at: datetime


# ── Orders ───────────────────────────────────────────────────────────────────

class OrderCreateIn(BaseModel):
    restaurant_id: Optional[str] = None
    order_value: float


class OrderOut(BaseModel):
    order_id: str
    restaurant_id: Optional[str]
    order_value: float
    delivery_timestamp: Optional[datetime]
    status: Optional[str]


# ── Incidents ─────────────────────────────────────────────────────────────────

class AttachmentIn(BaseModel):
    type: str
    url: str


class IncidentCreateIn(BaseModel):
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


# ── Audit ─────────────────────────────────────────────────────────────────────

class AuditLogOut(BaseModel):
    id: int
    incident_id: str
    agent_name: str
    input_payload: str
    output_payload: str
    timestamp: datetime
