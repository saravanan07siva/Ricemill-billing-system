import secrets
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import Optional, List, Tuple

from database import get_auth_db, initialize_tenant_database, _get_tenant_sessionmaker
import models
import schemas
from auth import hash_password, verify_password, create_token, verify_token
from email_utils import is_smtp_configured, send_password_reset_email

router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_auth_db)
) -> models.User:
    if not authorization:
        raise HTTPException(status_code=401, detail="Authentication required")

    token = authorization
    if token.lower().startswith("bearer "):
        token = token[7:]

    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user = db.query(models.User).filter(models.User.id == payload["user_id"]).first()
    if not user or user.is_active != 1 or user.username != payload["username"]:
        raise HTTPException(status_code=401, detail="User account is inactive or not found")

    return user


@router.post("/login", response_model=schemas.LoginResponse)
def login(request: schemas.LoginRequest, db: Session = Depends(get_auth_db)):
    username = request.username.strip()
    password = request.password

    user = db.query(models.User).filter(models.User.username == username).first()

    if not user:
        raise HTTPException(status_code=400, detail="Invalid username or password")

    if not verify_password(password, user.salt, user.password_hash):
        raise HTTPException(status_code=400, detail="Invalid username or password")

    if user.is_active != 1:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    token = create_token(user.id, user.username, user.role)

    return schemas.LoginResponse(
        message="Login successful",
        access_token=token,
        token_type="bearer",
        user_id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role
    )


