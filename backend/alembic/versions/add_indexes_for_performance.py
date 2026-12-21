"""add indexes for performance optimization

Revision ID: add_indexes_for_performance
Revises: 0f316c384c6d, 4a173739182d
Create Date: 2026-12-20 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_indexes_for_performance'
down_revision: Union[str, Sequence[str], None] = ('0f316c384c6d', '4a173739182d')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Индекс на athlete.created_by_id для быстрого поиска спортсменов по тренеру
    op.create_index(
        'ix_athlete_created_by_id',
        'athletes',
        ['created_by_id'],
        if_not_exists=True
    )

    # Composite индекс на (athlete_version.athlete_id, version_number) для быстрого поиска версий
    op.create_index(
        'ix_athlete_version_athlete_id_version_number',
        'athlete_versions',
        ['athlete_id', 'version_number'],
        if_not_exists=True
    )

    # Composite индекс на (notification.user_id, is_read) для быстрого поиска непрочитанных уведомлений
    op.create_index(
        'ix_notification_user_id_is_read',
        'notifications',
        ['user_id', 'is_read'],
        if_not_exists=True
    )


def downgrade() -> None:
    # Удаляем индексы при откате
    op.drop_index('ix_notification_user_id_is_read', table_name='notifications', if_exists=True)
    op.drop_index('ix_athlete_version_athlete_id_version_number', table_name='athlete_versions', if_exists=True)
    op.drop_index('ix_athlete_created_by_id', table_name='athletes', if_exists=True)
