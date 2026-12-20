import os
import sqlite3
from fastapi import Depends, Header, HTTPException
from typing import Optional
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from auth import verify_token

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.getenv("RICE_MILL_DATA_DIR") or BASE_DIR
os.makedirs(DATA_DIR, exist_ok=True)
DB_FILE = os.path.join(DATA_DIR, "database.db")
DATABASE_URL = f"sqlite:///{DB_FILE}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


TENANT_DIR = os.path.join(DATA_DIR, "tenant_databases")
_tenant_sessionmakers = {}


def get_auth_db():
    """Central database used only for account credentials and authentication."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _get_tenant_sessionmaker(user_id: int):
    # The existing database remains the original admin account's data store.
    # Every subsequently registered account receives its own SQLite file.
    if user_id == 1:
        return SessionLocal

    maker = _tenant_sessionmakers.get(user_id)
    if maker:
        return maker

    os.makedirs(TENANT_DIR, exist_ok=True)
    tenant_file = os.path.join(TENANT_DIR, f"account_{user_id}.db")
    is_new_tenant = not os.path.exists(tenant_file)
    tenant_engine = create_engine(
        f"sqlite:///{tenant_file}", connect_args={"check_same_thread": False}
    )
    maker = sessionmaker(autocommit=False, autoflush=False, bind=tenant_engine)
    # Models are imported by main before request handling begins.
    Base.metadata.create_all(bind=tenant_engine)
    if is_new_tenant:
        import models
        from seed import seed_database
        tenant_db = maker()
        try:
            seed_database(tenant_db)
        finally:
            tenant_db.close()
    _tenant_sessionmakers[user_id] = maker
    return maker


def initialize_tenant_database(user_id: int, settings: dict[str, str]):
    """Create and initialize a new account's private data store."""
    maker = _get_tenant_sessionmaker(user_id)
    db = maker()
    try:
        import models
        from seed import seed_database

        seed_database(db)
        for key, value in settings.items():
            setting = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
            if setting:
                setting.value = value
            else:
                db.add(models.MillSetting(key=key, value=value))
        db.commit()
    finally:
        db.close()


def get_db(authorization: Optional[str] = Header(None)):
    """Authenticated tenant-scoped DB dependency for all business APIs."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Authentication required")
    token = authorization[7:] if authorization.lower().startswith("bearer ") else authorization
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    auth_db = SessionLocal()
    try:
        import models
        user = auth_db.query(models.User).filter(models.User.id == payload["user_id"]).first()
        if not user or user.is_active != 1 or user.username != payload["username"]:
            raise HTTPException(status_code=401, detail="User account is inactive or not found")
        user_id = user.id
    finally:
        auth_db.close()

    db = _get_tenant_sessionmaker(user_id)()
    try:
        yield db
    finally:
        db.close()


def run_migrations():
    """
    Safely adds missing columns to existing SQLite tables
    without dropping or modifying existing data.
    """
    if not os.path.exists(DB_FILE):
        return

    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    try:
        # Check users table columns
        cursor.execute("PRAGMA table_info(users)")
        users_cols = {row[1] for row in cursor.fetchall()}
        if users_cols and "email" not in users_cols:
            cursor.execute("ALTER TABLE users ADD COLUMN email TEXT")

        # Check bills table columns
        cursor.execute("PRAGMA table_info(bills)")
        bills_cols = {row[1] for row in cursor.fetchall()}

        if bills_cols:
            missing_bills_cols = [
                ("customer_id", "INTEGER"),
                ("customer_phone", "TEXT"),
                ("customer_address", "TEXT"),
                ("payment_method", "TEXT DEFAULT 'Cash'"),
                ("payment_status", "TEXT DEFAULT 'Paid'"),
                ("transaction_id", "TEXT"),
                ("notes", "TEXT"),
                ("updated_at", "DATETIME")
            ]
            for col_name, col_type in missing_bills_cols:
                if col_name not in bills_cols:
                    cursor.execute(f"ALTER TABLE bills ADD COLUMN {col_name} {col_type}")

        # Check customers table columns
        cursor.execute("PRAGMA table_info(customers)")
        customer_cols = {row[1] for row in cursor.fetchall()}

        if customer_cols:
            missing_cust_cols = [
                ("created_at", "DATETIME"),
                ("updated_at", "DATETIME")
            ]
            for col_name, col_type in missing_cust_cols:
                if col_name not in customer_cols:
                    cursor.execute(f"ALTER TABLE customers ADD COLUMN {col_name} {col_type}")

        conn.commit()
    except Exception as e:
        print(f"Migration notice: {e}")
    finally:
        conn.close()
