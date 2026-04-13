from __future__ import annotations

from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, nullsfirst
from sqlalchemy.orm import Session

from src.api.deps import get_current_user, get_db
from src.db.models import Order, User
from src.db.repositories.users_repo import UsersRepo
from src.domain.schemas import OrderCreateIn, OrderOut, UserOut

router = APIRouter(prefix="/api/v1/users", tags=["users"])


@router.get(
    "/{user_id}",
    response_model=UserOut,
    summary="Obtener perfil de usuario",
    responses={403: {}, 404: {}},
)
def get_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    # Users can only view their own profile
    if current_user.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para ver este perfil",
        )

    repo = UsersRepo(db)
    user = repo.get_by_id(user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    return UserOut(
        user_id=user.user_id,
        email=user.email,
        role=user.role,
        account_status=user.account_status,
        lifetime_value=float(user.lifetime_value or 0.0),
        total_orders=int(user.total_orders or 0),
        total_claims=int(user.total_claims or 0),
        trust_score_current=user.trust_score_current,
        fraud_flag=bool(user.fraud_flag),
        created_at=user.created_at,
    )


@router.post(
    "/me/orders",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear pedido para el usuario autenticado",
)
def create_order(
    payload: OrderCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order_id = f"o_{uuid4().hex}"
    order = Order(
        order_id=order_id,
        user_id=current_user.user_id,
        restaurant_id=payload.restaurant_id,
        order_value=payload.order_value,
        status="delivered",
    )
    db.add(order)
    db.flush()
    return OrderOut(
        order_id=order.order_id,
        restaurant_id=order.restaurant_id,
        order_value=float(order.order_value),
        delivery_timestamp=order.delivery_timestamp,
        status=order.status,
    )


@router.get(
    "/{user_id}/orders",
    response_model=list[OrderOut],
    summary="Listar pedidos de un usuario",
    responses={403: {}},
)
def get_user_orders(
    user_id: str,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    if current_user.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para ver estos pedidos",
        )

    orders = db.scalars(
        select(Order)
        .where(Order.user_id == user_id)
        .order_by(nullsfirst(Order.delivery_timestamp.desc()))
        .limit(limit)
    ).all()

    return [
        OrderOut(
            order_id=o.order_id,
            restaurant_id=o.restaurant_id,
            order_value=float(o.order_value),
            delivery_timestamp=o.delivery_timestamp,
            status=o.status,
        )
        for o in orders
    ]
