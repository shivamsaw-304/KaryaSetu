from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import get_current_user, require_role
from app.databse.connection import database
from app.schemas.geo import HelperAvailabilityUpdate, ProfileLocationUpdate


router = APIRouter(tags=["Profile"])
users_collection = database["users"]


@router.get("/api/profile/location")
def get_profile_location(
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] == "helper":
        helper_profile = current_user.get("helper_profile") or {}
        return {
            "location": helper_profile.get("location"),
            "address": helper_profile.get("address"),
            "service_radius_km": helper_profile.get("service_radius_km", 5),
            "is_available": helper_profile.get("is_available", False),
        }
    if current_user["role"] == "client":
        return {
            "location": current_user.get("location"),
            "address": current_user.get("address"),
        }
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="This account role cannot manage a location.",
    )


@router.put("/api/profile/location")
def update_profile_location(
    details: ProfileLocationUpdate,
    current_user: dict = Depends(get_current_user),
):
    address = details.address.strip()
    if not address:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Address cannot be empty.",
        )

    location = details.location.model_dump(mode="json")
    update_fields = {"updated_at": datetime.now(timezone.utc)}
    if current_user["role"] == "helper":
        helper_profile = current_user.get("helper_profile") or {}
        update_fields.update({
            "helper_profile.location": location,
            "helper_profile.address": address,
            "helper_profile.service_radius_km": (
                details.service_radius_km
                or helper_profile.get("service_radius_km", 5)
            ),
        })
        query = {"_id": current_user["_id"], "role": "helper"}
    elif current_user["role"] == "client":
        if details.service_radius_km is not None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Service radius is only available to Helpers.",
            )
        update_fields.update({"location": location, "address": address})
        query = {"_id": current_user["_id"], "role": "client"}
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account role cannot manage a location.",
        )

    result = users_collection.update_one(query, {"$set": update_fields})
    if result.matched_count != 1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The user profile could not be found.",
        )

    response = {"location": location, "address": address}
    if current_user["role"] == "helper":
        response["service_radius_km"] = update_fields[
            "helper_profile.service_radius_km"
        ]
    return response


@router.put("/api/helper/availability")
def update_helper_availability(
    details: HelperAvailabilityUpdate,
    current_user: dict = Depends(require_role("helper")),
):
    helper_profile = current_user.get("helper_profile") or {}
    if details.is_available and not (
        helper_profile.get("location") and helper_profile.get("address")
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Save a service location before becoming available.",
        )

    result = users_collection.update_one(
        {"_id": current_user["_id"], "role": "helper"},
        {
            "$set": {
                "helper_profile.is_available": details.is_available,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    if result.matched_count != 1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The Helper profile could not be found.",
        )
    return {"is_available": details.is_available}
