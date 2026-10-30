from uuid import UUID
import logging

from fastapi import APIRouter, Depends, HTTPException

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace",
    tags=["Customer Quotations"],
)


@router.get("/my-quotations")
def list_customer_quotations(
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    profile = get_user_profile(user_id)

    if profile.get("role") != "customer":
        raise HTTPException(
            status_code=403,
            detail="An active customer account is required.",
        )

    try:
        requests_result = (
            supabase.table("marketplace_requests")
            .select(
                "id,customer_user_id,target_provider_id,"
                "request_kind,status,currency,needed_by,"
                "delivery_notes,created_at"
            )
            .eq("customer_user_id", user_id)
            .neq("status", "draft")
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )

        requests = requests_result.data or []

        if not requests:
            return {
                "success": True,
                "data": [],
            }

        request_ids = [
            item["id"]
            for item in requests
        ]

        quotations_result = (
            supabase.table("marketplace_quotations")
            .select(
                "id,marketplace_request_id,provider_id,"
                "quotation_number,status,currency,"
                "delivery_fee,additional_charges,"
                "discount_amount,terms,valid_until,"
                "submitted_at,accepted_at,created_at"
            )
            .in_("marketplace_request_id", request_ids)
            .neq("status", "draft")
            .order("created_at", desc=True)
            .execute()
        )

        quotations = quotations_result.data or []

        quotation_ids = [
            item["id"]
            for item in quotations
        ]

        quotation_items = []

        if quotation_ids:
            items_result = (
                supabase.table("marketplace_quotation_items")
                .select(
                    "id,quotation_id,description,"
                    "quantity,unit_price,line_total"
                )
                .in_("quotation_id", quotation_ids)
                .execute()
            )

            quotation_items = items_result.data or []

        items_by_quotation = {}

        for item in quotation_items:
            items_by_quotation.setdefault(
                item["quotation_id"], []
            ).append(item)

        # Only enrich quotations already owned by the authenticated customer.
        provider_ids = list({q["provider_id"] for q in quotations if q.get("provider_id")})
        providers_by_id = {}
        if provider_ids:
            provider_rows = (supabase.table("provider_profiles")
                .select("id,business_name,display_name,public_phone,public_email,physical_address,verification_status")
                .in_("id", provider_ids).execute()).data or []
            providers_by_id = {row["id"]: row for row in provider_rows}

        # Customer profile is read from the authenticated identity, not the browser.
        customer_details = {
            "full_name": profile.get("full_name"),
            "phone": profile.get("phone"),
        }

        quotations_by_request = {}

        for quotation in quotations:
            lines = items_by_quotation.get(
                quotation["id"], []
            )

            subtotal = sum(
                float(line["line_total"] or 0)
                for line in lines
            )

            quotation["supplier"] = providers_by_id.get(quotation.get("provider_id"))
            quotation["customer"] = customer_details
            quotation["items"] = lines
            quotation["subtotal"] = subtotal

            quotation["total_amount"] = (
                subtotal
                + float(quotation["delivery_fee"] or 0)
                + float(quotation["additional_charges"] or 0)
                - float(quotation["discount_amount"] or 0)
            )

            quotations_by_request.setdefault(
                quotation["marketplace_request_id"], []
            ).append(quotation)

        for request in requests:
            request["quotations"] = (
                quotations_by_request.get(
                    request["id"], []
                )
            )

        return {
            "success": True,
            "data": requests,
        }

    except Exception:
        logger.exception(
            "Customer quotation inbox failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to load your quotations.",
        )



# ==========================================================
# STEP 254D — CUSTOMER QUOTATION ACCEPTANCE
# ==========================================================

@router.post("/quotations/{quotation_id}/accept")
def accept_customer_quotation(
    quotation_id: UUID,
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    profile = get_user_profile(user_id)

    if profile.get("role") != "customer":
        raise HTTPException(
            status_code=403,
            detail="An active customer account is required.",
        )

    try:
        result = supabase.rpc(
            "accept_customer_marketplace_quotation",
            {
                "p_actor_user_id": user_id,
                "p_quotation_id": str(quotation_id),
            },
        ).execute()

    except Exception as exc:
        logger.exception(
            "Customer quotation acceptance failed"
        )

        raise HTTPException(
            status_code=400,
            detail=(
                "Quotation could not be accepted. "
                "Confirm that it is still available, "
                "has not expired, and belongs to your account."
            ),
        ) from exc

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Order creation returned no result.",
        )

    return {
        "success": True,
        "message": (
            "Quotation accepted successfully. "
            "Your marketplace order has been created."
        ),
        "data": result.data,
    }
