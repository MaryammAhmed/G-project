"""add is_admin to users

Revision ID: 71010ca0ed32
Revises: a41c7d52b9e0
Create Date: 2026-10-21 14:03:53.420249

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '71010ca0ed32'
down_revision: Union[str, Sequence[str], None] = 'a41c7d52b9e0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # user_progress is already created by a41c7d52b9e0; creating it again made a fresh database fail.
    # These columns were first added by hand, so no migration had them.
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_code_hash VARCHAR")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false")
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_users_email'), table_name='users')
    for column in ("is_admin", "otp_expires_at", "otp_code_hash", "email"):
        op.drop_column("users", column)
