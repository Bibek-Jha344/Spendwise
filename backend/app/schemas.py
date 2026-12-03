from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator


Password = Annotated[str, StringConstraints(min_length=8, max_length=72)]
Category = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class Credentials(BaseModel):
    email: EmailStr
    password: Password

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes")
        return value


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class ExpenseCreate(BaseModel):
    merchant: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    category: Category
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    expense_date: date
    payment_method: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] = "Cash"


class ExpenseUpdate(BaseModel):
    merchant: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None = None
    category: Category | None = None
    amount: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    expense_date: date | None = None
    payment_method: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None


class ExpenseRead(ExpenseCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime


class ExpensePage(BaseModel):
    items: list[ExpenseRead]
    total: int
    skip: int
    limit: int


class BudgetCreate(BaseModel):
    category: Category
    monthly_limit: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class BudgetUpdate(BaseModel):
    category: Category | None = None
    monthly_limit: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)


class BudgetRead(BudgetCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int


class FinancialSettingsUpdate(BaseModel):
    monthly_income: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    current_balance: Decimal | None = Field(default=None, max_digits=12, decimal_places=2)


class FinancialSettingsRead(BaseModel):
    monthly_income: Decimal
    current_balance: Decimal
