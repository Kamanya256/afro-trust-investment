"""
Afro Trust Investments
Supplier and Customer Order Management API

All order mutations are executed through the
public.afro_order_action PostgreSQL function.
"""

import logging
from uuid import UUID
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.config.supabase import supabase
from app.middleware.auth import (
    get_current_user,
    get_user_profile,
)
from app.routes.supplier_products import get_verified_supplier


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace/orders",
    tags=["Marketplace Order Management"],
)


SUPPLIER_ACTIONS = {
    "confirm",
    "decline",
    "process",
    "ready",
    "dispatch",
    "mark_delivered",
    "propose_revision",
}

CUSTOMER_ACTIONS = {
    "approve_revision",
    "reject_revision",
    "confirm_receipt",
    "dispute",
}


class RevisionItem(BaseModel):
    description: str = Field(min_length=2, max_length=500)
    quantity: Decimal = Field(gt=0, le=1000000)
    unit_price: Decimal = Field(ge=0, le=100000000000)


class OrderActionRequest(BaseModel):
    action: str

    notes: str = Field(
        default="",
        max_length=2000,
    )

    items: list[RevisionItem] | None = None

    delivery_fee: Decimal | None = Field(
        default=None,
        ge=0,
    )

    additional_charges: Decimal | None = Field(
        default=None,
        ge=0,
    )

    discount_amount: Decimal | None = Field(
        default=None,
        ge=0,
    )

    method: str | None = None

    tracking_reference: str | None = Field(
        default=None,
        max_length=150,
    )

    @field_validator("method")
    @classmethod
    def validate_method(cls, value):
        if value is not None and value not in {
            "delivery",
            "collection",
            "service",
        }:
            raise ValueError("Invalid delivery method")
        return value


def get_owned_order(order_id: UUID, user):
    """
    Return the order only if the authenticated user
    is its customer or verified supplier.
    """

    user_id = str(user.id)

    try:
        result = (
            supabase.table("marketplace_orders")
            .select("*")
            .eq("id", str(order_id))
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Order not found.",
            )

        order = result.data[0]

        if str(order["customer_user_id"]) == user_id:
            profile = get_user_profile(user_id)

            if profile.get("role") != "customer":
                raise HTTPException(
                    status_code=403,
                    detail="Customer account required.",
                )

            return order, "customer"

        supplier = get_verified_supplier(user)

        if str(supplier["id"]) != str(order["provider_id"]):
            raise HTTPException(
                status_code=404,
                detail="Order not found.",
            )

        return order, "supplier"

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception("Order ownership lookup failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to verify order ownership.",
        ) from exc


def fetch_order_details(order):
    order_id = str(order["id"])

    revisions = (
        supabase.table("marketplace_order_revisions")
        .select("*")
        .eq("order_id", order_id)
        .order("created_at", desc=True)
        .execute()
        .data or []
    )

    deliveries = (
        supabase.table("marketplace_order_deliveries")
        .select("*")
        .eq("order_id", order_id)
        .order("created_at", desc=True)
        .execute()
        .data or []
    )

    events = (
        supabase.table("marketplace_order_events")
        .select("*")
        .eq("order_id", order_id)
        .order("created_at", desc=False)
        .execute()
        .data or []
    )

    approved_revision = next(
        (
            revision
            for revision in revisions
            if revision["status"] == "approved"
        ),
        None,
    )

    if approved_revision:
        items = approved_revision["items"]

    else:
        items = (
            supabase.table("marketplace_quotation_items")
            .select(
                "id,description,quantity,"
                "unit_price,line_total"
            )
            .eq("quotation_id", str(order["quotation_id"]))
            .execute()
            .data or []
        )

    return {
        "order": order,
        "items": items,
        "revisions": revisions,
        "deliveries": deliveries,
        "events": events,
    }


@router.get("/mine")
def list_customer_orders(
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    profile = get_user_profile(user_id)

    if profile.get("role") != "customer":
        raise HTTPException(
            status_code=403,
            detail="Customer account required.",
        )

    try:
        result = (
            supabase.table("marketplace_orders")
            .select("*")
            .eq("customer_user_id", user_id)
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        logger.exception("Customer orders listing failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to load customer orders.",
        ) from exc


@router.get("/{order_id}")
def get_order_details(
    order_id: UUID,
    user=Depends(get_current_user),
):
    order, role = get_owned_order(order_id, user)

    try:
        details = fetch_order_details(order)

        return {
            "success": True,
            "data": {
                **details,
                "role": role,
            },
        }

    except Exception as exc:
        logger.exception("Order details failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to load order details.",
        ) from exc


@router.post("/{order_id}/action")
def perform_order_action(
    order_id: UUID,
    payload: OrderActionRequest,
    user=Depends(get_current_user),
):
    order, role = get_owned_order(order_id, user)

    action = payload.action

    if action not in SUPPLIER_ACTIONS | CUSTOMER_ACTIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported order action.",
        )

    if action in SUPPLIER_ACTIONS and role != "supplier":
        raise HTTPException(
            status_code=403,
            detail="Supplier action required.",
        )

    if action in CUSTOMER_ACTIONS and role != "customer":
        raise HTTPException(
            status_code=403,
            detail="Customer action required.",
        )

    if action == "propose_revision":
        if not payload.items:
            raise HTTPException(
                status_code=400,
                detail="Revision items are required.",
            )

        if len(payload.items) > 100:
            raise HTTPException(
                status_code=400,
                detail="Maximum 100 revision items.",
            )

    if action in {"decline", "dispute"}:
        if len(payload.notes.strip()) < 5:
            raise HTTPException(
                status_code=400,
                detail="A reason of at least 5 characters is required.",
            )

    request_data = payload.model_dump(
        mode="json",
        exclude_none=True,
        exclude={"action"},
    )

    rpc_arguments = {
        "p_actor_user_id": str(user.id),
        "p_order_id": str(order_id),
        "p_action": action,
        "p_payload": request_data,
    }

    try:
        result = (
            supabase.rpc(
                "afro_order_action",
                rpc_arguments,
            )
            .execute()
        )

        return {
            "success": True,
            "data": result.data,
        }

    except Exception as exc:
        logger.warning(
            "Order action %s rejected for order %s: %s",
            action,
            order_id,
            exc,
        )

        raise HTTPException(
            status_code=409,
            detail=(
                "The order action could not be completed. "
                "Check the current order status, payment "
                "status, pending revisions and required fields."
            ),
        ) from exc
