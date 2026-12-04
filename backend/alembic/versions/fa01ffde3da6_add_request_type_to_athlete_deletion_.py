"""add_request_type_to_athlete_deletion_requests

Revision ID: fa01ffde3da6
Revises: 0f9f6c8a7304
Create Date: 2026-11-22 20:58:41.696281

"""
from alembic import op
import sqlalchemy as sa


revision = 'fa01ffde3da6'
down_revision = '0f9f6c8a7304'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('athlete_deletion_requests', sa.Column('request_type', sa.String(20), nullable=False, server_default='archive'))


def downgrade() -> None:
    op.drop_column('athlete_deletion_requests', 'request_type')
