import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from auth import get_current_user, require_admin, router as auth_router
from bridge import router as bridge_router
from db import check_db, logs_col, metrics_col
from pipeline.model import load_bundle, predict_row
from schemas import LogCreateBody, LogUpdateBody, PredictBody

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")


@asynccontextmanager
async def lifespan(app: FastAPI):
    db_ok = check_db()
    app.state.model = load_bundle()
    print("server started, db ok:", db_ok, "model loaded:", app.state.model is not None)
    yield


app = FastAPI(title="Specula Web API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": jsonable_encoder(exc.errors())})


@app.exception_handler(Exception)
async def server_error_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


def format_doc(doc):
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    return out


def parse_oid(log_id):
    try:
        return ObjectId(log_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid log id")


@app.get("/health")
def health():
    return {"status": "ok", "db": check_db()}


@app.get("/public/leaderboard")
def public_leaderboard():
    proj = {
        "_id": 0,
        "model_version": 1,
        "dataset": 1,
        "accuracy": 1,
        "precision": 1,
        "recall": 1,
        "f1": 1,
        "roc_auc": 1,
        "timestamp": 1,
    }
    rows = metrics_col.find({}, proj).sort("timestamp", -1).limit(10)
    return list(rows)


@app.get("/samples")
def get_samples(request: Request, user=Depends(get_current_user)):
    bundle = request.app.state.model
    if not bundle:
        raise HTTPException(status_code=503, detail="Model not loaded yet")
    return {"samples": bundle["samples"]}


@app.get("/metrics")
def get_metrics(user=Depends(get_current_user)):
    doc = metrics_col.find_one(sort=[("timestamp", -1)])
    if not doc:
        raise HTTPException(status_code=404, detail="No evaluation metrics found")
    return format_doc(doc)


@app.post("/predict")
def predict(body: PredictBody, request: Request, user=Depends(get_current_user)):
    bundle = request.app.state.model
    if not bundle:
        raise HTTPException(status_code=503, detail="Model not loaded yet")

    try:
        res = predict_row(bundle, body.features)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    log_doc = {
        "user_id": str(user["_id"]),
        "user_email": user["email"],
        "source": body.source,
        "activity": res["activity"],
        "confidence": res["confidence"],
        "note": body.note,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    ins = logs_col.insert_one(log_doc)

    return {
        "label_id": res["label_id"],
        "activity": res["activity"],
        "confidence": res["confidence"],
        "top_scores": res["top_scores"],
        "log_id": str(ins.inserted_id),
    }


@app.get("/logs")
def get_logs(
    limit: int = 20,
    activity: str | None = None,
    all_users: bool = False,
    user=Depends(get_current_user),
):
    if all_users and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")

    query = {}
    if not all_users:
        query["user_id"] = str(user["_id"])
    if activity:
        query["activity"] = activity.strip()

    safe_limit = max(1, min(limit, 100))
    rows = logs_col.find(query).sort("created_at", -1).limit(safe_limit)
    return [format_doc(row) for row in rows]


@app.post("/logs", status_code=201)
def create_log(body: LogCreateBody, user=Depends(get_current_user)):
    doc = {
        "user_id": str(user["_id"]),
        "user_email": user["email"],
        "source": body.source,
        "activity": body.activity,
        "confidence": round(float(body.confidence), 4),
        "note": body.note,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    ins = logs_col.insert_one(doc)
    doc["_id"] = ins.inserted_id
    return format_doc(doc)


@app.put("/logs/{log_id}")
def update_log(log_id: str, body: LogUpdateBody, user=Depends(get_current_user)):
    oid = parse_oid(log_id)
    doc = logs_col.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Log not found")

    if doc["user_id"] != str(user["_id"]) and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not allowed to edit this log")

    updates = {"note": body.note}
    if body.activity is not None and body.activity.strip():
        updates["activity"] = body.activity.strip()

    logs_col.update_one({"_id": oid}, {"$set": updates})
    updated = logs_col.find_one({"_id": oid})
    return format_doc(updated)


@app.delete("/logs/{log_id}")
def delete_log(log_id: str, user=Depends(get_current_user)):
    oid = parse_oid(log_id)
    doc = logs_col.find_one({"_id": oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Log not found")

    if doc["user_id"] != str(user["_id"]) and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not allowed to delete this log")

    logs_col.delete_one({"_id": oid})
    return {"deleted": True, "id": log_id}


@app.post("/admin/reload-model")
def reload_model(request: Request, admin=Depends(require_admin)):
    bundle = load_bundle()
    if not bundle:
        raise HTTPException(status_code=404, detail="Model artifacts not found")
    request.app.state.model = bundle
    return {"reloaded": True, "version": bundle["version"]}


app.include_router(auth_router)
app.include_router(bridge_router)
