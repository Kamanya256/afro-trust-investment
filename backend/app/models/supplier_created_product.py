from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class SupplierCreatedProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=3, max_length=200)
    category_id: int = Field(gt=0)
    unit_id: int = Field(gt=0)
    brand_id: int | None = Field(default=None, gt=0)

    description: str | None = Field(default=None, max_length=5000)
    specifications: dict[str, Any] = Field(default_factory=dict)

    price: Decimal = Field(ge=0)
    stock_quantity: Decimal | None = Field(default=None, ge=0)

    stock_status: Literal[
        "available",
        "low_stock",
        "out_of_stock",
        "preorder",
    ] = "available"

    delivery_available: bool = False
    minimum_order_quantity: Decimal = Field(default=Decimal("1"), gt=0)
    sku: str | None = Field(default=None, max_length=120)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return " ".join(value.split())

    @field_validator("description", "sku")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()
        return value or None
