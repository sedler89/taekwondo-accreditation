"""add fulltext search index for athlete_versions

Revision ID: add_fulltext_search_index
Revises: add_indexes_for_performance
Create Date: 2026-12-21 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_fulltext_search_index'
down_revision: Union[str, None] = 'add_indexes_for_performance'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Добавляем полнотекстовый индекс для поиска по имени/фамилии
    # Использует PostgreSQL GIN индекс с russian локализацией
    # Проверяем что индекса ещё нет (может быть уже создан)
    op.execute("""
        CREATE INDEX IF NOT EXISTS idx_athlete_version_fulltext
        ON athlete_versions
        USING GIN (to_tsvector('russian',
            COALESCE(last_name, '') || ' ' ||
            COALESCE(first_name, '') || ' ' ||
            COALESCE(middle_name, '')
        ))
    """)


def downgrade() -> None:
    # Удаляем полнотекстовый индекс при откате
    op.drop_index('idx_athlete_version_fulltext', table_name='athlete_versions', if_exists=True)
