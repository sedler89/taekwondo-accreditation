"""add accreditation_event table for action logging

Revision ID: 4a173739182d
Revises: 2dd215c0efb5
Create Date: 2026-12-19 16:52:34.850136

"""
from alembic import op
import sqlalchemy as sa


revision = '4a173739182d'
down_revision = '2dd215c0efb5'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'accreditation_event',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('accreditation_id', sa.Integer(), nullable=False),
        sa.Column('action_type', sa.String(50), nullable=False),
        sa.Column('action_date', sa.Date(), nullable=False),
        sa.Column('valid_from', sa.Date(), nullable=False),
        sa.Column('valid_until', sa.Date(), nullable=True),
        sa.Column('document_number', sa.String(255), nullable=True),
        sa.Column('comment', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['accreditation_id'], ['accreditation_history.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_accreditation_event_accreditation_id'), 'accreditation_event', ['accreditation_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_accreditation_event_accreditation_id'), table_name='accreditation_event')
    op.drop_table('accreditation_event')
