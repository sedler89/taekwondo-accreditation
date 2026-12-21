"""make plain_password nullable

Revision ID: make_plain_password_nullable
Revises: 2dd215c0efb5
Create Date: 2026-12-19 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'make_plain_password_nullable'
down_revision: Union[str, None] = '2dd215c0efb5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Делаем plain_password nullable для возможности восстановления без паролей
    op.alter_column('users', 'plain_password',
               existing_type=sa.String(length=255),
               nullable=True)


def downgrade() -> None:
    # Возвращаем обратно в NOT NULL
    op.alter_column('users', 'plain_password',
               existing_type=sa.String(length=255),
               nullable=False)
