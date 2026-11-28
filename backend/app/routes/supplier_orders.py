"""
Afro Trust Investments
Supplier Orders API

Features:
- Verified supplier authentication
- Supplier-owned order listing
- Status filtering
- Pagination
- Individual order details
- Latest approved revision items
- Original quotation fallback
- Order event history
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_user
from app.routes.supplier_products import get_verified_supplier


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/supplier/orders",
    tags=["Supplier Orders"],
)


ORDER_STATUSES = {
    "pending",
    "confirmed",
    "in_progress",
    "ready",
    "delivered",
    "completed",
    "cancelled",
    "disputed",
}


def get_approved_revision(order_id: str):
    """
    Return the latest approved order revision, if available.

    Approved revisions take precedence over the original
    quotation items.
    """

    result = (
        supabase.table("marketplace_order_revisions")
        .select(
            "id,items,subtotal,delivery_fee,"
            "additional_charges,discount_amount,"
            "total_amount,decided_at,created_at"
        )
        .eq("order_id", order_id)
        .eq("status", "approved")
        .order("decided_at", desc=True)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    revisions = result.data or []

    return revisions[0] if revisions else None


def get_order_items(order):
    """
    Resolve the effective order items.

    Priority:
    1. Latest approved revision
    2. Original accepted quotation

    Financial totals remain sourced from marketplace_orders,
    which is updated when a revision is approved.
    """

    order_id = str(order["id"])

    revision = get_approved_revision(order_id)

    if revision:
        return {
            "items": revision.get("items") or [],
            "source": "approved_revision",
            "revision_id": revision["id"],
        }

    result = (
        supabase.table("marketplace_quotation_items")
        .select(
            "id,description,quantity,unit_price,line_total"
        )
        .eq("quotation_id", str(order["quotation_id"]))
        .execute()
    )

    return {
        "items": result.data or [],
        "source": "accepted_quotation",
        "revision_id": None,
    }


@router.get("")
def list_supplier_orders(
    status: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    user=Depends(get_current_user),
):
    """
    List orders belonging to the authenticated supplier.
    """

    supplier = get_verified_supplier(user)

    provider_id = str(supplier["id"])

    if status and status not in ORDER_STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Invalid order status.",
        )

    try:
        query = (
            supabase.table("marketplace_orders")
            .select(
                "id,quotation_id,order_number,status,currency,"
                "subtotal,delivery_fee,additional_charges,"
                "discount_amount,total_amount,payment_status,"
                "accepted_at,created_at,updated_at",
                count="exact",
            )
            .eq("provider_id", provider_id)
        )

        if status:
            query = query.eq("status", status)

        start = (page - 1) * page_size
        end = start + page_size - 1

        result = (
            query.order("created_at", desc=True)
            .range(start, end)
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total": result.count or 0,
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception(
            "Supplier orders listing failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to load supplier orders.",
        ) from exc


@router.get("/{order_id}")
def get_supplier_order(
    order_id: UUID,
    user=Depends(get_current_user),
):
    """
    Retrieve a supplier-owned order with effective items
    and its event history.
    """

    supplier = get_verified_supplier(user)

    provider_id = str(supplier["id"])

    try:
        result = (
            supabase.table("marketplace_orders")
            .select("*")
            .eq("id", str(order_id))
            .eq("provider_id", provider_id)
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Order not found.",
            )

        order = result.data[0]

        # Resolve items from the latest approved revision
        # or fall back to the original quotation.
        resolved = get_order_items(order)

        # Retrieve the order's audit history.
        events_result = (
            supabase.table("marketplace_order_events")
            .select(
                "id,event_type,old_status,new_status,"
                "notes,created_at"
            )
            .eq("order_id", str(order_id))
            .order("created_at")
            .execute()
        )

        return {
            "success": True,
            "data": {
                "order": order,
                "items": resolved["items"],
                "events": events_result.data or [],
                "items_source": resolved["source"],
                "approved_revision_id": resolved["revision_id"],
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception(
            "Supplier order details failed: %s",
            order_id,
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to load order details.",
        ) from exc
