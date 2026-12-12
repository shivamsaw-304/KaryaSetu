import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from pymongo.errors import DuplicateKeyError
from pwdlib import PasswordHash

from app.core.auth import (
    bearer_scheme,
    get_current_user,
    issue_access_token,
    revoke_access_token,
)
from app.databse.connection import database
from app.schemas.user import (
    LoginRequest,
    PasswordResetConfirmation,
    PasswordResetRequest,
    ProfileRegistration,
    RegistrationResendRequest,
    RegistrationVerificationRequest,
)
from app.services.smtp_email import (
    EmailConfigurationError,
    EmailDeliveryError,
    get_smtp_config,
    send_password_reset_code,
    send_registration_verification_code,
)


router = APIRouter(prefix="/api/auth", tags=["Authentication"])
users_collection = database["users"]
registration_sessions = database["registration_sessions"]
password_hash = PasswordHash.recommended()
logger = logging.getLogger(__name__)
PASSWORD_RESET_COOLDOWN = timedelta(seconds=60)
PASSWORD_RESET_CODE_TTL = timedelta(minutes=10)
PASSWORD_RESET_SEND_WINDOW = timedelta(minutes=30)
MAX_PASSWORD_RESET_CODE_ATTEMPTS = 5
MAX_PASSWORD_RESET_CODE_RESENDS = 4
REGISTRATION_CODE_TTL = timedelta(minutes=10)
REGISTRATION_CODE_COOLDOWN = timedelta(seconds=60)
MAX_REGISTRATION_CODE_ATTEMPTS = 5
MAX_REGISTRATION_CODE_RESENDS = 3
PROFILE_COMPLETION_TOKEN_TTL = timedelta(minutes=30)

users_collection.create_index("email", unique=True, sparse=True)
users_collection.create_index("mobile", unique=True)
users_collection.create_index("user_id", unique=True, sparse=True)
registration_sessions.create_index("session_token_hash", unique=True)
registration_sessions.create_index("email", unique=True)
registration_sessions.create_index("mobile", unique=True)
registration_sessions.create_index("expires_at", expireAfterSeconds=0)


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
    response = {
        "user_id": profile.get("user_id", str(profile["_id"])),
        "name": " ".join(part for part in name_parts if part),
        "first_name": profile.get("first_name"),
        "middle_name": profile.get("middle_name"),
        "last_name": profile.get("last_name"),
        "email": profile.get("email"),
        "mobile": profile["mobile"],
        "role": profile["role"],
    }
    if profile["role"] == "helper":
        response["helper_profile_completed"] = profile.get(
            "helper_profile_completed",
            False,
        )
        if profile.get("helper_profile"):
            response["helper_profile"] = profile["helper_profile"]
    return response


def _generate_user_id(role: str):
    prefix = "CLI" if role == "client" else "HLP"
    return f"{prefix}-{uuid4().hex.upper()}"


def _issue_profile_completion_token(profile: dict):
    if profile["role"] != "helper" or profile.get("helper_profile_completed"):
        return None

    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    result = users_collection.update_one(
        {
            "_id": profile["_id"],
            "role": "helper",
            "helper_profile_completed": {"$ne": True},
        },
        {
            "$set": {
                "profile_completion_token_hash": token_hash,
                "profile_completion_token_expires_at": (
                    _now() + PROFILE_COMPLETION_TOKEN_TTL
                ),
            }
        },
    )
    return token if result.matched_count == 1 else None


