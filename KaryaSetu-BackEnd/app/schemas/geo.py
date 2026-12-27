from datetime import date
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    FiniteFloat,
    field_validator,
    model_validator,
)

TASK_PAYOUT_POLICIES = {
    "House cleaning": {"basis": "hourly", "minimum": 100, "maximum": 150},
    "Cooking": {"basis": "hourly", "minimum": 120, "maximum": 180},
    "Gardening": {"basis": "hourly", "minimum": 100, "maximum": 150},
    "Loading/unloading": {"basis": "daily", "minimum": 600, "maximum": 900},
    "General helper": {"basis": "daily", "minimum": 550, "maximum": 750},
    "Skilled maintenance": {"basis": "hourly", "minimum": 150, "maximum": 250},
    "Deep cleaning": {"basis": "per_task", "minimum": 500, "maximum": 1200},
    "Other": {"basis": "hourly", "minimum": 150, "maximum": None},
    "Home cleaning": {"basis": "hourly", "minimum": 100, "maximum": 150},
    "Cooking assistance": {"basis": "hourly", "minimum": 120, "maximum": 180},
    "Garden maintenance": {"basis": "hourly", "minimum": 100, "maximum": 150},
    "Plumbing": {"basis": "hourly", "minimum": 150, "maximum": 250},
    "Electrical": {"basis": "hourly", "minimum": 150, "maximum": 250},
    "Carpentry": {"basis": "hourly", "minimum": 150, "maximum": 250},
}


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
        "House cleaning",
        "Cooking",
        "Gardening",
        "Loading/unloading",
        "General helper",
        "Skilled maintenance",
        "Deep cleaning",
        "Other",
        "Home cleaning",
        "Cooking assistance",
        "Garden maintenance",
        "Plumbing",
        "Electrical",
        "Carpentry",
    ]
    required_date: date
    required_time: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    budget: FiniteFloat = Field(gt=0, le=10_000_000)
    location: GeoJSONPoint
    address: str = Field(min_length=3, max_length=300)

    @field_validator("budget", mode="before")
    @classmethod
    def require_numeric_budget(cls, budget):
        if isinstance(budget, bool) or not isinstance(budget, (int, float)):
            raise ValueError("Budget must be a number.")
        return budget

    @model_validator(mode="after")
    def validate_payout_rate(self):
        policy = TASK_PAYOUT_POLICIES[self.category]
        unit = {
            "hourly": "hour",
            "daily": "day",
            "per_task": "task",
        }[policy["basis"]]
        if self.budget < policy["minimum"]:
            raise ValueError(
                f"Payout for {self.category} must be at least "
                f"Rs. {policy['minimum']} per {unit}."
            )
        maximum = policy["maximum"]
        if maximum is not None and self.budget > maximum:
            raise ValueError(
                f"Payout for {self.category} cannot exceed Rs. {maximum} per {unit}."
            )
        return self

    @field_validator("required_date")
    @classmethod
    def validate_required_date(cls, required_date: date):
        if required_date < date.today():
            raise ValueError("Required date cannot be in the past.")
        return required_date


class TaskOtpSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")

    otp: str = Field(pattern=r"^\d{6}$")
