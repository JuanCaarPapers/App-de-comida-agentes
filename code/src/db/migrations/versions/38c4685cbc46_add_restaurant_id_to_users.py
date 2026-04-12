"""add_restaurant_id_to_users

Revision ID: 38c4685cbc46
Revises: 18f40b05b025
Create Date: 2026-04-12 23:04:10.992802

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '38c4685cbc46'
down_revision: Union[str, Sequence[str], None] = '18f40b05b025'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('restaurant_id', sa.String(length=64), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'restaurant_id')