def _start_registration(registration: ProfileRegistration, role: str):
    try:
        get_smtp_config()
    except EmailConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    email = str(registration.email).strip().lower()
    mobile = _normalize_phone(registration.mobile)

    existing = users_collection.find_one(
        {"$or": [{"email": email}, {"mobile": mobile}]}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or mobile number is already registered",
        )

    now = _now()
    pending_filter = {"$or": [{"email": email}, {"mobile": mobile}]}
    registration_sessions.delete_many(
        {**pending_filter, "expires_at": {"$lte": now}}
    )
    pending = registration_sessions.find_one(pending_filter)

    if pending and (pending["email"] != email or pending["mobile"] != mobile):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An unverified registration already uses this email or mobile number.",
        )
    if pending and pending.get("resend_count", 0) >= MAX_REGISTRATION_CODE_RESENDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification codes were sent. Start registration again later.",
        )

    session_id = secrets.token_urlsafe(32)
    code = f"{secrets.randbelow(1_000_000):06d}"
    session_token_hash = hashlib.sha256(session_id.encode("utf-8")).hexdigest()
    session_fields = {
        "session_token_hash": session_token_hash,
        "first_name": registration.first_name.strip(),
        "middle_name": registration.middle_name.strip() if registration.middle_name else None,
        "last_name": registration.last_name.strip(),
        "email": email,
        "mobile": mobile,
        "role": role,
        "password_hash": password_hash.hash(registration.password),
        "verification_code_hash": password_hash.hash(code),
        "expires_at": now + REGISTRATION_CODE_TTL,
        "last_sent_at": now,
        "attempts": 0,
        "resend_count": 0,
        "created_at": now,
    }

    try:
        if pending:
            update_result = registration_sessions.update_one(
                {
                    "_id": pending["_id"],
                    "last_sent_at": {"$lte": now - REGISTRATION_CODE_COOLDOWN},
                    "resend_count": {"$lt": MAX_REGISTRATION_CODE_RESENDS},
                },
                {
                    "$set": session_fields,
                    "$inc": {"resend_count": 1},
                },
            )
            if update_result.matched_count == 0:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Wait before requesting another verification code.",
                )
        else:
            session_fields["resend_count"] = 0
            registration_sessions.insert_one(session_fields)
    except DuplicateKeyError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An unverified registration already uses this email or mobile number.",
        ) from error

    try:
        send_registration_verification_code(email, code)
    except (EmailConfigurationError, EmailDeliveryError) as error:
        logger.error("Registration verification email delivery failed: %s", error)
        registration_sessions.delete_one({"session_token_hash": session_token_hash})
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not send the verification code. Check SMTP configuration and try again.",
        ) from error

    return {
        "success": True,
        "message": "A 6-digit verification code was sent to your email.",
        "registration_session_id": session_id,
    }


def _verify_registration(request: RegistrationVerificationRequest):
    now = _now()
    session_token_hash = hashlib.sha256(
        request.registration_session_id.encode("utf-8")
    ).hexdigest()
    pending = registration_sessions.find_one(
        {
            "session_token_hash": session_token_hash,
            "expires_at": {"$gt": now},
        }
    )
    if not pending:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration session is invalid or expired. Start registration again.",
        )
    if pending.get("attempts", 0) >= MAX_REGISTRATION_CODE_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect codes. Request a new verification code.",
        )

    if not password_hash.verify(request.code, pending["verification_code_hash"]):
        registration_sessions.update_one(
            {
                "_id": pending["_id"],
                "attempts": {"$lt": MAX_REGISTRATION_CODE_ATTEMPTS},
                "expires_at": {"$gt": now},
            },
            {"$inc": {"attempts": 1}},
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The verification code is incorrect.",
        )

    profile = {
        "user_id": _generate_user_id(pending["role"]),
        "first_name": pending["first_name"],
        "middle_name": pending.get("middle_name"),
        "last_name": pending["last_name"],
        "email": pending["email"],
        "email_verified": True,
        "mobile": pending["mobile"],
        "role": pending["role"],
        "password_hash": pending["password_hash"],
        "created_at": now,
        "updated_at": now,
    }
    if pending["role"] == "helper":
        profile["helper_profile_completed"] = False

    try:
        result = users_collection.insert_one(profile)
    except DuplicateKeyError:
        registration_sessions.delete_one({"_id": pending["_id"]})
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email, mobile number or user ID is already registered",
        ) from None

    profile["_id"] = result.inserted_id
    registration_sessions.delete_one({"_id": pending["_id"]})
    response = {
        "success": True,
        "message": f"{pending['role'].capitalize()} registered successfully",
        "user": _profile_response(profile),
        "access_token": issue_access_token(profile),
        "token_type": "Bearer",
    }
    completion_token = _issue_profile_completion_token(profile)
    if completion_token:
        response["profile_completion_token"] = completion_token
    return response


