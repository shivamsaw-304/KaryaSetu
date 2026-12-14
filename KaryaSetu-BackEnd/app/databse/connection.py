import os
from pathlib import Path
from urllib.parse import urlsplit

from pymongo import MongoClient
from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_FILE)

MONGODB_URI = (os.getenv("MONGODB_URI") or "").strip()
DATABASE_NAME = (os.getenv("MONGODB_DATABASE") or "").strip()

if not MONGODB_URI:
    raise RuntimeError(
        f"MONGODB_URI is missing or empty. Add a valid MongoDB connection "
        f"string to {ENV_FILE}."
    )

try:
    parsed_uri = urlsplit(MONGODB_URI)
    if parsed_uri.scheme not in {"mongodb", "mongodb+srv"} or not parsed_uri.hostname:
        raise ValueError
except ValueError as error:
    raise RuntimeError(
        "MONGODB_URI must be a valid mongodb:// or mongodb+srv:// URI with a host."
    ) from error

if not DATABASE_NAME:
    raise RuntimeError(
        f"MONGODB_DATABASE is missing or empty. Set it in {ENV_FILE}."
    )

client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
database = client[DATABASE_NAME]


def check_database_connection():
    try:
        client.admin.command("ping")
        print("MongoDB Atlas Connected Successfully!")
        return True

    except Exception as error:
        print("MongoDB Connection Failed:", error)
        return False