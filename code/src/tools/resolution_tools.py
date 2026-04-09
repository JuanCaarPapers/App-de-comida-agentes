from __future__ import annotations

from dataclasses import dataclass
from typing import Optional


def calculate_final_score(*, claim_confidence: int, user_trust: int, operational_risk: int) -> int:
    final_score = 0.4 * claim_confidence + 0.3 * user_trust + 0.3 * operational_risk
    return int(max(0, min(100, round(final_score))))


@dataclass(frozen=True)
class ResolutionDecision:
    type: str
    refund_amount: Optional[float]
    currency: Optional[str]
    justification: str


def determine_resolution(*, final_score: int, order_value: float, currency: str = "EUR") -> ResolutionDecision:
    if final_score >= 80:
        return ResolutionDecision(
            type="total_refund",
            refund_amount=float(order_value),
            currency=currency,
            justification="Score alto: se concede reembolso total.",
        )
    if final_score >= 60:
        return ResolutionDecision(
            type="partial_refund",
            refund_amount=float(order_value) * 0.5,
            currency=currency,
            justification="Score medio-alto: se concede reembolso parcial.",
        )
    if final_score >= 40:
        return ResolutionDecision(
            type="escalate",
            refund_amount=None,
            currency=None,
            justification="Score medio: se requiere escalado a soporte.",
        )
    return ResolutionDecision(
        type="manual_review",
        refund_amount=None,
        currency=None,
        justification="Score bajo: revisión manual requerida.",
    )
