
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.databse.connection import database
from app.routers.auth import router as auth_router
from app.routers.helper_profile import router as helper_profile_router
from app.routers.location import router as location_router
from app.routers.notifications import router as notifications_router
from app.routers.profile import router as profile_router
from app.routers.tasks import router as tasks_router
from app.services.db_indexes import ensure_indexes


app = FastAPI(
    title="KaryaSetu API",
    description="Backend API for KaryaSetu",
    version="1.0.0"
)


# Register Authentication Router
app.include_router(auth_router)
app.include_router(helper_profile_router)
app.include_router(profile_router)
app.include_router(location_router)
app.include_router(notifications_router)
app.include_router(tasks_router)


@app.on_event("startup")
def setup_database_indexes():
    ensure_indexes()


@app.get("/")
def home():
    return {
        "success": True,
        "message": "KaryaSetu API is running"
    }


@app.get("/app/health/")
def health_check():
    return {
        "success": True,
        "message": "Backend is healthy"
    }


# Wrap the complete ASGI app so CORS headers are also present on error responses.
app = CORSMiddleware(
    app=app,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Accept", "Authorization", "Content-Type"],
)
