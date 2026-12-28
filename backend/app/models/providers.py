from pydantic import ConfigDict
from pydantic import EmailStr
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ProviderRegistrationCreate(BaseModel):
    provider_kind: Literal[
        "individual",
        "business",
        "company",
        "organization",
    ]

    display_name: str = Field(
        min_length=2,
        max_length=5000
    )

    business_name: str | None = Field(
        default=None,
        max_length=200
    )

    bio: str | None = Field(
        default=None,
        max_length=2000
    )

    public_phone: str | None = Field(
        default=None,
        max_length=30
    )

    public_whatsapp: str | None = Field(
        default=None,
        max_length=30
    )

    public_email: str | None = Field(
        default=None,
        max_length=254
    )

    activity_category_ids: list[int] = Field(
        min_length=1,
        max_length=20
    )

    @field_validator("display_name")
    @classmethod
    def validate_display_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError(
                "Display name must contain at least two characters."
            )

        return value

    @field_validator("activity_category_ids")
    @classmethod
    def validate_activities(cls, values: list[int]) -> list[int]:
        if any(value <= 0 for value in values):
            raise ValueError(
                "Activity category IDs must be positive integers."
            )

        if len(values) != len(set(values)):
            raise ValueError(
                "Duplicate activity categories are not allowed."
            )

        return values



class ProviderProfileUpdate(BaseModel):
    """Business information that suppliers may update."""

    display_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150,
    )

    bio: str | None = Field(
        default=None,
        max_length=3000,
    )

    public_phone: str | None = Field(
        default=None,
        max_length=30,
    )

    public_whatsapp: str | None = Field(
        default=None,
        max_length=30,
    )

    public_email: EmailStr | None = None

    website_url: str | None = Field(
        default=None,
        max_length=500,
    )

    physical_address: str | None = Field(
        default=None,
        max_length=500,
    )

    model_config = ConfigDict(extra="forbid")
