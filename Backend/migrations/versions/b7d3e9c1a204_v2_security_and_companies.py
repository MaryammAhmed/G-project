"""V2: columns the models already used but no migration added, and company accounts

Revision ID: b7d3e9c1a204
Revises: f5a2b3c4d5e6
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b7d3e9c1a204"
down_revision: Union[str, Sequence[str], None] = "f5a2b3c4d5e6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # IF NOT EXISTS: some databases got these by hand.
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_otp_attempts INTEGER NOT NULL DEFAULT 0")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS practice_otp_hash VARCHAR")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS practice_otp_expires_at TIMESTAMP")
    op.create_table(
        "organisations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("join_code", sa.String(16), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    op.add_column("users", sa.Column("org_id", sa.Integer(), sa.ForeignKey("organisations.id", ondelete="SET NULL", name="fk_users_org_id"), nullable=True))
    op.add_column("users", sa.Column("org_role", sa.String(10), nullable=True))
    op.add_column("users", sa.Column("department", sa.String(60), nullable=True))
    op.create_index("ix_users_org_id", "users", ["org_id"])


def downgrade() -> None:
    op.drop_index("ix_users_org_id", table_name="users")
    op.drop_column("users", "department")
    op.drop_column("users", "org_role")
    op.drop_column("users", "org_id")
    op.drop_table("organisations")
    op.drop_column("users", "practice_otp_expires_at")
    op.drop_column("users", "practice_otp_hash")
    op.drop_column("users", "reset_otp_attempts")
