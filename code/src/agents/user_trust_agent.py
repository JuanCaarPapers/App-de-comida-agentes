from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy.orm import Session

from src.db.models import User
from src.tools.user_tools import calculate_user_trust_score, fetch_user


@dataclass(frozen=True)
class UserTrustResult:
    user_trust_score: int


class UserTrustAgent:
    name = "user_trust"

    def run(self, *, db: Session, user_id: str) -> UserTrustResult:
        user = fetch_user(db, user_id)
        if user is None:
            # MVP fallback: neutral-ish trust for unknown users
            return UserTrustResult(user_trust_score=50)

        score = calculate_user_trust_score(
            total_orders=int(user.total_orders or 0),
            total_claims=int(user.total_claims or 0),
            lifetime_value=float(user.lifetime_value or 0.0),
            account_created_at=user.created_at if isinstance(user.created_at, datetime) else datetime.utcnow(),
            fraud_flag=bool(user.fraud_flag),
        )
        # persist user current trust
        user.trust_score_current = score
        return UserTrustResult(user_trust_score=score)
