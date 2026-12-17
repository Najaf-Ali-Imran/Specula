import os
from datetime import datetime, timedelta, timezone
import bcrypt
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt

from db import users_col
from schemas import RegisterBody, RoleBody, TokenOut, UserOut

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET is missing in .env")
JWT_EXPIRE_MINS = int(os.getenv("JWT_EXPIRE_MINS", "30"))
ALGO = "HS256"

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/token")
router = APIRouter()


def hash_password(password):
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def check_password(password, hashed):
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def make_token(user):
    exp = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINS)
    data = {
        "sub": str(user["_id"]),
        "email": user["email"],
        "role": user["role"],
        "exp": exp,
    }
    return jwt.encode(data, JWT_SECRET, algorithm=ALGO)


def to_user_out(doc):
    return UserOut(
        id=str(doc["_id"]),
        name=doc["name"],
        email=doc["email"],
        role=doc["role"],
    )


def get_current_user(token=Depends(oauth2_scheme)):
    bad_token = HTTPException(
        status_code=401,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGO])
        user_id = payload.get("sub")
        if not user_id:
            raise bad_token
        oid = ObjectId(user_id)
    except (JWTError, Exception):
        raise bad_token

    user = users_col.find_one({"_id": oid})
    if not user:
        raise bad_token
    return user


def require_admin(user=Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


@router.post("/register", response_model=UserOut, status_code=201)
def register(item: RegisterBody):
    email = item.email.lower().strip()
    if users_col.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")

    # First user becomes admin, everyone else starts as a normal user
    role = "admin" if users_col.count_documents({}) == 0 else "user"
    doc = {
        "name": item.name,
        "email": email,
        "password": hash_password(item.password),
        "role": role,
    }
    res = users_col.insert_one(doc)
    doc["_id"] = res.inserted_id
    return to_user_out(doc)


@router.post("/token", response_model=TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends()):
    email = form.username.lower().strip()
    user = users_col.find_one({"email": email})
    if not user or not check_password(form.password, user["password"]):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = make_token(user)
    return TokenOut(
        access_token=token,
        token_type="bearer",
        role=user["role"],
        email=user["email"],
        name=user["name"],
    )


@router.get("/me", response_model=UserOut)
def get_me(user=Depends(get_current_user)):
    return to_user_out(user)


@router.get("/admin/users", response_model=list[UserOut])
def list_users(admin=Depends(require_admin)):
    rows = []
    for doc in users_col.find():
        rows.append(to_user_out(doc))
    return rows


@router.put("/admin/users/{user_id}/role", response_model=UserOut)
def set_role(user_id: str, body: RoleBody, admin=Depends(require_admin)):
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user id")

    res = users_col.update_one({"_id": oid}, {"$set": {"role": body.role}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")

    updated = users_col.find_one({"_id": oid})
    return to_user_out(updated)
