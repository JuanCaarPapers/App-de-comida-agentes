"""add auth fields to users

Revision ID: a2f3c9e1b847
Revises: 1c43ce78a28c
Create Date: 2026-04-10 00:00:00.000000

"""
from __future__ import annotations

from typing import Union

import sqlalchemy as sa
from alembic import op

revision: str = "a2f3c9e1b847"
down_revision: Union[str, None] = "1c43ce78a28c"
branch_labels: Union[str, None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("email", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("hashed_password", sa.String(255), nullable=True))
    op.add_column(
        "users",
        sa.Column("role", sa.String(32), nullable=False, server_default="CLIENT"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_users_email", table_name="users")
    op.drop_column("users", "role")
    op.drop_column("users", "hashed_password")
    op.drop_column("users", "email")
