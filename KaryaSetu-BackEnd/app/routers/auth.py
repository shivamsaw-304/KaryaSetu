import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, HTTPException, status
from pymongo.errors import DuplicateKeyError
from pwdlib import PasswordHash

from app.databse.connection import database
from app.schemas.user import (
    LoginRequest,
    PasswordResetConfirmation,
    PasswordResetRequest,
    ProfileRegistration,
)
from app.services.password_reset_email import (
    PasswordResetEmailConfigurationError,
    PasswordResetEmailDeliveryError,
    get_password_reset_email_config,
    send_password_reset_email,
)


router = APIRouter(prefix="/api/auth", tags=["Authentication"])
users_collection = database["users"]
password_hash = PasswordHash.recommended()
logger = logging.getLogger(__name__)
PASSWORD_RESET_TTL = timedelta(minutes=20)
PASSWORD_RESET_COOLDOWN = timedelta(seconds=60)

users_collection.create_index("email", unique=True, sparse=True)
users_collection.create_index("mobile", unique=True)
users_collection.create_index("user_id", unique=True, sparse=True)


def _now():
    return datetime.now(timezone.utc)


def _normalize_phone(phone: str):
    digits = "".join(character for character in phone if character.isdigit())
    if phone.startswith("+"):
        return f"+{digits}"
    return f"+91{digits}"


def _profile_response(profile: dict):
    name_parts = [
        profile.get("first_name"),
        profile.get("middle_name"),
        profile.get("last_name"),
    ]
    return {
        "user_id": profile.get("user_id", str(profile["_id"])),
        "name": " ".join(part for part in name_parts if part),
        "first_name": profile.get("first_name"),
        "middle_name": profile.get("middle_name"),
        "last_name": profile.get("last_name"),
        "email": profile.get("email"),
        "mobile": profile["mobile"],
        "role": profile["role"],
    }


def _generate_user_id(role: str):
    prefix = "CLI" if role == "client" else "HLP"
    return f"{prefix}-{uuid4().hex.upper()}"


def _register_user(registration: ProfileRegistration, role: str):
    email = str(registration.email).lower() if registration.email else None
    mobile = _normalize_phone(registration.mobile)

    duplicate_filters = [{"mobile": mobile}]
    if email:
        duplicate_filters.append({"email": email})

    existing = users_collection.find_one({"$or": duplicate_filters})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or mobile number is already registered",
        )

    user_id = _generate_user_id(role)
    profile = {
        "user_id": user_id,
        "first_name": registration.first_name.strip(),
        "middle_name": registration.middle_name.strip() if registration.middle_name else None,
        "last_name": registration.last_name.strip(),
        "mobile": mobile,
        "role": role,
        "password_hash": password_hash.hash(registration.password),
        "created_at": _now(),
        "updated_at": _now(),
    }
    if email:
        profile["email"] = email

    try:
        result = users_collection.insert_one(profile)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email, mobile number or user ID is already registered",
        )

    profile["_id"] = result.inserted_id
    return {
        "success": True,
        "message": f"{role.capitalize()} registered successfully",
        "user": _profile_response(profile),
    }


def _password_reset_response():
    return {
        "success": True,
        "message": "If an account exists for that email, a reset link will be sent.",
    }


@router.post("/password/forgot", status_code=status.HTTP_202_ACCEPTED)
def request_password_reset(request: PasswordResetRequest):
    try:
        get_password_reset_email_config()
    except PasswordResetEmailConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    email = str(request.email).strip().lower()
    profile = users_collection.find_one({"email": email})
    if not profile:
        return _password_reset_response()

    now = _now()
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    update_result = users_collection.update_one(
        {
            "_id": profile["_id"],
            "$or": [
                {"password_reset_sent_at": {"$exists": False}},
                {
                    "password_reset_sent_at": {
                        "$lte": now - PASSWORD_RESET_COOLDOWN
                    }
                },
            ],
        },
        {
            "$set": {
                "password_reset_token_hash": token_hash,
                "password_reset_expires_at": now + PASSWORD_RESET_TTL,
                "password_reset_sent_at": now,
            }
        },
    )
    if update_result.matched_count == 0:
        return _password_reset_response()

    try:
        send_password_reset_email(email, token)
    except PasswordResetEmailDeliveryError as error:
        logger.error("Password reset email delivery failed: %s", error)
        users_collection.update_one(
            {
                "_id": profile["_id"],
                "password_reset_token_hash": token_hash,
            },
            {
                "$unset": {
                    "password_reset_token_hash": "",
                    "password_reset_expires_at": "",
                    "password_reset_sent_at": "",
                }
            },
        )

    return _password_reset_response()


@router.post("/password/reset")
def reset_password(request: PasswordResetConfirmation):
    now = _now()
    token_hash = hashlib.sha256(request.token.encode("utf-8")).hexdigest()
    profile = users_collection.find_one(
        {
            "password_reset_token_hash": token_hash,
            "password_reset_expires_at": {"$gt": now},
        }
    )
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset link is invalid or expired.",
        )

    update_result = users_collection.update_one(
        {
            "_id": profile["_id"],
            "password_reset_token_hash": token_hash,
            "password_reset_expires_at": {"$gt": now},
        },
        {
            "$set": {
                "password_hash": password_hash.hash(request.password),
                "updated_at": now,
            },
            "$unset": {
                "password_reset_token_hash": "",
                "password_reset_expires_at": "",
                "password_reset_sent_at": "",
            },
        },
    )
    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset link is invalid or expired.",
        )

    return {"success": True, "message": "Password reset successfully. You can log in now."}


@router.post("/register/client", status_code=status.HTTP_201_CREATED)
def register_client(registration: ProfileRegistration):
    return _register_user(registration, "client")


@router.post("/register/helper", status_code=status.HTTP_201_CREATED)
def register_helper(registration: ProfileRegistration):
    return _register_user(registration, "helper")


@router.post("/login")
def login(credentials: LoginRequest):
    identifier = credentials.identifier.strip()
    if "@" in identifier:
        profile = users_collection.find_one({"email": identifier.lower()})
    else:
        profile = users_collection.find_one({"mobile": _normalize_phone(identifier)})
    if not profile or not password_hash.verify(credentials.password, profile["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/mobile number or password",
        )

    return _profile_response(profile)
