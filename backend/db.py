import os
from pathlib import Path
from dotenv import load_dotenv
from pymongo import MongoClient

env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(env_path)

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "sentinel_web")

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
db = client[DB_NAME]

users_col = db["users"]
raw_col = db["raw_hapt"]
logs_col = db["predictions"]
metrics_col = db["metrics"]
config_col = db["config"]


def check_db():
    try:
        client.admin.command("ping")
        return True
    except Exception:
        return False
