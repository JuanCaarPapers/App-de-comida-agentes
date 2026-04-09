from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from src.tools.claim_tools import calculate_claim_confidence, detect_health_risk


@dataclass(frozen=True)
class ClaimAnalysisResult:
    health_risk_flag: bool
    claim_confidence_score: int


class ClaimAnalysisAgent:
    name = "claim_analysis"

    def run(self, *, db: Session, description: str) -> ClaimAnalysisResult:
        health = detect_health_risk(description)
        confidence = calculate_claim_confidence(description)
        return ClaimAnalysisResult(health_risk_flag=health, claim_confidence_score=confidence)
