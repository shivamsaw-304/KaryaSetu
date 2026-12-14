import hashlib
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Path, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.auth import get_current_user
from app.databse.connection import database
from app.schemas.user import HelperProfileDetails
from app.services.pincode_lookup import (
    PincodeLookupError,
    PincodeNotFound,
    get_pincode_offices,
)


router = APIRouter(prefix="/api/helpers", tags=["Helper profile"])
users_collection = database["users"]
bearer_scheme = HTTPBearer(auto_error=False)


@router.get("/pincodes/{pincode}")
def lookup_pincode(pincode: str = Path(pattern=r"^\d{6}$")):
    try:
        return get_pincode_offices(pincode)
    except PincodeNotFound as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
    except PincodeLookupError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        ) from error


@router.put("/profile")
def save_helper_profile(
    details: HelperProfileDetails,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Profile completion authorization is required.",
        )

    token_hash = hashlib.sha256(
        credentials.credentials.encode("utf-8")
    ).hexdigest()
    now = datetime.now(timezone.utc)
    query = {
        "profile_completion_token_hash": token_hash,
        "profile_completion_token_expires_at": {"$gt": now},
        "role": "helper",
        "helper_profile_completed": {"$ne": True},
    }
    profile = users_collection.find_one(query)
    if not profile:
        try:
            auth_user = get_current_user(credentials)
        except HTTPException:
            auth_user = None
        if (
            auth_user
            and auth_user.get("role") == "helper"
            and not auth_user.get("helper_profile_completed")
        ):
            profile = auth_user
            query = {
                "role": "helper",
                "helper_profile_completed": {"$ne": True},
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Profile completion session is invalid or expired. Sign in again.",
            )

    normalized_mobile = "".join(
        character for character in details.mobile if character.isdigit()
    )
    if details.mobile.startswith("+"):
        normalized_mobile = f"+{normalized_mobile}"
    else:
        normalized_mobile = f"+91{normalized_mobile}"

    helper_profile = details.model_dump(mode="json")
    helper_profile["mobile"] = normalized_mobile
    update_result = users_collection.update_one(
        {"_id": profile["_id"], **query},
        {
            "$set": {
                "helper_profile": helper_profile,
                "helper_profile_completed": True,
                "updated_at": now,
            },
            "$unset": {
                "profile_completion_token_hash": "",
                "profile_completion_token_expires_at": "",
            },
        },
    )
    if update_result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Profile completion session is invalid or expired. Sign in again.",
        )

    return {
        "success": True,
        "message": "Helper profile saved successfully.",
        "user": {
            "user_id": profile["user_id"],
            "role": "helper",
            "helper_profile_completed": True,
            "helper_profile": helper_profile,
        },
    }
