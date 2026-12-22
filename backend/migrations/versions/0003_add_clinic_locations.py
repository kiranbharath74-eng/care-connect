"""Add clinic_locations table and appointment hospital address columns

Revision ID: 0003_add_clinic_locations
Revises: 0002_add_payments
Create Date: 2026-12-22
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0003_add_clinic_locations"
down_revision: Union[str, None] = "0002_add_payments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "clinic_locations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("state", sa.String(100), nullable=False),
        sa.Column("pincode", sa.String(12), nullable=False),
        sa.Column("landmark", sa.String(200), nullable=True),
        sa.Column("phone", sa.String(25), nullable=False),
        sa.Column("timings", sa.String(120), nullable=False, server_default="Mon - Sat, 09:00 AM - 06:00 PM"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_clinic_locations_id", "clinic_locations", ["id"])
    op.create_index("ix_clinic_locations_name", "clinic_locations", ["name"], unique=True)
    op.create_index("ix_clinic_locations_city", "clinic_locations", ["city"])
    op.create_index("ix_clinic_locations_state", "clinic_locations", ["state"])

    with op.batch_alter_table("appointments") as batch_op:
        batch_op.add_column(sa.Column("clinic_location_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("clinic_name", sa.String(200), nullable=True))
        batch_op.add_column(sa.Column("clinic_address", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("clinic_city", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("clinic_state", sa.String(100), nullable=True))
        batch_op.add_column(sa.Column("clinic_pincode", sa.String(12), nullable=True))

    op.create_index("ix_appointments_clinic_location_id", "appointments", ["clinic_location_id"])


def downgrade() -> None:
    op.drop_index("ix_appointments_clinic_location_id", table_name="appointments")
    with op.batch_alter_table("appointments") as batch_op:
        batch_op.drop_column("clinic_pincode")
        batch_op.drop_column("clinic_state")
        batch_op.drop_column("clinic_city")
        batch_op.drop_column("clinic_address")
        batch_op.drop_column("clinic_name")
        batch_op.drop_column("clinic_location_id")

    op.drop_table("clinic_locations")