@router.get("/me")
def get_authenticated_user(current_user: dict = Depends(get_current_user)):
    response = {
        "success": True,
        "user": _profile_response(current_user),
    }
    completion_token = _issue_profile_completion_token(current_user)
    if completion_token:
        response["profile_completion_token"] = completion_token
    return response


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    if credentials:
        revoke_access_token(credentials.credentials)
    return {
        "success": True,
        "message": "Logged out successfully.",
    }


def _resend_registration_code(request: RegistrationResendRequest):
    try:
        get_smtp_config()
    except EmailConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    now = _now()
    session_token_hash = hashlib.sha256(
        request.registration_session_id.encode("utf-8")
    ).hexdigest()
    pending = registration_sessions.find_one(
        {
            "session_token_hash": session_token_hash,
            "expires_at": {"$gt": now},
        }
    )
    if not pending:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration session is invalid or expired. Start registration again.",
        )
    if pending.get("resend_count", 0) >= MAX_REGISTRATION_CODE_RESENDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification codes were sent. Start registration again later.",
        )

    code = f"{secrets.randbelow(1_000_000):06d}"
    update_result = registration_sessions.update_one(
        {
            "_id": pending["_id"],
            "expires_at": {"$gt": now},
            "last_sent_at": {"$lte": now - REGISTRATION_CODE_COOLDOWN},
            "resend_count": {"$lt": MAX_REGISTRATION_CODE_RESENDS},
        },
        {
            "$set": {
                "verification_code_hash": password_hash.hash(code),
                "expires_at": now + REGISTRATION_CODE_TTL,
                "last_sent_at": now,
                "attempts": 0,
            },
            "$inc": {"resend_count": 1},
        },
    )
    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Wait 60 seconds before requesting another verification code.",
        )

    try:
        send_registration_verification_code(pending["email"], code)
    except (EmailConfigurationError, EmailDeliveryError) as error:
        logger.error("Registration verification email delivery failed: %s", error)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not send the verification code. Try again later.",
        ) from error

    return {
        "success": True,
        "message": "A new 6-digit verification code was sent to your email.",
    }


def _password_reset_response():
    return {
        "success": True,
        "message": "If an account exists for that email, a 6-digit reset code will be sent.",
    }


@router.post("/password/forgot", status_code=status.HTTP_202_ACCEPTED)
def request_password_reset(request: PasswordResetRequest):
    try:
        get_smtp_config()
    except EmailConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

    email = str(request.email).strip().lower()
    profile = users_collection.find_one({"email": email})
    if not profile:
        return _password_reset_response()

    now = _now()
    expired_send_window = users_collection.update_one(
        {
            "_id": profile["_id"],
            "password_reset_sent_at": {
                "$lte": now - PASSWORD_RESET_SEND_WINDOW
            },
        },
        {"$set": {"password_reset_resend_count": 0}},
    )
    if expired_send_window.matched_count:
        profile = users_collection.find_one({"_id": profile["_id"]})

    if profile.get("password_reset_resend_count", 0) >= MAX_PASSWORD_RESET_CODE_RESENDS:
        return _password_reset_response()

    code = f"{secrets.randbelow(1_000_000):06d}"
    code_hash = password_hash.hash(code)
    update_result = users_collection.update_one(
        {
            "_id": profile["_id"],
            "$and": [
                {
                    "$or": [
                        {"password_reset_sent_at": {"$exists": False}},
                        {
                            "password_reset_sent_at": {
                                "$lte": now - PASSWORD_RESET_COOLDOWN
                            }
                        },
                    ]
                },
                {
                    "$or": [
                        {"password_reset_resend_count": {"$exists": False}},
                        {
                            "password_reset_resend_count": {
                                "$lt": MAX_PASSWORD_RESET_CODE_RESENDS
                            }
                        },
                    ]
                },
            ],
        },
        {
            "$set": {
                "password_reset_code_hash": code_hash,
                "password_reset_expires_at": now + PASSWORD_RESET_CODE_TTL,
                "password_reset_sent_at": now,
                "password_reset_attempts": 0,
            },
            "$inc": {"password_reset_resend_count": 1},
            "$unset": {"password_reset_token_hash": ""},
        },
    )
    if update_result.matched_count == 0:
        return _password_reset_response()

    try:
        send_password_reset_code(email, code)
    except EmailDeliveryError as error:
        logger.error("Password reset email delivery failed: %s", error)
        users_collection.update_one(
            {
                "_id": profile["_id"],
                "password_reset_code_hash": code_hash,
            },
            {
                "$unset": {
                    "password_reset_code_hash": "",
                    "password_reset_expires_at": "",
                    "password_reset_attempts": "",
                }
            },
        )

    return _password_reset_response()


