from typing import Literal

from pydantic import BaseModel, EmailStr, Field, model_validator


AccountRole = Literal["customer"]


class RegisterRequest(BaseModel):
    full_name: str = Field(
        ...,
        min_length=2,
        max_length=150,
    )

    email: EmailStr

    phone: str | None = Field(
        default=None,
        min_length=7,
        max_length=30,
    )

    whatsapp_number: str | None = Field(
        default=None,
        max_length=30,
    )

    role: AccountRole = "customer"
    signup_intent: Literal["customer", "broker", "supplier", "professional"] = "customer"

    password: str = Field(
        ...,
        min_length=8,
        max_length=128,
    )

    confirm_password: str = Field(
        ...,
        min_length=8,
        max_length=128,
    )

    accept_terms: bool
    accept_privacy: bool

    @model_validator(mode="after")
    def validate_registration(self):
        self.full_name = self.full_name.strip()
        if len(self.full_name) < 2:
            raise ValueError("Enter a valid full name.")
        if self.password != self.confirm_password:
            raise ValueError(
                "Password and confirmation password do not match."
            )

        if not self.accept_terms:
            raise ValueError(
                "You must accept the Terms and Conditions."
            )

        if not self.accept_privacy:
            raise ValueError(
                "You must accept the Privacy Policy."
            )

        return self


class LoginRequest(BaseModel):
    email: EmailStr

    password: str = Field(
        ...,
        min_length=1,
        max_length=128,
    )
