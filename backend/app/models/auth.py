from typing import Literal,Optional
from pydantic import BaseModel,EmailStr,Field
class RegisterRequest(BaseModel):
    full_name:str=Field(min_length=2,max_length=120)
    email:EmailStr
    password:str=Field(min_length=8)
    phone:Optional[str]=None
    whatsapp_number:Optional[str]=None
    role:Literal['customer','broker']='customer'
class LoginRequest(BaseModel):
    email:EmailStr
    password:str
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


AccountRole = Literal[
    "customer",
    "broker",
    "property_owner",
]


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr

    phone: Optional[str] = None
    whatsapp_number: Optional[str] = None

    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    role: AccountRole = "customer"

    accept_terms: bool
    accept_privacy: bool

    @model_validator(mode="after")
    def validate_registration(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")

        if not self.accept_terms:
            raise ValueError(
                "You must accept the Terms & Conditions."
            )

        if not self.accept_privacy:
            raise ValueError(
                "You must accept the Privacy Policy."
            )

        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
