from typing import Literal
from pydantic import BaseModel, EmailStr, field_validator


class RegisterBody(BaseModel):
    name: str
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def check_name(cls, val):
        clean = val.strip()
        if not clean:
            raise ValueError("Name cannot be empty")
        return clean

    @field_validator("password")
    @classmethod
    def check_password(cls, val):
        if len(val) < 6:
            raise ValueError("Password must be at least 6 characters")
        has_letter = any(c.isalpha() for c in val)
        has_num = any(c.isdigit() for c in val)
        if not (has_letter and has_num):
            raise ValueError("Password must include at least 1 letter and 1 number")
        return val


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str
    role: str
    email: str
    name: str


class RoleBody(BaseModel):
    role: Literal["user", "admin"]


class PredictBody(BaseModel):
    features: list[float]
    note: str = ""
    source: str = "local_hapt"


class LogCreateBody(BaseModel):
    activity: str
    confidence: float = 1.0
    note: str = ""
    source: str = "manual"

    @field_validator("activity")
    @classmethod
    def check_activity(cls, val):
        clean = val.strip()
        if not clean:
            raise ValueError("Activity cannot be empty")
        return clean


class LogUpdateBody(BaseModel):
    note: str
    activity: str | None = None
