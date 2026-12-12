
from datetime import date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class ProfileRegistration(BaseModel):
    first_name: str = Field(min_length=2, max_length=50)
    middle_name: str | None = Field(default=None, max_length=50)
    last_name: str = Field(min_length=2, max_length=50)
    email: EmailStr
    mobile: str = Field(min_length=8, max_length=20)
    password: str = Field(min_length=8, max_length=128)


class RegistrationVerificationRequest(BaseModel):
    registration_session_id: str = Field(min_length=32, max_length=128)
    code: str = Field(pattern=r"^\d{6}$")


class RegistrationResendRequest(BaseModel):
    registration_session_id: str = Field(min_length=32, max_length=128)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=128)
    password: str = Field(min_length=8, max_length=128)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirmation(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^\d{6}$")
    password: str = Field(min_length=8, max_length=128)


class HelperProfileDetails(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    mobile: str = Field(
        min_length=8,
        max_length=20,
        pattern=r"^\+?[0-9\s()-]{8,20}$",
    )
    languages: list[str] = Field(min_length=1, max_length=12)
    email: EmailStr | None = None
    pincode: str = Field(pattern=r"^\d{6}$")
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    area: str = Field(min_length=2, max_length=100)
    skills: list[
        Literal[
            "Cooking",
            "House cleaning",
            "Laundry & ironing",
            "Child care",
            "Elderly care",
            "Other",
        ]
    ] = Field(min_length=1, max_length=6)
    work_experience: Literal[
        "No experience",
        "Less than 1 year",
        "1-3 years",
        "3-5 years",
        "5+ years",
    ]
    other_skills: str | None = Field(default=None, max_length=300)
    preferred_work_type: Literal[
        "Full-time",
        "Part-time",
        "One-time jobs",
        "Flexible",
    ]
    available_from: date
    available_days: list[
        Literal["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    ] = Field(min_length=1, max_length=7)
