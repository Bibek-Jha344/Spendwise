from alembic import op
from sqlalchemy import Column, Numeric, inspect, text

from app import models
from app.database import Base

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind, checkfirst=True)
    user_columns = {column["name"] for column in inspect(bind).get_columns("users")}
    if "monthly_income" not in user_columns:
        op.add_column(
            "users",
            Column("monthly_income", Numeric(12, 2), nullable=False, server_default=text("0.00")),
        )
    if "current_balance" not in user_columns:
        op.add_column(
            "users",
            Column("current_balance", Numeric(12, 2), nullable=False, server_default=text("0.00")),
        )


def downgrade():
    user_columns = {column["name"] for column in inspect(op.get_bind()).get_columns("users")}
    if "current_balance" in user_columns:
        op.drop_column("users", "current_balance")
    if "monthly_income" in user_columns:
        op.drop_column("users", "monthly_income")
