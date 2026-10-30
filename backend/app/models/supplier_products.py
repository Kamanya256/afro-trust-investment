from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SupplierProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: UUID

    price: Decimal = Field(
        ge=0,
        max_digits=14,
        decimal_places=2,
    )

    stock_quantity: Decimal | None = Field(
        default=None,
        ge=0,
    )

    stock_status: Literal[
        "available",
        "low_stock",
        "out_of_stock",
        "preorder",
    ] = "available"

    delivery_available: bool = False

    minimum_order_quantity: Decimal = Field(
        default=Decimal("1"),
        gt=0,
    )

    sku: str | None = Field(
        default=None,
        max_length=100,
    )
