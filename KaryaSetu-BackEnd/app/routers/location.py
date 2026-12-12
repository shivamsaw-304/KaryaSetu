from fastapi import APIRouter, HTTPException, Query, status

from app.services.geocoding import (
    GeocodingServiceError,
    reverse_geocode,
    search_addresses,
)


router = APIRouter(prefix="/api/location", tags=["Location search"])


@router.get("/search")
def search_location_addresses(
    q: str = Query(min_length=3, max_length=200),
):
    try:
        return {"results": search_addresses(q.strip())}
    except GeocodingServiceError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        ) from error


@router.get("/reverse")
def reverse_location(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
):
    try:
        return reverse_geocode(latitude, longitude)
    except GeocodingServiceError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        ) from error
