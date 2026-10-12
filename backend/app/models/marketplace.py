from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class MarketplaceRequestItem(BaseModel):
    item_kind: Literal["product", "service"]
    product_id: UUID | None = None
    professional_service_id: UUID | None = None
    description: str = Field(min_length=2, max_length=2000)
    quantity: Decimal = Field(default=Decimal("1"), gt=0, le=1000000)

    @model_validator(mode="after")
    def validate_item(self):
        if self.item_kind == "product":
            if self.product_id is None or self.professional_service_id is not None:
                raise ValueError("Product items require only product_id.")
        else:
            if self.professional_service_id is None or self.product_id is not None:
                raise ValueError(
                    "Service items require only professional_service_id."
                )
        return self


class MarketplaceRequestCreate(BaseModel):
    request_type: Literal[
        "construction",
        "materials",
        "architecture",
        "surveying",
        "valuation",
        "title_processing",
        "property_management",
        "inspection",
        "other",
    ]
    subject: str = Field(min_length=2, max_length=200)
    message: str = Field(min_length=2, max_length=5000)
    preferred_contact_method: Literal["phone", "whatsapp", "email"] = "phone"
    request_kind: Literal["products", "services", "mixed"]
    target_provider_id: UUID | None = None
    items: list[MarketplaceRequestItem] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_request(self):
        kinds = {item.item_kind for item in self.items}

        if self.request_kind == "products" and kinds != {"product"}:
            raise ValueError("Product requests must contain only products.")

        if self.request_kind == "services" and kinds != {"service"}:
            raise ValueError("Service requests must contain only services.")

        if self.request_kind == "mixed" and kinds != {"product", "service"}:
            raise ValueError("Mixed requests require products and services.")

        return self
