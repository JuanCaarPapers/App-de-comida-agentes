from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.db.models import Incident, User


def fetch_user(db: Session, user_id: str) -> Optional[User]:
    return db.get(User, user_id)


def fetch_user_claim_stats(db: Session, user_id: str) -> tuple[int, int]:
    """
    Returns:
      total_claims, valid_claims (MVP: treat COMPLETED as valid for ratio approximation)
    """
    total_claims = db.scalar(select(func.count()).select_from(Incident).where(Incident.user_id == user_id)) or 0
    valid_claims = (
        db.scalar(
            select(func.count())
            .select_from(Incident)
            .where(Incident.user_id == user_id, Incident.status == "COMPLETED")
        )
        or 0
    )
    return int(total_claims), int(valid_claims)


def calculate_user_trust_score(
    *,
    total_orders: int,
    total_claims: int,
    lifetime_value: float,
    account_created_at: datetime,
    fraud_flag: bool,
) -> int:
    """
    Deterministic MVP score 0-100.
    """
    if fraud_flag:
        return 0

    score = 50
    score += min(total_orders // 10, 20)  # up to +20
    score -= min(total_claims * 5, 25)  # down to -25
    score += min(int(lifetime_value // 50), 15)  # up to +15

    account_age_days = max(0, (datetime.utcnow() - account_created_at).days)
    score += min(account_age_days // 60, 15)  # up to +15

    return max(0, min(100, score))
