from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import current_user
from app.models import User
from app.schemas import FinancialSettingsRead, FinancialSettingsUpdate

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/financials", response_model=FinancialSettingsRead)
def get_financial_settings(user: User = Depends(current_user)):
    return user


@router.patch("/financials", response_model=FinancialSettingsRead)
def update_financial_settings(
    payload: FinancialSettingsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one financial setting is required")
    for key, value in changes.items():
        if value is not None:
            setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user
