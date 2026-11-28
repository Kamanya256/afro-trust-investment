import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_super_admin

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/admin/customers",
    tags=["Admin - Customer Management"],
)


@router.get("")
def list_customers(
    search: str = Query(default="", max_length=150),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    auth: dict = Depends(get_current_super_admin),
):
    """List customer accounts for Super Admin."""

    try:
        query = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,whatsapp_number,"
                "avatar_url,role,is_active,"
                "created_at,updated_at"
            )
            .eq("role", "customer")
            .order("created_at", desc=True)
        )

        if search.strip():
            term = search.strip().replace(",", " ")
            query = query.or_(
                f"full_name.ilike.%{term}%,"
                f"phone.ilike.%{term}%"
            )

        result = (
            query.range(offset, offset + limit - 1)
            .execute()
        )

        customers = result.data or []

        customer_ids = [
            customer["id"]
            for customer in customers
        ]

        providers_by_user = {}

        if customer_ids:
            providers_result = (
                supabase.table("provider_profiles")
                .select(
                    "id,user_id,display_name,business_name,"
                    "provider_kind,verification_status,is_active"
                )
                .in_("user_id", customer_ids)
                .execute()
            )

            for provider in providers_result.data or []:
                providers_by_user[
                    provider["user_id"]
                ] = provider

        for customer in customers:
            customer["provider"] = providers_by_user.get(
                customer["id"]
            )

        return {
            "success": True,
            "data": customers,
            "pagination": {
                "limit": limit,
                "offset": offset,
                "returned": len(customers),
            },
        }

    except Exception:
        logger.exception(
            "Unable to retrieve customer directory"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve customers.",
        )


@router.get("/{customer_id}")
def get_customer_details(
    customer_id: UUID,
    auth: dict = Depends(get_current_super_admin),
):
    """Retrieve customer account and linked business."""

    try:
        result = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,whatsapp_number,"
                "avatar_url,role,is_active,"
                "created_at,updated_at"
            )
            .eq("id", str(customer_id))
            .eq("role", "customer")
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Customer not found.",
            )

        customer = result.data[0]

        provider_result = (
            supabase.table("provider_profiles")
            .select(
                "id,user_id,display_name,business_name,"
                "provider_kind,verification_status,"
                "is_active,created_at"
            )
            .eq("user_id", str(customer_id))
            .limit(1)
            .execute()
        )

        provider = (
            provider_result.data[0]
            if provider_result.data
            else None
        )

        activities = []

        if provider:
            activities_result = (
                supabase.table("provider_activities")
                .select(
                    "id,provider_id,activity_category_id,"
                    "status,is_primary,created_at"
                )
                .eq("provider_id", provider["id"])
                .execute()
            )

            activities = activities_result.data or []

            category_ids = list({
                activity["activity_category_id"]
                for activity in activities
            })

            names = {}

            if category_ids:
                categories_result = (
                    supabase.table(
                        "provider_activity_categories"
                    )
                    .select("id,name,activity_group")
                    .in_("id", category_ids)
                    .execute()
                )

                names = {
                    row["id"]: row
                    for row in categories_result.data or []
                }

            for activity in activities:
                category = names.get(
                    activity["activity_category_id"],
                    {},
                )

                activity["category_name"] = category.get(
                    "name"
                )

                activity["activity_group"] = category.get(
                    "activity_group"
                )

        return {
            "success": True,
            "data": {
                "customer": customer,
                "provider": provider,
                "activities": activities,
            },
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception(
            "Unable to retrieve customer details"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve customer details.",
        )
