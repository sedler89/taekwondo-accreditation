"""Add coach profile fields to users table

Revision ID: e8d9a4f5b1c2
Revises: 1c76e8cc8e3c
Create Date: 2026-11-27 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'e8d9a4f5b1c2'
down_revision = '1c76e8cc8e3c'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('birth_date', sa.Date(), nullable=True))
    op.add_column('users', sa.Column('gender', sa.String(20), nullable=True))
    op.add_column('users', sa.Column('belt', sa.String(50), nullable=True))
    op.add_column('users', sa.Column('sport_rank', sa.String(100), nullable=True))
    op.add_column('users', sa.Column('description', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'description')
    op.drop_column('users', 'sport_rank')
    op.drop_column('users', 'belt')
    op.drop_column('users', 'gender')
    op.drop_column('users', 'birth_date')
