from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, Field


class PropertyCreateRequest(BaseModel):
    category_id: int
    purpose_id: int

    title: str = Field(min_length=3, max_length=200)
    description: Optional[str] = None

    price: Decimal = Field(gt=0)
    currency: str = Field(default="UGX", max_length=10)

    country_id: int = 1
    district_id: Optional[int] = None
    city_id: Optional[int] = None
    area_id: Optional[int] = None

    address_text: Optional[str] = None

    latitude: Optional[float] = None
    longitude: Optional[float] = None

    bedrooms: Optional[int] = Field(default=None, ge=0)
    bathrooms: Optional[int] = Field(default=None, ge=0)
    toilets: Optional[int] = Field(default=None, ge=0)
    parking_spaces: Optional[int] = Field(default=None, ge=0)

    land_size: Optional[Decimal] = Field(default=None, ge=0)
    land_unit: Optional[str] = None

    building_size: Optional[Decimal] = Field(default=None, ge=0)
    building_unit: Optional[str] = None

    furnished: bool = False

    whatsapp_number: Optional[str] = None
    phone_number: Optional[str] = None


class PropertyUpdateRequest(BaseModel):
    category_id: Optional[int] = None
    purpose_id: Optional[int] = None

    title: Optional[str] = Field(
        default=None,
        min_length=3,
        max_length=200,
    )

    description: Optional[str] = None

    price: Optional[Decimal] = Field(default=None, gt=0)
    currency: Optional[str] = Field(default=None, max_length=10)

    country_id: Optional[int] = None
    district_id: Optional[int] = None
    city_id: Optional[int] = None
    area_id: Optional[int] = None

    address_text: Optional[str] = None

    latitude: Optional[float] = None
    longitude: Optional[float] = None

    bedrooms: Optional[int] = Field(default=None, ge=0)
    bathrooms: Optional[int] = Field(default=None, ge=0)
    toilets: Optional[int] = Field(default=None, ge=0)
    parking_spaces: Optional[int] = Field(default=None, ge=0)

    land_size: Optional[Decimal] = Field(default=None, ge=0)
    land_unit: Optional[str] = None

    building_size: Optional[Decimal] = Field(default=None, ge=0)
    building_unit: Optional[str] = None

    furnished: Optional[bool] = None

    whatsapp_number: Optional[str] = None
    phone_number: Optional[str] = None
