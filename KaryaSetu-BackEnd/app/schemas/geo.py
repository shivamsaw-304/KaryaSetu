from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, field_validator


class GeoJSONPoint(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["Point"] = "Point"
    coordinates: tuple[FiniteFloat, FiniteFloat]

    @field_validator("coordinates", mode="before")
    @classmethod
    def require_numeric_coordinates(cls, coordinates):
        if (
            not isinstance(coordinates, (list, tuple))
            or len(coordinates) != 2
            or any(
                isinstance(coordinate, bool)
                or not isinstance(coordinate, (int, float))
                for coordinate in coordinates
            )
        ):
            raise ValueError("Coordinates must contain two numeric values.")
        return coordinates

    @field_validator("coordinates")
    @classmethod
    def validate_coordinates(cls, coordinates: tuple[float, float]):
        longitude, latitude = coordinates
        if not -180 <= longitude <= 180:
            raise ValueError("Longitude must be between -180 and 180.")
        if not -90 <= latitude <= 90:
            raise ValueError("Latitude must be between -90 and 90.")
        return coordinates


class ProfileLocationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    location: GeoJSONPoint
    address: str = Field(min_length=3, max_length=300)
    service_radius_km: Literal[2, 5, 10, 20] | None = None

    @field_validator("service_radius_km", mode="before")
    @classmethod
    def require_numeric_service_radius(cls, radius):
        if radius is not None and (isinstance(radius, bool) or not isinstance(radius, int)):
            raise ValueError("Service radius must be a number.")
        return radius


class HelperAvailabilityUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    is_available: bool


class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=3000)
    category: Literal[
        "Home cleaning",
        "Cooking assistance",
        "Garden maintenance",
        "Plumbing",
        "Electrical",
        "Carpentry",
    ]
    required_date: date
    required_time: Literal[
        "Morning (8:00 AM - 12:00 PM)",
        "Afternoon (12:00 PM - 4:00 PM)",
        "Evening (4:00 PM - 8:00 PM)",
    ]
    budget: FiniteFloat = Field(gt=0, le=10_000_000)
    location: GeoJSONPoint
    address: str = Field(min_length=3, max_length=300)

    @field_validator("budget", mode="before")
    @classmethod
    def require_numeric_budget(cls, budget):
        if isinstance(budget, bool) or not isinstance(budget, (int, float)):
            raise ValueError("Budget must be a number.")
        return budget

    @field_validator("required_date")
    @classmethod
    def validate_required_date(cls, required_date: date):
        if required_date < date.today():
            raise ValueError("Required date cannot be in the past.")
        return required_date


class TaskOtpSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")

    otp: str = Field(pattern=r"^\d{6}$")
