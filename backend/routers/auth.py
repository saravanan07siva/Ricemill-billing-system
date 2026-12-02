from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from typing import Optional, List

from database import get_auth_db, initialize_tenant_database
import models
import schemas
from auth import hash_password, verify_password, create_token, verify_token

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
    new_user = models.User(
        username=username,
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
