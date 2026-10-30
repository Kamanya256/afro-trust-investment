import logging

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_user
from app.routes.supplier_products import get_verified_supplier


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/supplier",
    tags=["Supplier Quotations"],
)


@router.get("/quotation-requests")
def list_supplier_quotation_requests(
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    user=Depends(get_current_user),
):
    supplier = get_verified_supplier(user)
    supplier_id = str(supplier["id"])

    allowed_statuses = {
        "draft",
        "submitted",
        "quoting",
        "quoted",
        "accepted",
        "cancelled",
        "closed",
    }

    if status_filter and status_filter not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid request status.",
        )

    try:
        query = (
            supabase.table("marketplace_requests")
            .select(
                """
                id,
                customer_user_id,
                target_provider_id,
                request_kind,
                status,
                currency,
                needed_by,
                delivery_notes,
                created_at,
                marketplace_request_items (
                    id,
                    item_kind,
                    product_id,
                    professional_service_id,
                    description,
                    quantity,
                    unit_id
                )
                """,
                count="exact",
            )
            .eq("target_provider_id", supplier_id)
            .neq("status", "draft")
            .order("created_at", desc=True)
        )

        if status_filter:
            query = query.eq("status", status_filter)

        start = (page - 1) * page_size
        end = start + page_size - 1

        result = query.range(start, end).execute()

    except Exception:
        logger.exception("Supplier quotation inbox failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to load quotation requests.",
        )

    # Customer contact data is only returned for requests addressed to
    # this verified supplier. Never expose profiles through a public route.
    rows = result.data or []
    customer_ids = list({r["customer_user_id"] for r in rows if r.get("customer_user_id")})
    customers = {}
    if customer_ids:
        try:
            profile_rows = (supabase.table("profiles")
                .select("id,full_name,phone")
                .in_("id", customer_ids).execute()).data or []
            customers = {row["id"]: row for row in profile_rows}
        except Exception:
            logger.exception("Could not enrich supplier requests with customer profiles")
    for row in rows:
        row["customer"] = customers.get(row.get("customer_user_id"))
        row["supplier"] = {
            "business_name": supplier.get("business_name"),
            "display_name": supplier.get("display_name"),
            "public_phone": supplier.get("public_phone"),
            "public_email": supplier.get("public_email"),
            "physical_address": supplier.get("physical_address"),
        }

    return {
        "success": True,
        "data": rows,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": result.count or 0,
            "has_more": (
                page * page_size < (result.count or 0)
            ),
        },
    }


# ==========================================================
# STEP 248C — SUPPLIER QUOTATION SUBMISSION
# ==========================================================

from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class SupplierQuotationLine(BaseModel):
    request_item_id: UUID
    unit_price: Decimal = Field(ge=0, max_digits=16, decimal_places=2)

    @field_validator("unit_price")
    @classmethod
    def check_price(cls, value):
        if not value.is_finite():
            raise ValueError("Unit price must be finite")
        return value


class SupplierQuotationSubmission(BaseModel):
    items: list[SupplierQuotationLine] = Field(
        min_length=1,
        max_length=50,
    )
    delivery_fee: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=16, decimal_places=2
    )
    additional_charges: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=16, decimal_places=2
    )
    discount_amount: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=16, decimal_places=2
    )
    terms: str | None = Field(default=None, max_length=5000)
    valid_until: str | None = None


@router.post("/quotation-requests/{request_id}/submit")
def submit_supplier_quotation(
    request_id: UUID,
    payload: SupplierQuotationSubmission,
    user=Depends(get_current_user),
):
    # Authenticate and verify supplier using existing security logic.
    get_verified_supplier(user)

    ids = [str(item.request_item_id) for item in payload.items]

    if len(ids) != len(set(ids)):
        raise HTTPException(
            status_code=422,
            detail="Duplicate requested items are not allowed.",
        )

    from datetime import datetime, timezone

    expiry = None

    if payload.valid_until:
        try:
            expiry_dt = datetime.fromisoformat(
                payload.valid_until.replace("Z", "+00:00")
            )

            if expiry_dt.tzinfo is None:
                raise ValueError("Timezone is required")

            if expiry_dt <= datetime.now(timezone.utc):
                raise ValueError("Expiry must be in the future")

            expiry = expiry_dt.isoformat()

        except ValueError:
            raise HTTPException(
                status_code=422,
                detail="Provide a valid future quotation expiry.",
            )

    try:
        result = supabase.rpc(
            "submit_supplier_marketplace_quotation",
            {
                "p_actor_user_id": str(user.id),
                "p_marketplace_request_id": str(request_id),
                "p_items": [
                    {
                        "request_item_id": str(item.request_item_id),
                        "unit_price": str(item.unit_price),
                    }
                    for item in payload.items
                ],
                "p_delivery_fee": str(payload.delivery_fee),
                "p_additional_charges": str(payload.additional_charges),
                "p_discount_amount": str(payload.discount_amount),
                "p_terms": payload.terms,
                "p_valid_until": expiry,
            },
        ).execute()

    except Exception as exc:
        logger.exception("Supplier quotation submission failed")

        # Do not expose database exception details to the browser.
        raise HTTPException(
            status_code=400,
            detail=(
                "Quotation submission failed. Check that the "
                "request is open, all items are included, and "
                "your supplier account is authorised."
            ),
        ) from exc

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Quotation submission returned no result.",
        )

    return {
        "success": True,
        "message": "Quotation submitted successfully.",
        "data": result.data,
    }
