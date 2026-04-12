from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from src.api.deps import get_current_user, get_db
from src.db.models import Incident, IncidentScore, Order, User
from src.domain.schemas import IncidentSummaryOut, RestaurantOrderOut

router = APIRouter(prefix="/api/v1/restaurant", tags=["restaurant"])


@router.get(
    "/orders",
    response_model=list[RestaurantOrderOut],
    summary="Listar pedidos del restaurante con sus incidencias",
    responses={403: {}, 400: {}},
)
def get_restaurant_orders(
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RestaurantOrderOut]:
    if current_user.role != "RESTAURANT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los usuarios con rol RESTAURANT pueden acceder a este panel",
        )
    if not current_user.restaurant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este usuario no tiene un restaurante asociado",
        )

    orders = db.scalars(
        select(Order)
        .where(Order.restaurant_id == current_user.restaurant_id)
        .order_by(Order.delivery_timestamp.desc())
        .limit(limit)
    ).all()

    result: list[RestaurantOrderOut] = []
    for order in orders:
        incidents = db.scalars(
            select(Incident).where(Incident.order_id == order.order_id)
        ).all()

        incident_summaries: list[IncidentSummaryOut] = []
        for incident in incidents:
            score = db.scalar(
                select(IncidentScore).where(IncidentScore.incident_id == incident.incident_id)
            )
            incident_summaries.append(
                IncidentSummaryOut(
                    incident_id=incident.incident_id,
                    incident_type=incident.incident_type,
                    status=incident.status,
                    created_at=incident.created_at,
                    decision_type=score.decision_type if score else None,
                    refund_amount=score.refund_amount if score else None,
                    justification=score.justification if score else None,
                )
            )

        result.append(
            RestaurantOrderOut(
                order_id=order.order_id,
                user_id=order.user_id,
                order_value=float(order.order_value),
                delivery_timestamp=order.delivery_timestamp,
                status=order.status,
                incidents=incident_summaries,
            )
        )

    return result
