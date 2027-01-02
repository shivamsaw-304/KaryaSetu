import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.databse.connection import database


JWT_SECRET = (os.getenv("JWT_SECRET") or "").strip()
if not JWT_SECRET:
    raise RuntimeError(
        "JWT_SECRET is missing or empty. Set JWT_SECRET in KaryaSetu-BackEnd/.env."
    )

JWT_ALGORITHM = (os.getenv("JWT_ALGORITHM") or "HS256").strip()
ACCESS_TOKEN_TTL = timedelta(days=30)

users_collection = database["users"]
auth_sessions_collection = database["auth_sessions"]
bearer_scheme = HTTPBearer(auto_error=False)

auth_sessions_collection.create_index("token_hash", unique=True)
auth_sessions_collection.create_index("expires_at", expireAfterSeconds=0)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_access_token(profile: dict) -> str:
    now = datetime.now(timezone.utc)
    expires_at = now + ACCESS_TOKEN_TTL
    jti = secrets.token_urlsafe(24)
    payload = {
        "sub": profile.get("user_id", str(profile["_id"])),
        "uid": str(profile["_id"]),
        "role": profile["role"],
        "jti": jti,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    auth_sessions_collection.insert_one({
        "token_hash": _hash_token(token),
        "jti": jti,
        "user_id": profile["_id"],
        "role": profile["role"],
        "created_at": now,
        "expires_at": expires_at,
    })
    return token


def revoke_access_token(token: str) -> None:
    if not token:
        return
    auth_sessions_collection.delete_one({"token_hash": _hash_token(token)})


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat"]},
        )
    except jwt.InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication session is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token type is invalid.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:

    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    decode_access_token(credentials.credentials)
    token_hash = _hash_token(credentials.credentials)
    session = auth_sessions_collection.find_one({
        "token_hash": token_hash,
        "expires_at": {"$gt": datetime.now(timezone.utc)},
    })
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication session is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    profile = users_collection.find_one({"_id": session["user_id"]})
    if not profile:
        auth_sessions_collection.delete_one({"_id": session["_id"]})
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The account for this session no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return profile


def require_role(*allowed_roles: str):
    def role_dependency(
        current_user: dict = Depends(get_current_user),
    ) -> dict:
        if current_user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account role cannot access this resource.",
            )
        return current_user

    return role_dependency
