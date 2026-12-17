import os
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from auth import get_current_user, require_admin
from db import config_col, logs_col

router = APIRouter(prefix="/bridge")


class BridgeUrlBody(BaseModel):
    url: str


def get_bridge_url():
    doc = config_col.find_one({"_id": "bridge"})
    if doc and doc.get("url"):
        return doc["url"].strip().rstrip("/")
    return os.getenv("CLOUDFLARE_URL", "").strip().rstrip("/")


def save_bridge_url(url):
    config_col.update_one({"_id": "bridge"}, {"$set": {"url": url}}, upsert=True)


def require_url():
    url = get_bridge_url()
    if not url:
        raise HTTPException(status_code=503, detail="Cloudflare GPU bridge is not connected")
    return url


def log_remote(user, source, activity, conf=0.0, note=""):
    logs_col.insert_one({
        "user_id": str(user["_id"]),
        "user_email": user["email"],
        "source": source,
        "activity": activity,
        "confidence": round(float(conf), 4),
        "note": note,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })


async def send_remote(method, target_url, data=None, files=None):
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            res = await client.request(method, target_url, data=data, files=files)
        if res.status_code >= 400:
            raise HTTPException(status_code=res.status_code, detail=res.text)
        return res.json()
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="GPU server error or timeout")


@router.get("/status")
def bridge_status(user=Depends(get_current_user)):
    url = get_bridge_url()
    if not url:
        return {"connected": False, "url": "", "remote": None}
    try:
        res = httpx.get(f"{url}/api/v1/health", timeout=5.0)
        if res.status_code == 200:
            return {"connected": True, "url": url, "remote": res.json()}
    except Exception:
        pass
    return {"connected": False, "url": url, "remote": None, "error": "GPU server unreachable"}


@router.put("/url")
def set_bridge_url(body: BridgeUrlBody, admin=Depends(require_admin)):
    clean_url = body.url.strip().rstrip("/")
    if clean_url and not (clean_url.startswith("http://") or clean_url.startswith("https://")):
        raise HTTPException(status_code=400, detail="URL must start with http:// or https://")
    save_bridge_url(clean_url)
    return {"url": clean_url, "saved": True}


@router.post("/omni")
async def proxy_omni(
    audio: UploadFile | None = File(None),
    telemetry_json: str = Form("{}"),
    user=Depends(get_current_user),
):
    url = require_url()
    files = None
    if audio is not None:
        raw = await audio.read()
        files = {"audio": (audio.filename or "audio.wav", raw, audio.content_type or "audio/wav")}
    out = await send_remote("POST", f"{url}/api/v1/omni/analyze", data={"telemetry_json": telemetry_json}, files=files)
    sitrep = out.get("sitrep") or {}
    summary = str(sitrep.get("summary") or out.get("summary") or "OMNI_SCAN")
    log_remote(user, "kaggle_omni", summary, float(out.get("confidence", 0.0)))
    return out


@router.post("/crowd/count")
async def proxy_crowd(
    file: UploadFile = File(...),
    expected_max: int = Form(0),
    user=Depends(get_current_user),
):
    url = require_url()
    raw = await file.read()
    files = {"file": (file.filename or "audio.wav", raw, file.content_type or "audio/wav")}
    out = await send_remote("POST", f"{url}/api/v1/crowd/count", data={"expected_max": str(expected_max)}, files=files)
    count = out.get("exact_count", out.get("speaker_count", out.get("count", 0)))
    log_remote(user, "kaggle_crowd", f"SPEAKERS_{count}", 1.0)
    return out


@router.post("/threat/scan")
async def proxy_threat(
    file: UploadFile = File(...),
    top_k: int = Form(5),
    user=Depends(get_current_user),
):
    url = require_url()
    raw = await file.read()
    files = {"file": (file.filename or "audio.wav", raw, file.content_type or "audio/wav")}
    out = await send_remote("POST", f"{url}/api/v1/threat/scan", data={"top_k": str(top_k)}, files=files)
    events = out.get("events") or out.get("top_events") or []
    top_label = events[0].get("label", "THREAT_SCAN") if events else str(out.get("top_event", "THREAT_SCAN"))
    top_conf = float(events[0].get("score", 0.0)) if events else 0.0
    log_remote(user, "kaggle_threat", top_label, top_conf)
    return out


@router.post("/voice/enroll")
async def proxy_voice_enroll(
    name: str = Form(...),
    threshold: float = Form(0.58),
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    url = require_url()
    raw = await file.read()
    files = {"file": (file.filename or "voice.wav", raw, file.content_type or "audio/wav")}
    return await send_remote(
        "POST",
        f"{url}/api/v1/voice/enroll",
        data={"name": name, "threshold": str(threshold)},
        files=files,
    )


@router.get("/voice/targets")
async def proxy_voice_targets(user=Depends(get_current_user)):
    url = require_url()
    return await send_remote("GET", f"{url}/api/v1/voice/targets")


@router.delete("/voice/targets/{name}")
async def proxy_voice_delete(name: str, user=Depends(get_current_user)):
    url = require_url()
    return await send_remote("DELETE", f"{url}/api/v1/voice/targets/{name}")


@router.post("/voice/audit")
async def proxy_voice_audit(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    url = require_url()
    raw = await file.read()
    files = {"file": (file.filename or "voice.wav", raw, file.content_type or "audio/wav")}
    out = await send_remote("POST", f"{url}/api/v1/voice/audit", files=files)
    matched_list = out.get("matched_targets") or []
    matched = ", ".join(matched_list) if matched_list else (out.get("matched_name") or "UNKNOWN_VOICE")
    conf = float(out.get("score", out.get("confidence", 0.0)))
    log_remote(user, "kaggle_voice", str(matched), conf)
    return out
