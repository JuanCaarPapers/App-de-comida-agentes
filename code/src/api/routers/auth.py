from __future__ import annotations

from datetime import datetime
from uuid import uuid4

import bcrypt as _bcrypt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from src.api.deps import create_access_token, get_db
from src.db.models import User
from src.domain.schemas import RegisterIn, RegisterOut, TokenOut

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _hash_password(password: str) -> str:
    return _bcrypt.hashpw(password.encode(), _bcrypt.gensalt()).decode()


def _verify_password(plain: str, hashed: str) -> bool:
    return _bcrypt.checkpw(plain.encode(), hashed.encode())


@router.post(
    "/register",
    response_model=RegisterOut,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar nuevo usuario",
)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> RegisterOut:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email ya registrado",
        )

    user_id = f"u_{uuid4().hex}"
    user = User(
        user_id=user_id,
        email=payload.email.strip().lower(),
        hashed_password=_hash_password(payload.password),
        role=payload.role.value,
        account_status="active",
        created_at=datetime.utcnow(),
        restaurant_id=payload.restaurant_id,
    )
    db.add(user)
    try:
        db.flush()  # fuerza validación de constraints antes del commit final
    except IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Error al registrar usuario (posible email duplicado o datos inválidos)",
        )

    return RegisterOut(user_id=user_id, email=user.email, role=payload.role)


@router.post(
    "/token",
    response_model=TokenOut,
    summary="Obtener token JWT (login)",
)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
) -> TokenOut:
    user = db.scalar(select(User).where(User.email == form_data.username))
    if user is None or not _verify_password(form_data.password, user.hashed_password or ""):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token(user_id=user.user_id, role=user.role)
    return TokenOut(
        access_token=token,
        token_type="bearer",
        user_id=user.user_id,
        role=user.role,
        restaurant_id=user.restaurant_id,
    )
