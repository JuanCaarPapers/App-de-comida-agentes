from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from src.api.deps import get_current_user, get_db
from src.db.models import User
from src.db.repositories.users_repo import UsersRepo
from src.domain.schemas import UserOut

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
