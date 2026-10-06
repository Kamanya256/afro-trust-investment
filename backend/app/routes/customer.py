from fastapi import APIRouter, Depends, HTTPException, status

from app.config.supabase import supabase
from app.middleware.auth import get_current_user


router = APIRouter(
    prefix="/api/customer",
    tags=["Customer Account"],
)


CUSTOMER_PROPERTY_FIELDS = (
    "id,"
    "category_id,"
    "subtype_id,"
    "purpose_id,"
    "title,"
    "slug,"
    "description,"
    "price,"
    "currency,"
    "country_id,"
    "district_id,"
    "city_id,"
    "area_id,"
    "neighborhood,"
    "landmark,"
    "bedrooms,"
    "bathrooms,"
    "toilets,"
    "parking_spaces,"
    "land_size,"
    "land_unit,"
    "building_size,"
    "building_unit,"
    "furnished,"
    "status,"
    "listing_source,"
    "is_featured,"
    "created_at"
)


def _customer_id(user) -> str:
    value = getattr(user, "id", None)

    if value is None and isinstance(user, dict):
        value = user.get("id")

    if not value:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user ID is unavailable.",
        )

    return str(value)


def _profile_for_user(user_id: str):
    result = (
        supabase.table("profiles")
        .select("id,role,is_active")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer profile not found.",
        )

    profile = rows[0]

    if profile.get("role") != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer account required.",
        )

    if profile.get("is_active") is False:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer account is inactive.",
        )

    return profile


def _require_customer(user):
    user_id = _customer_id(user)
    _profile_for_user(user_id)
    return user_id


def _property_map(property_ids: list[str]):
    ids = list({
        value
        for value in property_ids
        if value
    })

    if not ids:
        return {}

    rows = (
        supabase.table("properties")
        .select(CUSTOMER_PROPERTY_FIELDS)
        .in_("id", ids)
        .execute()
    ).data or []

    return {
        row["id"]: row
        for row in rows
        if row.get("id")
    }


@router.get("/enquiries")
def customer_enquiries(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    rows = (
        supabase.table("enquiries")
        .select(
            "id,property_id,full_name,message,"
            "source,status,created_at,updated_at,"
            "contacted_at,closed_at"
        )
        .eq("customer_user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    properties = _property_map([
        row.get("property_id")
        for row in rows
    ])

    for row in rows:
        row["property"] = properties.get(
            row.get("property_id")
        )

    return {
        "success": True,
        "data": rows,
        "count": len(rows),
    }


@router.get("/viewings")
def customer_viewings(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    rows = (
        supabase.table("viewing_requests")
        .select(
            "id,property_id,enquiry_id,"
            "preferred_date,preferred_time,"
            "status,scheduled_date,scheduled_time,"
            "meeting_location,created_at,"
            "confirmed_at,completed_at,cancelled_at"
        )
        .eq("customer_user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    properties = _property_map([
        row.get("property_id")
        for row in rows
    ])

    for row in rows:
        row["property"] = properties.get(
            row.get("property_id")
        )

    return {
        "success": True,
        "data": rows,
        "count": len(rows),
    }
