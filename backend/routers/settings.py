import os
import tempfile
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import get_db, DB_FILE, TENANT_DIR, SessionLocal
from auth import verify_token
from backup_databases import backup_database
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


@router.get("/backup/download")
def download_database_backup(
    format: str = "db",
    token: Optional[str] = None,
    authorization: Optional[str] = Header(None)
):
    """Generates an online integrity-checked SQLite backup and streams it for download."""
    auth_header = authorization or (f"Bearer {token}" if token else None)
    raw_token = ""
    if auth_header:
        raw_token = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else auth_header.strip()
    user_info = verify_token(raw_token) if raw_token else None
    if not user_info or "user_id" not in user_info:
        raise HTTPException(status_code=401, detail="Authentication required")
    user_id = user_info["user_id"]

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    temp_dir = Path(tempfile.gettempdir())

    if format.lower() == "zip":
        zip_filename = f"saravanan_rice_mill_all_backups_{timestamp}.zip"
        zip_path = temp_dir / zip_filename

        allow_full_backup = os.getenv("RICE_MILL_ALLOW_FULL_BACKUP", "").lower() in ("1", "true", "yes")
        if allow_full_backup and user_id == 1:
            db_sources = [Path(DB_FILE)]
            tenant_path = Path(TENANT_DIR)
            if tenant_path.is_dir():
                db_sources.extend(sorted(tenant_path.glob("account_*.db")))
        else:
            if user_id == 1:
                db_sources = [Path(DB_FILE)]
            else:
                db_sources = [Path(TENANT_DIR) / f"account_{user_id}.db"]

        with zipfile.ZipFile(str(zip_path), "w", zipfile.ZIP_DEFLATED) as zipf:
            for src in db_sources:
                if src.is_file():
                    temp_single = temp_dir / f"tmp_{src.name}"
                    backup_database(src, temp_single)
                    zipf.write(str(temp_single), arcname=src.name)
                    if temp_single.is_file():
                        temp_single.unlink()

        return FileResponse(
            path=str(zip_path),
            filename=zip_filename,
            media_type="application/zip",
            headers={"Content-Disposition": f'attachment; filename="{zip_filename}"'}
        )

    # Single DB mode (default)
    target_db = Path(DB_FILE)
    if user_id > 1:
        tenant_file = Path(TENANT_DIR) / f"account_{user_id}.db"
        if tenant_file.is_file():
            target_db = tenant_file

    if not target_db.is_file():
        raise HTTPException(status_code=404, detail="Database file not found")

    db_filename = f"saravanan_rice_mill_backup_{timestamp}.db"
    dest_path = temp_dir / db_filename
    backup_database(target_db, dest_path)

    return FileResponse(
        path=str(dest_path),
        filename=db_filename,
        media_type="application/x-sqlite3",
        headers={"Content-Disposition": f'attachment; filename="{db_filename}"'}
    )


@router.get("/{key}")
def get_setting(key: str, db: Session = Depends(get_db)):
    setting = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    return {"key": setting.key, "value": setting.value, "description": setting.description}


def _sync_user_email_from_token(authorization: Optional[str], email_val: str):
    if not authorization:
        return
    raw_token = authorization[7:].strip() if authorization.lower().startswith("bearer ") else authorization.strip()
    payload = verify_token(raw_token)
    if not payload or "user_id" not in payload:
        return
    auth_db = SessionLocal()
    try:
        user = auth_db.query(models.User).filter(models.User.id == payload["user_id"]).first()
        if user:
            user.email = email_val.strip().lower() if email_val and email_val.strip() else None
            auth_db.commit()
    finally:
        auth_db.close()


@router.put("")
def update_multiple_settings(
    settings_in: schemas.SettingsUpdate,
    authorization: Optional[str] = Header(None),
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
        if item.key == "owner_email":
            _sync_user_email_from_token(authorization, item.value or "")

    db.commit()
    return {"message": "Settings updated successfully"}


@router.put("/{key}")
def update_single_setting(
    key: str,
    payload: Dict[str, Any],
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    val = payload.get("value")
    setting = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
    if setting:
        setting.value = str(val) if val is not None else ""
    else:
        db.add(models.MillSetting(key=key, value=str(val) if val is not None else ""))

    if key == "owner_email":
        _sync_user_email_from_token(authorization, str(val) if val is not None else "")

    db.commit()
    return {"key": key, "value": val, "message": "Setting saved"}
