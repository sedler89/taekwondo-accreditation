"""Add is_archived field to athletes table

Revision ID: 0f9f6c8a7304
Revises: 59c648a7fa35
Create Date: 2026-11-21 21:53:56.051521

"""
from alembic import op
import sqlalchemy as sa


revision = '0f9f6c8a7304'
down_revision = '59c648a7fa35'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('athletes', sa.Column('is_archived', sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column('athletes', 'is_archived')
