from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from src.db.models import Order, Restaurant


def fetch_restaurant_features(db: Session, order_id: str) -> tuple[float, float]:
    order: Optional[Order] = db.get(Order, order_id)
    if order is None or order.restaurant_id is None:
        return 0.0, 0.0

    r: Optional[Restaurant] = db.get(Restaurant, order.restaurant_id)
    if r is None:
        return 0.0, 0.0

    return float(r.incident_rate_30d), float(r.operational_risk_index)


def calculate_operational_risk(*, incident_rate_30d: float, operational_risk_index: float) -> int:
    # Normalize roughly to 0-100 for MVP
    score = 50
    score += int(min(max(incident_rate_30d * 100, -50), 50))  # assumes rate 0..1
    score += int(min(max(operational_risk_index, -50), 50))  # assumes already centered-ish
    return max(0, min(100, score))
