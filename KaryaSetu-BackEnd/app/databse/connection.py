import os

from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")
DATABASE_NAME = os.getenv("MONGODB_DATABASE")

client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=5000
)

database = client[DATABASE_NAME]


def check_database_connection():
    try:
        client.admin.command("ping")
        print("MongoDB Atlas Connected Successfully!")
        return True

    except Exception as error:
        print("MongoDB Connection Failed:", error)
        return False