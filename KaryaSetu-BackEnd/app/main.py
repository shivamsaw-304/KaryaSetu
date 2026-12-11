
from fastapi import FastAPI
from app.databse.connection import (
    database,
    check_database_connection
)

app = FastAPI(
    title="KaryaSetu API",
    description="Backend API for KaryaSetu",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to KaryaSetu API"
    }


@app.get("/health")
def health():
    try:
        database.command("ping")

        return {
            "status": "success",
            "database": "MongoDB Atlas Connected"
        }

    except Exception as error:
        return {
            "status": "error",
            "database": str(error)
        }
