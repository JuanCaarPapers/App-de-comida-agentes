from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from sqlalchemy.orm import Session

from src.tools.resolution_tools import ResolutionDecision, calculate_final_score, determine_resolution


@dataclass(frozen=True)
class ResolutionResult:
    final_trust_score: int
    decision: ResolutionDecision


class ResolutionAgent:
    name = "resolution"

    def run(
        self,
        *,
        db: Session,
        claim_confidence_score: int,
        user_trust_score: int,
        operational_risk_score: int,
        order_value: float,
        currency: str = "EUR",
    ) -> ResolutionResult:
        final_score = calculate_final_score(
            claim_confidence=claim_confidence_score,
            user_trust=user_trust_score,
            operational_risk=operational_risk_score,
        )
        decision = determine_resolution(final_score=final_score, order_value=order_value, currency=currency)
        return ResolutionResult(final_trust_score=final_score, decision=decision)
