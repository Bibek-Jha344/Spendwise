from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import current_user
from app.models import Expense, User

router = APIRouter(prefix="/analytics", tags=["analytics"])


def money(value: Decimal | int | None) -> str:
    return f"{Decimal(value or 0):.2f}"


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(current_user)):
    today = date.today()
    if db.get_bind().dialect.name == "sqlite":
        month_key = func.strftime("%Y-%m", Expense.expense_date)
        current_year = func.strftime("%Y", Expense.expense_date) == str(today.year)
        current_month = func.strftime("%m", Expense.expense_date) == f"{today.month:02}"
    else:
        month_key = func.date_format(Expense.expense_date, "%Y-%m")
        current_year = func.year(Expense.expense_date) == today.year
        current_month = func.month(Expense.expense_date) == today.month
    monthly_rows = db.execute(
        select(month_key.label("month"), func.sum(Expense.amount).label("total"))
        .where(Expense.user_id == user.id)
        .group_by(month_key)
        .order_by(month_key.desc())
        .limit(12)
    ).all()
    transaction_count = db.scalar(
        select(func.count(Expense.id)).where(Expense.user_id == user.id)
    ) or 0
    category_rows = db.execute(
        select(Expense.category, func.sum(Expense.amount).label("total"))
        .where(
            Expense.user_id == user.id,
            current_year,
            current_month,
        )
        .group_by(Expense.category)
        .order_by(func.sum(Expense.amount).desc())
    ).all()
    month_total = sum((row.total for row in category_rows), start=Decimal("0.00"))
    monthly_income = user.monthly_income or Decimal("0.00")
    current_balance = user.current_balance or Decimal("0.00")
    savings_rate = (
        float((monthly_income - month_total) / monthly_income * 100)
        if monthly_income > 0
        else None
    )
    return {
        "month": today.strftime("%Y-%m"),
        "monthly_totals": [{"month": row.month, "total": money(row.total)} for row in reversed(monthly_rows)],
        "category_totals": [{"category": row.category, "total": money(row.total)} for row in category_rows],
        "current_month_total": money(month_total),
        "monthly_income": money(monthly_income),
        "current_balance": money(current_balance),
        "savings_rate": savings_rate,
        "transaction_count": transaction_count,
    }
