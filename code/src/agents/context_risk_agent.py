from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from src.tools.risk_tools import calculate_operational_risk, fetch_restaurant_features


@dataclass(frozen=True)
class ContextRiskResult:
    operational_risk_score: int


class ContextRiskAgent:
    name = "context_risk"

    def run(self, *, db: Session, order_id: str) -> ContextRiskResult:
        incident_rate_30d, operational_risk_index = fetch_restaurant_features(db, order_id)
        score = calculate_operational_risk(
            incident_rate_30d=incident_rate_30d,
            operational_risk_index=operational_risk_index,
        )
        return ContextRiskResult(operational_risk_score=score)
