from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os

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
    settings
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


app = FastAPI(
    title="SHARMILA RICE MILL API",
    description="Full Backend API for Sharmila Rice Mill - Billing, Stock, Customers, Services, Reports, and Dashboard",
    version="2.0.0",
    lifespan=lifespan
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
] or DEFAULT_ALLOWED_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Register Routers
app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(services.router)
app.include_router(stock.router)
app.include_router(bills.router)
app.include_router(dashboard.router)
app.include_router(reports.router)
app.include_router(settings.router)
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


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
