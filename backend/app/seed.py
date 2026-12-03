from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Budget, Expense, User
from app.security import hash_password

with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == "demo@example.com"))
    if user is None:
        user = User(
            email="demo@example.com",
            password_hash=hash_password("SpendWiseDemo!"),
            monthly_income=Decimal("5400.00"),
            current_balance=Decimal("12840.50"),
        )
        db.add(user)
        db.flush()
    if not db.scalar(select(Expense.id).where(Expense.user_id == user.id).limit(1)):
        today = date.today()
        samples = [
            ("Whole Foods Market", "Food & Drink", "86.42", today - timedelta(days=1)),
            ("Uber", "Transport", "24.50", today - timedelta(days=2)),
            ("Netflix", "Entertainment", "15.99", today - timedelta(days=3)),
            ("Target", "Shopping", "124.80", today - timedelta(days=5)),
        ]
        db.add_all(
            Expense(user_id=user.id, merchant=merchant, category=category, amount=Decimal(amount), expense_date=day)
            for merchant, category, amount, day in samples
        )
    if not db.scalar(select(Budget.id).where(Budget.user_id == user.id).limit(1)):
        db.add_all(
            Budget(user_id=user.id, category=category, monthly_limit=Decimal(limit))
            for category, limit in [("Food & Drink", "800.00"), ("Shopping", "500.00"), ("Transport", "450.00"), ("Bills", "700.00")]
        )
    db.commit()
