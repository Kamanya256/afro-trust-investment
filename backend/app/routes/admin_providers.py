import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_admin

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin - Marketplace Providers"],
)


@router.get("/providers")
def list_providers(
    verification_status: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    auth: dict = Depends(get_current_admin),
):
    """List provider applications for administrator review."""

    allowed_statuses = {
        "pending",
        "under_review",
        "verified",
        "rejected",
        "suspended",
    }

    if (
        verification_status is not None
        and verification_status not in allowed_statuses
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid verification status.",
        )

    try:
        query = (
            supabase.table("provider_profiles")
            .select("*")
            .order("created_at", desc=True)
        )

        if verification_status:
            query = query.eq(
                "verification_status",
                verification_status,
            )

        result = (
            query.range(offset, offset + limit - 1)
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception:
        logger.exception("Unable to list providers")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve provider applications.",
        )


@router.get("/providers/{provider_id}")
def get_provider_details(
    provider_id: UUID,
    auth: dict = Depends(get_current_admin),
):
    """Retrieve a provider and its registered activities."""

    try:
        provider_result = (
            supabase.table("provider_profiles")
            .select("*")
            .eq("id", str(provider_id))
            .limit(1)
            .execute()
        )

        if not provider_result.data:
            raise HTTPException(
                status_code=404,
                detail="Provider not found.",
            )

        activities_result = (
            supabase.table("provider_activities")
            .select("*")
            .eq("provider_id", str(provider_id))
            .execute()
        )

        activities = activities_result.data or []

        category_ids = list({
            activity["activity_category_id"]
            for activity in activities
            if activity.get("activity_category_id") is not None
        })

        category_names = {}

        if category_ids:
            categories_result = (
                supabase.table("provider_activity_categories")
                .select("id,name")
                .in_("id", category_ids)
                .execute()
            )

            category_names = {
                category["id"]: category["name"]
                for category in (categories_result.data or [])
            }

        for activity in activities:
            activity["category_name"] = category_names.get(
                activity.get("activity_category_id")
            )

        return {
            "success": True,
            "data": {
                "provider": provider_result.data[0],
                "activities": activities,
            },
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to retrieve provider details")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve provider details.",
        )


# ============================================================
# MARKETPLACE PROVIDER MODERATION
# Migration 020
# ============================================================

from typing import Literal

from pydantic import BaseModel, Field


class ProviderReviewRequest(BaseModel):
    status: Literal[
        "under_review",
        "verified",
        "rejected",
        "suspended",
    ]
    reason: str | None = Field(default=None, max_length=2000)


class ProviderActivityReviewRequest(BaseModel):
    status: Literal[
        "approved",
        "rejected",
        "suspended",
    ]
    reason: str | None = Field(default=None, max_length=2000)


def _review_provider_in_database(
    actor_id: str,
    provider_id: UUID,
    status: str,
    reason: str | None,
    activity_id: UUID | None = None,
):
    """Execute the atomic database moderation function."""

    try:
        result = supabase.rpc(
            "review_marketplace_provider",
            {
                "p_actor_user_id": actor_id,
                "p_provider_id": str(provider_id),
                "p_new_status": status,
                "p_reason": reason,
                "p_activity_id": (
                    str(activity_id)
                    if activity_id is not None
                    else None
                ),
            },
        ).execute()

        return result.data

    except Exception as exc:
        # Log technical details on the server, not in API responses.
        logger.exception("Marketplace provider review failed")

        message = str(exc).lower()

        if "provider not found" in message:
            raise HTTPException(
                status_code=404,
                detail="Provider not found.",
            )

        if "activity not found for provider" in message:
            raise HTTPException(
                status_code=404,
                detail="Activity not found for this provider.",
            )

        if (
            "administrator required" in message
            or "administrator authorization required" in message
            or "service role required" in message
        ):
            raise HTTPException(
                status_code=403,
                detail="Administrator authorization failed.",
            )

        if (
            "already has requested status" in message
            or "already has the requested status" in message
        ):
            raise HTTPException(
                status_code=409,
                detail="The requested status is already assigned.",
            )

        if (
            "reason required" in message
            or "a reason is required" in message
            or "invalid provider review status" in message
            or "invalid activity review status" in message
            or "provider must be verified and active" in message
            or "inactive provider cannot be verified" in message
        ):
            raise HTTPException(
                status_code=422,
                detail="Review request violates a moderation rule.",
            )

        raise HTTPException(
            status_code=500,
            detail="Unable to complete provider review.",
        )


@router.post("/providers/{provider_id}/review")
def review_provider(
    provider_id: UUID,
    payload: ProviderReviewRequest,
    auth: dict = Depends(get_current_admin),
):
    """Review a provider application as an administrator."""

    reason = (payload.reason or "").strip() or None

    if payload.status in {"rejected", "suspended"} and not reason:
        raise HTTPException(
            status_code=422,
            detail="A reason is required for rejection or suspension.",
        )

    actor_id = str(auth["user"].id)

    result = _review_provider_in_database(
        actor_id=actor_id,
        provider_id=provider_id,
        status=payload.status,
        reason=reason,
    )

    return {
        "success": True,
        "message": "Provider review completed.",
        "data": result,
    }


@router.post("/providers/{provider_id}/activities/{activity_id}/review")
def review_provider_activity(
    provider_id: UUID,
    activity_id: UUID,
    payload: ProviderActivityReviewRequest,
    auth: dict = Depends(get_current_admin),
):
    """Approve, reject, or suspend an individual provider activity."""

    reason = (payload.reason or "").strip() or None

    if payload.status in {"rejected", "suspended"} and not reason:
        raise HTTPException(
            status_code=422,
            detail="A reason is required for rejection or suspension.",
        )

    actor_id = str(auth["user"].id)

    result = _review_provider_in_database(
        actor_id=actor_id,
        provider_id=provider_id,
        status=payload.status,
        reason=reason,
        activity_id=activity_id,
    )

    return {
        "success": True,
        "message": "Provider activity review completed.",
        "data": result,
    }


@router.get("/providers/{provider_id}/history")
def get_provider_review_history(
    provider_id: UUID,
    auth: dict = Depends(get_current_admin),
):
    """Retrieve provider and activity moderation history."""

    try:
        provider_result = (
            supabase.table("provider_profiles")
            .select("id")
            .eq("id", str(provider_id))
            .limit(1)
            .execute()
        )

        if not provider_result.data:
            raise HTTPException(
                status_code=404,
                detail="Provider not found.",
            )

        provider_history = (
            supabase.table("provider_verification_history")
            .select("*")
            .eq("provider_id", str(provider_id))
            .order("created_at", desc=True)
            .execute()
        )

        activity_history = (
            supabase.table("provider_activity_review_history")
            .select("*")
            .eq("provider_id", str(provider_id))
            .order("created_at", desc=True)
            .execute()
        )

        return {
            "success": True,
            "data": {
                "provider_id": str(provider_id),
                "provider_reviews": provider_history.data or [],
                "activity_reviews": activity_history.data or [],
            },
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to retrieve provider review history")
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve provider review history.",
        )
