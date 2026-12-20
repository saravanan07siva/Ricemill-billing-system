from fastapi import FastAPI, Request
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from typing import Optional
import os


def _load_local_env():
    """Load key=value pairs from .env if present (local development convenience)."""
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.dirname(backend_dir)
    for env_path in (os.path.join(root_dir, ".env"), os.path.join(backend_dir, ".env")):
        if not os.path.isfile(env_path):
            continue
        with open(env_path, "r", encoding="utf-8-sig") as env_file:
            for raw_line in env_file:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.lstrip("\ufeff").strip()
                value = value.strip().strip('"').strip("'")
                if key:
                    os.environ.setdefault(key, value)


_load_local_env()

from database import engine, Base, SessionLocal, run_migrations
import models
from seed import seed_database
from routers import (
    auth,
    customers,
    services,
    stock,
    bills,
    dashboard,
    reports,
    settings,
    labour
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 1. Run migrations to safely alter existing tables
    run_migrations()

    # 2. Create newly defined tables
    Base.metadata.create_all(bind=engine)

    # 3. Ensure required default settings exist. Accounts are created by signup.
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    yield


IS_PRODUCTION = os.getenv("RICE_MILL_ENV", "").lower() in ("production", "prod")

app = FastAPI(
    title="SARAVANAN RICE MILL API",
    description="Full Backend API for Saravanan Rice Mill - Billing, Stock, Customers, Services, Reports, and Dashboard",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)

# CORS Configuration. Set RICE_MILL_ALLOWED_ORIGINS to a comma-separated list
# of trusted frontend origins when hosting the app outside local development.
DEFAULT_ALLOWED_ORIGINS = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
]
allowed_origins = [
    origin.strip()
    for origin in os.getenv("RICE_MILL_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
] or list(DEFAULT_ALLOWED_ORIGINS)

for env_origin in (
    os.getenv("RENDER_EXTERNAL_URL", "").strip().rstrip("/"),
    f"https://{os.getenv('RAILWAY_PUBLIC_DOMAIN', '').strip()}"
    if os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
    else "",
):
    if env_origin and env_origin not in allowed_origins:
        allowed_origins.append(env_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if IS_PRODUCTION:
        response.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains",
        )
    return response

# Register Routers
app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(services.router)
app.include_router(stock.router)
app.include_router(bills.router)
app.include_router(dashboard.router)
app.include_router(reports.router)
app.include_router(settings.router)
app.include_router(labour.router)
app.mount(
    "/frontend",
    StaticFiles(directory=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))),
    name="frontend"
)


@app.get("/")
def root():
    return RedirectResponse(url="/frontend/html/index.html")


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected"
    }


@app.get("/backup/download")
def root_backup_download(format: str = "db", token: Optional[str] = None):
    url = f"/settings/backup/download?format={format}"
    if token:
        url += f"&token={token}"
    return RedirectResponse(url=url)


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=not IS_PRODUCTION,
        proxy_headers=True,
        forwarded_allow_ips="*" if IS_PRODUCTION else "127.0.0.1",
    )
