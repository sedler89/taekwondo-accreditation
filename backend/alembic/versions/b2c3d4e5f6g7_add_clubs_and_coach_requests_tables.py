"""Add clubs and coach requests tables

Revision ID: b2c3d4e5f6g7
Revises: a1b2c3d4e5f6
Create Date: 2026-11-13 00:10:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'b2c3d4e5f6g7'
down_revision = 'a1b2c3d4e5f6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'clubs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(length=200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_clubs_id'), 'clubs', ['id'], unique=False)

    op.add_column('users', sa.Column('club_id', sa.Integer(), nullable=True))
    op.create_foreign_key('users_club_id_fkey', 'users', 'clubs', ['club_id'], ['id'])

    op.create_table(
        'coach_requests',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('club_id', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='pending'),
        sa.Column('message', sa.Text(), nullable=True),
        sa.Column('admin_comment', sa.Text(), nullable=True),
        sa.Column('reviewed_by_id', sa.Integer(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['club_id'], ['clubs.id']),
        sa.ForeignKeyConstraint(['reviewed_by_id'], ['users.id']),
    )
    op.create_index(op.f('ix_coach_requests_id'), 'coach_requests', ['id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_coach_requests_id'), table_name='coach_requests')
    op.drop_table('coach_requests')
    op.drop_constraint('users_club_id_fkey', 'users', type_='foreignkey')
    op.drop_column('users', 'club_id')
    op.drop_index(op.f('ix_clubs_id'), table_name='clubs')
    op.drop_table('clubs')
