from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Dict, Any

from database import get_db
import models
import schemas

router = APIRouter(prefix="/settings", tags=["Settings"])


@router.get("", response_model=Dict[str, Any])
def get_all_settings(db: Session = Depends(get_db)):
    settings = db.query(models.MillSetting).all()
    result = {}
    for s in settings:
        result[s.key] = s.value
    return result


@router.get("/{key}")
def get_setting(key: str, db: Session = Depends(get_db)):
    setting = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    return {"key": setting.key, "value": setting.value, "description": setting.description}


@router.put("")
def update_multiple_settings(
    settings_in: schemas.SettingsUpdate,
    db: Session = Depends(get_db)
):
    for item in settings_in.settings:
        setting = db.query(models.MillSetting).filter(models.MillSetting.key == item.key).first()
        if setting:
            setting.value = item.value
            if item.description:
                setting.description = item.description
        else:
            db.add(models.MillSetting(key=item.key, value=item.value, description=item.description))

    db.commit()
    return {"message": "Settings updated successfully"}


@router.put("/{key}")
def update_single_setting(
    key: str,
    payload: Dict[str, Any],
    db: Session = Depends(get_db)
):
    val = payload.get("value")
    setting = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
    if setting:
        setting.value = str(val) if val is not None else ""
    else:
        db.add(models.MillSetting(key=key, value=str(val) if val is not None else ""))

    db.commit()
    return {"key": key, "value": val, "message": "Setting saved"}
