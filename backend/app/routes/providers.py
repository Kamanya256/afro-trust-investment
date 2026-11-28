import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.models.providers import ProviderRegistrationCreate, ProviderProfileUpdate


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/providers",
    tags=["Marketplace Providers"],
)


@router.get("/activity-categories")
def list_provider_activity_categories():
    """Return active marketplace activities for supplier registration."""
    try:
        result = (
            supabase.table("provider_activity_categories")
            .select("id,name,slug,activity_group")
            .eq("is_active", True)
            .order("activity_group")
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception:
        logger.exception("Unable to retrieve provider activity categories")

        raise HTTPException(
            status_code=500,
            detail="Unable to load supplier activity categories.",
        )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
)
def register_provider(
    payload: ProviderRegistrationCreate,
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    # Confirm the authenticated user has an active profile.
    get_user_profile(user_id)

    # Prevent duplicate registrations.
    try:
        existing = (
            supabase.table("provider_profiles")
            .select("id")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Provider lookup failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to check provider registration.",
        )

    if existing.data:
        raise HTTPException(
            status_code=409,
            detail="This account already has a provider profile.",
        )

    # Registration is performed atomically by Migration 019.
    try:
        result = supabase.rpc(
            "register_marketplace_provider",
            {
                "p_user_id": user_id,
                "p_provider_kind": payload.provider_kind,
                "p_display_name": payload.display_name,
                "p_business_name": payload.business_name,
                "p_bio": payload.bio,
                "p_public_phone": payload.public_phone,
                "p_public_whatsapp": payload.public_whatsapp,
                "p_public_email": payload.public_email,
                "p_activity_category_ids": (
                    payload.activity_category_ids
                ),
            },
        ).execute()

    except Exception:
        logger.exception("Provider registration failed")

        raise HTTPException(
            status_code=500,
            detail="Provider registration could not be completed.",
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="No provider ID was returned.",
        )

    return {
        "success": True,
        "message": (
            "Provider registration submitted successfully. "
            "Verification is pending."
        ),
        "data": {
            "id": result.data,
            "verification_status": "pending",
        },
    }



@router.get("/me")
def get_my_provider_profile(
    user=Depends(get_current_user),
):
    """Return the authenticated supplier's business profile."""

    user_id = str(user.id)

    # Ensure the account still exists and is active.
    get_user_profile(user_id)

    try:
        result = (
            supabase.table("provider_profiles")
            .select(
                "id,provider_kind,display_name,business_name,"
                "bio,profile_photo_url,logo_url,cover_image_url,"
                "public_phone,public_whatsapp,public_email,"
                "website_url,physical_address,"
                "country_id,district_id,city_id,area_id,"
                "administrative_unit_id,latitude,longitude,"
                "verification_status,is_active,created_at,updated_at"
            )
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Unable to load supplier profile")
        raise HTTPException(
            status_code=500,
            detail="Unable to load supplier profile.",
        )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Supplier profile not found.",
        )

    return {
        "success": True,
        "data": result.data[0],
    }



@router.patch("/me")
def update_my_provider_profile(
    payload: ProviderProfileUpdate,
    user=Depends(get_current_user),
):
    """Update the authenticated supplier's public business information."""

    user_id = str(user.id)

    # Confirm the customer account is active.
    get_user_profile(user_id)

    try:
        existing = (
            supabase.table("provider_profiles")
            .select("id,is_active,verification_status")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Unable to check supplier profile")
        raise HTTPException(
            status_code=500,
            detail="Unable to check supplier profile.",
        )

    if not existing.data:
        raise HTTPException(
            status_code=404,
            detail="Supplier profile not found.",
        )

    provider = existing.data[0]

    if not provider["is_active"]:
        raise HTTPException(
            status_code=403,
            detail="This supplier account is inactive.",
        )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="No profile changes were submitted.",
        )

    # Empty optional text values are stored as NULL.
    for field, value in updates.items():
        if isinstance(value, str):
            updates[field] = value.strip() or None

    if not updates.get("display_name", True):
        raise HTTPException(
            status_code=422,
            detail="Business display name cannot be empty.",
        )

    try:
        result = (
            supabase.table("provider_profiles")
            .update(updates)
            .eq("id", provider["id"])
            .eq("user_id", user_id)
            .execute()
        )

    except Exception:
        logger.exception("Unable to update supplier profile")
        raise HTTPException(
            status_code=500,
            detail="Unable to save supplier profile.",
        )

    if not result.data:
        raise HTTPException(
            status_code=409,
            detail="Supplier profile could not be updated.",
        )

    return {
        "success": True,
        "message": "Business profile updated successfully.",
        "data": result.data[0],
    }


# ============================================================
# STEP 207: MULTI-BUSINESS ACTIVITY MANAGEMENT
# ============================================================

from pydantic import BaseModel, Field, field_validator


class AdditionalActivitiesRequest(BaseModel):
    activity_category_ids: list[int] = Field(
        min_length=1,
        max_length=500,
    )

    @field_validator("activity_category_ids")
    @classmethod
    def validate_activity_ids(cls, values):
        if any(value <= 0 for value in values):
            raise ValueError("Activity IDs must be positive.")

        if len(values) != len(set(values)):
            raise ValueError("Duplicate activities are not allowed.")

        return values


@router.get("/my-activities")
def get_my_business_activities(
    user=Depends(get_current_user),
):
    user_id = str(user.id)
    get_user_profile(user_id)

    try:
        profiles = (
            supabase.table("provider_profiles")
            .select(
                "id,display_name,verification_status,is_active"
            )
            .eq("user_id", user_id)
            .limit(1)
            .execute()
            .data or []
        )

        if not profiles:
            return {
                "success": True,
                "data": {
                    "registered": False,
                    "provider": None,
                    "activities": [],
                },
            }

        provider = profiles[0]

        activities = (
            supabase.table("provider_activities")
            .select(
                "id,activity_category_id,is_primary,"
                "status,created_at,approved_at"
            )
            .eq("provider_id", provider["id"])
            .order("created_at")
            .execute()
            .data or []
        )

        category_ids = list({
            row["activity_category_id"]
            for row in activities
        })

        categories = []

        if category_ids:
            categories = (
                supabase.table("provider_activity_categories")
                .select("id,name,slug,activity_group")
                .in_("id", category_ids)
                .execute()
                .data or []
            )

        category_map = {
            row["id"]: row
            for row in categories
        }

        for activity in activities:
            category = category_map.get(
                activity["activity_category_id"], {}
            )

            activity["category_name"] = category.get("name")
            activity["activity_group"] = category.get(
                "activity_group"
            )
            activity["category_slug"] = category.get("slug")

        return {
            "success": True,
            "data": {
                "registered": True,
                "provider": provider,
                "activities": activities,
            },
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to load provider activities")

        raise HTTPException(
            status_code=500,
            detail="Unable to load business activities.",
        )


@router.post(
    "/my-activities",
    status_code=status.HTTP_201_CREATED,
)
def request_additional_business_activities(
    payload: AdditionalActivitiesRequest,
    user=Depends(get_current_user),
):
    user_id = str(user.id)
    get_user_profile(user_id)

    try:
        profiles = (
            supabase.table("provider_profiles")
            .select("id,is_active,verification_status")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
            .data or []
        )

        if not profiles:
            raise HTTPException(
                status_code=404,
                detail="Register a provider profile first.",
            )

        provider = profiles[0]

        if (
            not provider["is_active"]
            or provider["verification_status"]
            in {"rejected", "suspended"}
        ):
            raise HTTPException(
                status_code=403,
                detail=(
                    "This provider account cannot request "
                    "additional activities."
                ),
            )

        selected_ids = payload.activity_category_ids

        categories = (
            supabase.table("provider_activity_categories")
            .select("id")
            .in_("id", selected_ids)
            .eq("is_active", True)
            .execute()
            .data or []
        )

        valid_ids = {row["id"] for row in categories}

        if valid_ids != set(selected_ids):
            raise HTTPException(
                status_code=422,
                detail="One or more activities are unavailable.",
            )

        existing = (
            supabase.table("provider_activities")
            .select("activity_category_id")
            .eq("provider_id", provider["id"])
            .in_("activity_category_id", selected_ids)
            .execute()
            .data or []
        )

        if existing:
            raise HTTPException(
                status_code=409,
                detail=(
                    "One or more selected activities are "
                    "already registered."
                ),
            )

        rows = [
            {
                "provider_id": provider["id"],
                "activity_category_id": category_id,
                "is_primary": False,
                "status": "pending",
            }
            for category_id in selected_ids
        ]

        result = (
            supabase.table("provider_activities")
            .insert(rows)
            .execute()
        )

        return {
            "success": True,
            "message": (
                "Business activities submitted for "
                "administrator approval."
            ),
            "data": result.data or [],
        }

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception(
            "Unable to register additional business activities"
        )

        # The database unique constraint also protects
        # against simultaneous duplicate requests.
        error_text = str(exc).lower()

        if (
            "provider_activity_unique" in error_text
            or "23505" in error_text
        ):
            raise HTTPException(
                status_code=409,
                detail="An activity is already registered.",
            )

        raise HTTPException(
            status_code=500,
            detail="Unable to submit business activities.",
        )
