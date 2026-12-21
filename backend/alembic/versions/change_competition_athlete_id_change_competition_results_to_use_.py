"""change competition_results to use athlete_id

Revision ID: change_competition_athlete_id
Revises: make_plain_password_nullable
Create Date: 2026-12-19 23:46:47.283062

"""
from alembic import op
import sqlalchemy as sa


revision = 'change_competition_athlete_id'
down_revision = 'make_plain_password_nullable'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Добавляем athlete_id как nullable сначала
    op.add_column('competition_results', sa.Column('athlete_id', sa.Integer(), nullable=True))

    # Заполняем athlete_id из athlete_versions через version_id
    op.execute("""
        UPDATE competition_results cr
        SET athlete_id = av.athlete_id
        FROM athlete_versions av
        WHERE cr.version_id = av.id
    """)

    # Делаем athlete_id NOT NULL
    op.alter_column('competition_results', 'athlete_id', nullable=False)

    # Создаём индекс
    op.create_index(op.f('ix_competition_results_athlete_id'), 'competition_results', ['athlete_id'], unique=False)

    # Удаляем старый foreign key
    op.drop_constraint(op.f('competition_results_version_id_fkey'), 'competition_results', type_='foreignkey')

    # Создаём новый foreign key
    op.create_foreign_key(None, 'competition_results', 'athletes', ['athlete_id'], ['id'])

    # Удаляем старую колонку version_id
    op.drop_column('competition_results', 'version_id')


def downgrade() -> None:
    # Возвращаем version_id
    op.add_column('competition_results', sa.Column('version_id', sa.INTEGER(), autoincrement=False, nullable=False))

    # Удаляем foreign key на athletes
    op.drop_constraint(None, 'competition_results', type_='foreignkey')

    # Создаём foreign key на athlete_versions (заглушка - нужно будет заполнить вручную)
    op.create_foreign_key(op.f('competition_results_version_id_fkey'), 'competition_results', 'athlete_versions', ['version_id'], ['id'])

    # Удаляем индекс и колонку athlete_id
    op.drop_index(op.f('ix_competition_results_athlete_id'), table_name='competition_results')
    op.drop_column('competition_results', 'athlete_id')
