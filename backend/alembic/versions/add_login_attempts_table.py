"""add login_attempts table for rate limiting

Revision ID: add_login_attempts_table
Revises: add_fulltext_search_index
Create Date: 2026-12-21 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_login_attempts_table'
down_revision: Union[str, None] = 'add_fulltext_search_index'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Создаём таблицу для отслеживания попыток входа
    op.create_table(
        'login_attempts',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('username', sa.String(100), nullable=False),
        sa.Column('client_ip', sa.String(45), nullable=False),
        sa.Column('attempt_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    # Индексы для быстрого поиска и удаления старых записей
    op.create_index('idx_login_attempts_username', 'login_attempts', ['username'])
    op.create_index('idx_login_attempts_created_at', 'login_attempts', ['created_at'])
    op.create_index('idx_login_attempts_username_ip_time', 'login_attempts',
                    ['username', 'client_ip', 'attempt_time'])


def downgrade() -> None:
    # Удаляем индексы
    op.drop_index('idx_login_attempts_username_ip_time', table_name='login_attempts')
    op.drop_index('idx_login_attempts_created_at', table_name='login_attempts')
    op.drop_index('idx_login_attempts_username', table_name='login_attempts')

    # Удаляем таблицу
    op.drop_table('login_attempts')