@router.post("/register", response_model=schemas.LoginResponse)
def register(request: schemas.RegisterRequest, db: Session = Depends(get_auth_db)):
    username = request.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    if len(request.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    existing = db.query(models.User).filter(models.User.username == username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists. Please choose a different username.")

    pwd_hash, salt = hash_password(request.password)
    owner_name = request.owner_name.strip() if request.owner_name else "Owner"
    clean_email = request.email.strip().lower() if request.email and request.email.strip() else None
    new_user = models.User(
        username=username,
        email=clean_email,
        password_hash=pwd_hash,
        salt=salt,
        full_name=owner_name,
        role="admin",
        is_active=1
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    settings_dict = {
        "mill_name": request.mill_name.strip() if request.mill_name else "SARAVANAN RICE MILL",
        "mill_tamil_name": "",
        "owner_name": owner_name,
        "owner_email": request.email.strip() if request.email else "",
        "mill_phone": request.phone.strip() if request.phone else "",
    }
    initialize_tenant_database(new_user.id, settings_dict)

    token = create_token(new_user.id, new_user.username, new_user.role)

    return schemas.LoginResponse(
        message="Registration successful",
        access_token=token,
        token_type="bearer",
        user_id=new_user.id,
        username=new_user.username,
        full_name=new_user.full_name,
        role=new_user.role
    )


@router.get("/me", response_model=schemas.UserOut)
def get_me(user: models.User = Depends(get_current_user)):
    return user


@router.post("/change-password")
def change_password(
    request: schemas.ChangePasswordRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_auth_db)
):
    if not verify_password(request.current_password, user.salt, user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect current password")

    if len(request.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters")

    new_hash, new_salt = hash_password(request.new_password)
    user.password_hash = new_hash
    user.salt = new_salt
    db.commit()

    return {"message": "Password updated successfully"}


def _get_mill_name_for_user(user_id: int) -> str:
    try:
        db = _get_tenant_sessionmaker(user_id)()
        try:
            row = db.query(models.MillSetting).filter(models.MillSetting.key == "mill_name").first()
            if row and row.value and row.value.strip():
                return row.value.strip()
        finally:
            db.close()
    except Exception:
        pass
    return "SARAVANAN RICE MILL"


def _find_user_by_email(email_lower: str, auth_db: Session) -> Tuple[Optional[models.User], str]:
    user = (
        auth_db.query(models.User)
        .filter(func.lower(models.User.email) == email_lower)
        .first()
    )
    if user:
        return user, _get_mill_name_for_user(user.id)

    # Backfill lookup from tenant mill_settings owner_email for earlier accounts
    for candidate in auth_db.query(models.User).filter(models.User.is_active == 1).all():
        try:
            tdb = _get_tenant_sessionmaker(candidate.id)()
            try:
                email_setting = tdb.query(models.MillSetting).filter(
                    models.MillSetting.key == "owner_email"
                ).first()
                if email_setting and (email_setting.value or "").strip().lower() == email_lower:
                    candidate.email = email_lower
                    auth_db.commit()
                    mill_setting = tdb.query(models.MillSetting).filter(
                        models.MillSetting.key == "mill_name"
                    ).first()
                    mill_name = (
                        mill_setting.value.strip()
                        if mill_setting and mill_setting.value and mill_setting.value.strip()
                        else "SARAVANAN RICE MILL"
                    )
                    return candidate, mill_name
            finally:
                tdb.close()
        except Exception:
            continue
    return None, "SARAVANAN RICE MILL"


@router.post("/forgot-password")
def forgot_password(request: schemas.ForgotPasswordRequest, db: Session = Depends(get_auth_db)):
    email_lower = (request.email or "").strip().lower()
    if not email_lower or "@" not in email_lower:
        raise HTTPException(status_code=400, detail="Please enter a valid email address")

    if not is_smtp_configured():
        raise HTTPException(
            status_code=503,
            detail="Email reset is not configured on the server yet. Please set EMAIL_WEBHOOK_URL or BREVO_API_KEY (for Render Free Tier) or SMTP settings.",
        )

    user, mill_name = _find_user_by_email(email_lower, db)
    if not user or user.is_active != 1:
        raise HTTPException(
            status_code=404,
            detail="No active account found with this email address. Please register an account with this email or save it in Mill Profile first.",
        )

    db.query(models.PasswordResetCode).filter(
        models.PasswordResetCode.user_id == user.id,
        models.PasswordResetCode.used == 0,
    ).update({"used": 1})

    reset_code = f"{secrets.randbelow(1000000):06d}"
    code_hash, salt = hash_password(reset_code)
    reset_entry = models.PasswordResetCode(
        user_id=user.id,
        email=email_lower,
        code_hash=code_hash,
        salt=salt,
        expires_at=datetime.utcnow() + timedelta(minutes=15),
        used=0,
        attempts=0,
    )
    db.add(reset_entry)
    db.commit()

    try:
        send_password_reset_email(
            to_email=email_lower,
            username=user.username,
            mill_name=mill_name,
            reset_code=reset_code,
        )
    except Exception as exc:
        reset_entry.used = 1
        db.commit()
        raise HTTPException(
            status_code=502,
            detail=f"Could not send reset email: {exc}",
        )

    return {
        "message": "A 6-digit reset code has been sent to your mail."
    }


@router.post("/reset-password")
def reset_password(request: schemas.ResetPasswordRequest, db: Session = Depends(get_auth_db)):
    email_lower = (request.email or "").strip().lower()
    code = (request.code or "").strip()
    new_password = request.new_password or ""

    if not email_lower or "@" not in email_lower:
        raise HTTPException(status_code=400, detail="Please enter a valid email address")
    if not code:
        raise HTTPException(status_code=400, detail="Reset code is required")
    if len(new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters")

    user, _ = _find_user_by_email(email_lower, db)
    if not user or user.is_active != 1:
        raise HTTPException(status_code=400, detail="Invalid or expired reset code")

    reset_entry = (
        db.query(models.PasswordResetCode)
        .filter(
            models.PasswordResetCode.user_id == user.id,
            models.PasswordResetCode.used == 0,
        )
        .order_by(models.PasswordResetCode.id.desc())
        .first()
    )
    if not reset_entry or reset_entry.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired reset code")

    if reset_entry.attempts >= 5:
        reset_entry.used = 1
        db.commit()
        raise HTTPException(status_code=400, detail="Too many failed attempts. Please request a new reset code.")

    if not verify_password(code, reset_entry.salt, reset_entry.code_hash):
        reset_entry.attempts += 1
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid or expired reset code")

    new_hash, new_salt = hash_password(new_password)
    user.password_hash = new_hash
    user.salt = new_salt
    reset_entry.used = 1
    db.commit()

    return {"message": "Password reset successful. You can now login with your new password."}


@router.get("/users", response_model=List[schemas.UserOut])
def list_users(user: models.User = Depends(get_current_user), db: Session = Depends(get_auth_db)):
    # Accounts are independent; never expose other businesses' account records.
    return [user]


@router.post("/users", response_model=schemas.UserOut)
def create_user(
    user_in: schemas.UserCreate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_auth_db)
):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    existing = db.query(models.User).filter(models.User.username == user_in.username.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    pwd_hash, salt = hash_password(user_in.password)
    new_user = models.User(
        username=user_in.username.strip(),
        password_hash=pwd_hash,
        salt=salt,
        full_name=user_in.full_name,
        role=user_in.role,
        is_active=1
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    initialize_tenant_database(new_user.id, {"owner_name": new_user.full_name or ""})
    return new_user


@router.delete("/users/{user_id}")
def delete_user(user_id: int, user: models.User = Depends(get_current_user), db: Session = Depends(get_auth_db)):
    if user_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot manage another account")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.username == "admin":
        raise HTTPException(status_code=400, detail="Cannot delete default admin user")

    db.delete(user)
    db.commit()
    return {"message": "User deleted successfully"}
