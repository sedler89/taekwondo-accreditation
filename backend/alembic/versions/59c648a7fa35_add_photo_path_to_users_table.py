"""Add photo_path to users table

Revision ID: 59c648a7fa35
Revises: f6431c75dae7
Create Date: 2026-11-21 21:03:53.768590

"""
from alembic import op
import sqlalchemy as sa


revision = '59c648a7fa35'
down_revision = 'f6431c75dae7'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('photo_path', sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'photo_path')
