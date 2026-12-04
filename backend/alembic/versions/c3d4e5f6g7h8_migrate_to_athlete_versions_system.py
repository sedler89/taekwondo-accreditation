"""Migrate to athlete versions system

Revision ID: c3d4e5f6g7h8
Revises: b2c3d4e5f6g7
Create Date: 2026-11-13 00:30:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'c3d4e5f6g7h8'
down_revision = 'b2c3d4e5f6g7'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Создаём таблицу версий
    op.create_table(
        'athlete_versions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('athlete_id', sa.Integer(), nullable=False),
        sa.Column('version_number', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='draft'),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('middle_name', sa.String(length=100), nullable=True),
        sa.Column('birth_date', sa.Date(), nullable=False),
        sa.Column('gender', sa.String(length=20), nullable=False),
        sa.Column('sport_rank', sa.String(length=100), nullable=True),
        sa.Column('belt', sa.String(length=50), nullable=False),
        sa.Column('photo_path', sa.String(length=500), nullable=False),
        sa.Column('moderation_comment', sa.Text(), nullable=True),
        sa.Column('moderated_by_id', sa.Integer(), nullable=True),
        sa.Column('moderated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['athlete_id'], ['athletes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['moderated_by_id'], ['users.id']),
    )
    op.create_index(op.f('ix_athlete_versions_id'), 'athlete_versions', ['id'], unique=False)

    # Мигрируем существующие данные спортсменов в версии
    op.execute("""
        INSERT INTO athlete_versions (
            athlete_id, version_number, status,
            last_name, first_name, middle_name,
            birth_date, gender, sport_rank, belt, photo_path
        )
        SELECT
            id, 1, 'approved',
            last_name, first_name, middle_name,
            birth_date, gender, sport_rank, belt, photo_path
        FROM athletes
    """)

    # Добавляем created_by_id в athletes
    op.add_column('athletes', sa.Column('created_by_id', sa.Integer(), nullable=True))
    op.execute("UPDATE athletes SET created_by_id = 1 WHERE created_by_id IS NULL")
    op.alter_column('athletes', 'created_by_id', nullable=False)
    op.create_foreign_key('athletes_created_by_id_fkey', 'athletes', 'users', ['created_by_id'], ['id'])

    # Добавляем current_version_id
    op.add_column('athletes', sa.Column('current_version_id', sa.Integer(), nullable=True))
    op.execute("""
        UPDATE athletes a
        SET current_version_id = (
            SELECT id FROM athlete_versions v
            WHERE v.athlete_id = a.id AND v.version_number = 1
            LIMIT 1
        )
    """)

    # Удаляем старые поля из athletes
    op.drop_column('athletes', 'last_name')
    op.drop_column('athletes', 'first_name')
    op.drop_column('athletes', 'middle_name')
    op.drop_column('athletes', 'birth_date')
    op.drop_column('athletes', 'gender')
    op.drop_column('athletes', 'sport_rank')
    op.drop_column('athletes', 'belt')
    op.drop_column('athletes', 'photo_path')

    # Обновляем competition_results: меняем athlete_id на version_id
    op.add_column('competition_results', sa.Column('version_id', sa.Integer(), nullable=True))
    op.execute("""
        UPDATE competition_results cr
        SET version_id = (
            SELECT id FROM athlete_versions v
            WHERE v.athlete_id = cr.athlete_id AND v.version_number = 1
            LIMIT 1
        )
    """)
    op.alter_column('competition_results', 'version_id', nullable=False)
    op.create_foreign_key('competition_results_version_id_fkey', 'competition_results', 'athlete_versions', ['version_id'], ['id'], ondelete='CASCADE')
    op.drop_constraint('competition_results_athlete_id_fkey', 'competition_results', type_='foreignkey')
    op.drop_column('competition_results', 'athlete_id')


def downgrade() -> None:
    # Откат сложный, не реализован для безопасности данных
    pass
