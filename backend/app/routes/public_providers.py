from uuid import UUID
import logging

from fastapi import APIRouter, HTTPException, Query

from app.config.supabase import supabase


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/providers",
    tags=["Public Marketplace Providers"],
)


PUBLIC_PROFILE_FIELDS = (
    "id,provider_kind,display_name,business_name,bio,"
    "profile_photo_url,logo_url,cover_image_url,"
    "public_phone,public_whatsapp,public_email,website_url,"
    "physical_address,country_id,district_id,city_id,area_id,"
    "latitude,longitude,is_featured"
)


@router.get("/public")
def list_public_providers(
    district_id: int | None = Query(default=None, ge=1),
    city_id: int | None = Query(default=None, ge=1),
    area_id: int | None = Query(default=None, ge=1),
    activity_category_id: int | None = Query(default=None, ge=1),
    activity_group: str | None = Query(default=None),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=50),
):
    try:
        # Apply public visibility restrictions explicitly.
        query = (
            supabase.table("provider_profiles")
            .select(PUBLIC_PROFILE_FIELDS)
            .eq("verification_status", "verified")
            .eq("is_active", True)
        )

        if district_id is not None:
            query = query.eq("district_id", district_id)

        if city_id is not None:
            query = query.eq("city_id", city_id)

        if area_id is not None:
            query = query.eq("area_id", area_id)

        # Retrieve matching providers in bounded batches.
        # Pagination is applied after approved-activity filtering.
        eligible = []
        batch_size = 100
        offset = 0
        target_count = page * page_size + 1

        while len(eligible) < target_count:
            result = (
                query
                .order("id")
                .range(offset, offset + batch_size - 1)
                .execute()
            )

            profiles = result.data or []

            if not profiles:
                break

            provider_ids = [p["id"] for p in profiles]

            activities_query = (
                supabase.table("provider_activities")
                .select(
                    "id,provider_id,activity_category_id,"
                    "is_primary,description,status"
                )
                .in_("provider_id", provider_ids)
                .eq("status", "approved")
            )

            if activity_category_id is not None:
                activities_query = activities_query.eq(
                    "activity_category_id",
                    activity_category_id,
                )

            activity_result = activities_query.execute()
            activities = activity_result.data or []

            activities_by_provider = {}

            for activity in activities:
                activities_by_provider.setdefault(
                    activity["provider_id"], []
                ).append(activity)

            category_ids = list({
                activity["activity_category_id"]
                for activity in activities
            })

            categories_by_id = {}

            if category_ids:
                category_result = (
                    supabase.table("provider_activity_categories")
                    .select("id,name,slug,activity_group")
                    .in_("id", category_ids)
                    .eq("is_active", True)
                    .execute()
                )

                categories_by_id = {
                    category["id"]: category
                    for category in (category_result.data or [])
                }

            for profile in profiles:
                approved_activities = []

                for activity in activities_by_provider.get(
                    profile["id"], []
                ):
                    category = categories_by_id.get(
                        activity["activity_category_id"]
                    )

                    if not category or (activity_group and category["activity_group"] != activity_group):
                        continue

                    approved_activities.append({
                        "id": activity["id"],
                        "category_id": category["id"],
                        "category_name": category["name"],
                        "category_slug": category["slug"],
                        "activity_group": category["activity_group"],
                        "is_primary": activity["is_primary"],
                        "description": activity["description"],
                    })

                if not approved_activities:
                    continue

                eligible.append({
                    **profile,
                    "activities": approved_activities,
                })

                if len(eligible) >= target_count:
                    break

            if len(profiles) < batch_size:
                break

            offset += batch_size

        start = (page - 1) * page_size
        end = start + page_size

        return {
            "success": True,
            "data": {
                "providers": eligible[start:end],
                "pagination": {
                    "page": page,
                    "page_size": page_size,
                    "has_more": len(eligible) > end,
                },
            },
        }

    except Exception:
        logger.exception("Unable to load public providers")
        raise HTTPException(
            status_code=500,
            detail="Unable to load marketplace providers.",
        )


@router.get("/public/{provider_id}")
def public_provider_detail(provider_id: UUID):
    rows = supabase.table("provider_profiles").select(PUBLIC_PROFILE_FIELDS).eq("id", str(provider_id)).eq("verification_status", "verified").eq("is_active", True).limit(1).execute().data or []
    if not rows: raise HTTPException(404, "Provider not found")
    activities = supabase.table("provider_activities").select("id,description,provider_activity_categories!inner(name,activity_group,is_active)").eq("provider_id", str(provider_id)).eq("status", "approved").eq("provider_activity_categories.is_active", True).execute().data or []
    if not activities: raise HTTPException(404, "Provider not found")
    return {"data": {**rows[0], "activities": activities}}
