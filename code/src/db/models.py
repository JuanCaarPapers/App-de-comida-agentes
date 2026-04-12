from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    account_status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    lifetime_value: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_orders: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_claims: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    trust_score_current: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    fraud_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Auth fields
    email: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True)
    hashed_password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="CLIENT", server_default="CLIENT")
    restaurant_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class Restaurant(Base):
    __tablename__ = "restaurants"

    restaurant_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    incident_rate_30d: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    avg_rating: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    operational_risk_index: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)


class Order(Base):
    __tablename__ = "orders"

    order_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), nullable=False)
    restaurant_id: Mapped[Optional[str]] = mapped_column(ForeignKey("restaurants.restaurant_id"), nullable=True)
    courier_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    order_value: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    delivery_timestamp: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    delivery_delay_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)

    user: Mapped[User] = relationship()
    restaurant: Mapped[Optional[Restaurant]] = relationship()


class Incident(Base):
    __tablename__ = "incidents"

    incident_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    order_id: Mapped[str] = mapped_column(String(64), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"), nullable=False)
    incident_type: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    health_risk_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="CREATED")

    run_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    user: Mapped[User] = relationship()


Index("ix_incidents_user_created_at", Incident.user_id, Incident.created_at.desc())
Index("ix_incidents_order_id", Incident.order_id)


class IncidentScore(Base):
    __tablename__ = "incident_scores"

    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.incident_id"), primary_key=True)

    user_trust_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    claim_confidence_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    operational_risk_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    final_trust_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    model_version: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    policy_version: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    decision_type: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    refund_amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    currency: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    justification: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    incident: Mapped[Incident] = relationship()


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.incident_id"), nullable=False)

    agent_name: Mapped[str] = mapped_column(String(64), nullable=False)
    input_payload: Mapped[str] = mapped_column(Text, nullable=False)  # JSON string
    output_payload: Mapped[str] = mapped_column(Text, nullable=False)  # JSON string

    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)


Index("ix_audit_logs_incident_timestamp", AuditLog.incident_id, AuditLog.timestamp)