@router.post("/password/reset")
def reset_password(request: PasswordResetConfirmation):
    now = _now()
    email = str(request.email).strip().lower()
    profile = users_collection.find_one({"email": email})
    if not profile or "password_reset_code_hash" not in profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code is invalid or expired.",
        )
    if profile.get("password_reset_attempts", 0) >= MAX_PASSWORD_RESET_CODE_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect codes. Request a new reset code.",
        )

    active_reset = users_collection.find_one(
        {
            "_id": profile["_id"],
            "password_reset_expires_at": {"$gt": now},
        }
    )
    if not active_reset:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code is invalid or expired.",
        )

    code_hash = active_reset["password_reset_code_hash"]
    if not password_hash.verify(request.code, code_hash):
        users_collection.update_one(
            {
                "_id": profile["_id"],
                "password_reset_code_hash": code_hash,
                "password_reset_expires_at": {"$gt": now},
                "password_reset_attempts": {"$lt": MAX_PASSWORD_RESET_CODE_ATTEMPTS},
            },
            {"$inc": {"password_reset_attempts": 1}},
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code is incorrect.",
        )

    update_result = users_collection.update_one(
        {
            "_id": profile["_id"],
            "password_reset_code_hash": code_hash,
            "password_reset_expires_at": {"$gt": now},
            "password_reset_attempts": {"$lt": MAX_PASSWORD_RESET_CODE_ATTEMPTS},
        },
        {
            "$set": {
                "password_hash": password_hash.hash(request.password),
                "updated_at": now,
            },
            "$unset": {
                "password_reset_token_hash": "",
                "password_reset_code_hash": "",
                "password_reset_expires_at": "",
                "password_reset_sent_at": "",
                "password_reset_attempts": "",
                "password_reset_resend_count": "",
            },
        },
    )
    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code is invalid or expired.",
        )

    return {
        "success": True,
        "message": "Password reset successfully. You can log in now.",
    }


@router.post("/register/client", status_code=status.HTTP_202_ACCEPTED)
def register_client(registration: ProfileRegistration):
    return _start_registration(registration, "client")


@router.post("/register/helper", status_code=status.HTTP_202_ACCEPTED)
def register_helper(registration: ProfileRegistration):
    return _start_registration(registration, "helper")


@router.post("/register/verify", status_code=status.HTTP_201_CREATED)
def verify_registration(request: RegistrationVerificationRequest):
    return _verify_registration(request)


@router.post("/register/resend", status_code=status.HTTP_202_ACCEPTED)
def resend_registration_code(request: RegistrationResendRequest):
    return _resend_registration_code(request)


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

    response = {
        "success": True,
        "user": _profile_response(profile),
        "access_token": issue_access_token(profile),
        "token_type": "Bearer",
    }
    completion_token = _issue_profile_completion_token(profile)
    if completion_token:
        response["profile_completion_token"] = completion_token
    return response


@router.get("/me")
def get_authenticated_user(current_user: dict = Depends(get_current_user)):
    response = {
        "success": True,
        "user": _profile_response(current_user),
    }
    completion_token = _issue_profile_completion_token(current_user)
    if completion_token:
        response["profile_completion_token"] = completion_token
    return response


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    if credentials:
        revoke_access_token(credentials.credentials)
    return {
        "success": True,
        "message": "Logged out successfully.",
    }
