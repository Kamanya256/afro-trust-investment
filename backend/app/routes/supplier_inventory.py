import logging
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.config.supabase import supabase
from app.middleware.auth import get_current_user
from app.routes.supplier_products import get_material_supplier


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/supplier",
    tags=["Supplier Inventory"],
)


class InventoryAdjustment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    quantity_change: Decimal = Field(
        allow_inf_nan=False,
        max_digits=18,
        decimal_places=3,
    )

    movement_type: Literal[
        "stock_received",
        "stock_removed",
        "stock_correction",
    ]

    reason: str = Field(
        min_length=3,
        max_length=500,
    )

    @model_validator(mode="after")
    def validate_adjustment(self):
        if self.quantity_change == 0:
            raise ValueError("Quantity change cannot be zero.")

        if (
            self.movement_type == "stock_received"
            and self.quantity_change <= 0
        ):
            raise ValueError(
                "Stock received must have a positive quantity."
            )

        if (
            self.movement_type == "stock_removed"
            and self.quantity_change >= 0
        ):
            raise ValueError(
                "Stock removed must have a negative quantity."
            )

        if len(self.reason.strip()) < 3:
            raise ValueError(
                "A meaningful adjustment reason is required."
            )

        return self



class ReorderLevelUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reorder_level: Decimal | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
        max_digits=18,
        decimal_places=3,
    )


@router.patch("/products/{product_id}/reorder-level")
def update_supplier_reorder_level(
    product_id: UUID,
    payload: ReorderLevelUpdate,
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    try:
        existing = (
            supabase.table("supplier_products")
            .select("id,provider_id,reorder_level")
            .eq("id", str(product_id))
            .eq("provider_id", str(supplier["id"]))
            .limit(1)
            .execute()
        )

        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Supplier product not found.",
            )

        new_level = (
            str(payload.reorder_level)
            if payload.reorder_level is not None
            else None
        )

        result = (
            supabase.table("supplier_products")
            .update({"reorder_level": new_level})
            .eq("id", str(product_id))
            .eq("provider_id", str(supplier["id"]))
            .select("id,reorder_level,updated_at")
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Supplier product not found.",
            )

        return {
            "success": True,
            "message": "Reorder level updated successfully.",
            "data": result.data[0],
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to update reorder level")

        raise HTTPException(
            status_code=500,
            detail="Unable to update reorder level.",
        )


@router.post("/products/{product_id}/inventory/adjust")
def adjust_inventory(
    product_id: UUID,
    payload: InventoryAdjustment,
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    try:
        result = supabase.rpc(
            "adjust_supplier_inventory",
            {
                "p_supplier_product_id": str(product_id),
                "p_provider_id": str(supplier["id"]),
                "p_performed_by": str(user.id),
                "p_quantity_change": str(payload.quantity_change),
                "p_movement_type": payload.movement_type,
                "p_reason": payload.reason.strip(),
            },
        ).execute()

    except Exception as exc:
        logger.exception("Inventory adjustment failed")

        message = str(exc).lower()

        if "insufficient stock" in message:
            raise HTTPException(
                status_code=400,
                detail="Insufficient stock for this adjustment.",
            )

        if "does not belong" in message or "not found" in message:
            raise HTTPException(
                status_code=404,
                detail="Supplier product not found.",
            )

        if "not authorised" in message:
            raise HTTPException(
                status_code=403,
                detail="Inventory adjustment not authorised.",
            )

        raise HTTPException(
            status_code=500,
            detail="Unable to adjust inventory.",
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Inventory adjustment returned no result.",
        )

    record = result.data

    if isinstance(record, list):
        record = record[0]

    return {
        "success": True,
        "message": "Inventory adjusted successfully.",
        "data": record,
    }



@router.get("/products/{product_id}/inventory/history")
def get_inventory_history(
    product_id: UUID,
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    try:
        product_result = (
            supabase.table("supplier_products")
            .select("id, provider_id, stock_quantity, stock_status")
            .eq("id", str(product_id))
            .eq("provider_id", str(supplier["id"]))
            .limit(1)
            .execute()
        )

        if not product_result.data:
            raise HTTPException(
                status_code=404,
                detail="Supplier product not found.",
            )

        history_result = (
            supabase.table("supplier_stock_movements")
            .select(
                "id, supplier_product_id, movement_type, "
                "quantity_before, quantity_change, quantity_after, "
                "reason, performed_by, created_at"
            )
            .eq("supplier_product_id", str(product_id))
            .eq("provider_id", str(supplier["id"]))
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to retrieve inventory history")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve inventory history.",
        )

    return {
        "success": True,
        "data": {
            "product": product_result.data[0],
            "movements": history_result.data or [],
        },
        "count": len(history_result.data or []),
    }
