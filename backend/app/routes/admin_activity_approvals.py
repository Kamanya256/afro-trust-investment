import logging
from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_admin

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/admin/activity-approvals",
    tags=["Admin - Activity Approvals"],
)

STATUSES = {"pending", "approved", "rejected", "suspended"}


@router.get("")
def list_activity_approvals(
    status: str = Query(default="pending"),
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    auth: dict = Depends(get_current_admin),
):
    if status != "all" and status not in STATUSES:
        raise HTTPException(
            status_code=422,
            detail="Invalid activity status.",
        )

    try:
        query = (
            supabase.table("provider_activities")
            .select(
                "id,provider_id,activity_category_id,"
                "status,is_primary,created_at,updated_at"
            )
            .order("created_at", desc=True)
        )

        if status != "all":
            query = query.eq("status", status)

        result = (
            query.range(offset, offset + limit - 1)
            .execute()
        )

        activities = result.data or []

        provider_ids = list({
            row["provider_id"]
            for row in activities
            if row.get("provider_id")
        })

        category_ids = list({
            row["activity_category_id"]
            for row in activities
            if row.get("activity_category_id") is not None
        })

        providers = {}
        categories = {}

        if provider_ids:
            provider_result = (
                supabase.table("provider_profiles")
                .select(
                    "id,display_name,business_name,"
                    "provider_kind,verification_status,is_active"
                )
                .in_("id", provider_ids)
                .execute()
            )

            providers = {
                row["id"]: row
                for row in provider_result.data or []
            }

        if category_ids:
            category_result = (
                supabase.table("provider_activity_categories")
                .select("id,name,activity_group")
                .in_("id", category_ids)
                .execute()
            )

            categories = {
                row["id"]: row
                for row in category_result.data or []
            }

        for activity in activities:
            activity["provider"] = providers.get(
                activity.get("provider_id")
            )

            activity["category"] = categories.get(
                activity.get("activity_category_id")
            )

        return {
            "success": True,
            "data": activities,
            "pagination": {
                "limit": limit,
                "offset": offset,
                "returned": len(activities),
            },
        }

    except Exception:
        logger.exception(
            "Unable to retrieve activity approval queue"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve activity approvals.",
        )
