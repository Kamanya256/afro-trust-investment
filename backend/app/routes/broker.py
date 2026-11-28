from fastapi import APIRouter, Depends, HTTPException

from app.config.supabase import supabase
from app.middleware.auth import get_current_broker


router = APIRouter(
    prefix="/api/broker",
    tags=["Broker"],
)


@router.get("/me")
def broker_profile(
    auth=Depends(get_current_broker),
):
    user = auth["user"]
    broker = auth["broker"]

    try:
        profile_result = (
            supabase.table("profiles")
            .select("*")
            .eq("id", str(user.id))
            .limit(1)
            .execute()
        )

        profile = (
            profile_result.data[0]
            if profile_result.data
            else None
        )

        return {
            "success": True,
            "data": {
                "user": {
                    "id": str(user.id),
                    "email": user.email,
                },
                "profile": profile,
                "broker": broker,
            },
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to complete the request.",
        )


@router.get("/dashboard")
def broker_dashboard(
    auth=Depends(get_current_broker),
):
    broker = auth["broker"]

    try:
        properties = (
            supabase.table("properties")
            .select(
                "id,title,verification_status,"
                "is_published,views_count,created_at"
            )
            .eq("broker_id", broker["id"])
            .execute()
        )

        rows = properties.data or []

        pending = sum(
            1
            for item in rows
            if item.get("verification_status") == "pending"
        )

        approved = sum(
            1
            for item in rows
            if item.get("verification_status") == "approved"
        )

        published = sum(
            1
            for item in rows
            if item.get("is_published") is True
        )

        views = sum(
            int(item.get("views_count") or 0)
            for item in rows
        )

        return {
            "success": True,
            "data": {
                "broker_verification_status":
                    broker.get("verification_status"),
                "total_properties": len(rows),
                "pending_properties": pending,
                "approved_properties": approved,
                "published_properties": published,
                "total_views": views,
            },
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to complete the request.",
        )


# AFRO TRUST PHASE 7A BROKER PROFILE API

from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class BrokerProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    public_name: str | None = Field(default=None, max_length=150)
    business_name: str | None = Field(default=None, max_length=180)
    bio: str | None = Field(default=None, max_length=5000)
    physical_address: str | None = Field(default=None, max_length=300)
    profile_photo_url: str | None = Field(default=None, max_length=2000)
    years_experience: int | None = Field(default=None, ge=0, le=80)
    areas_served: str | None = Field(default=None, max_length=1000)
    specialties: str | None = Field(default=None, max_length=1000)


PUBLIC_BROKER_FIELDS = (
    "id,user_id,public_name,business_name,bio,"
    "profile_photo_url,years_experience,areas_served,"
    "specialties,verification_status,is_featured,"
    "created_at"
)


def _public_broker_record(broker):
    allowed = {
        "id",
        "public_name",
        "business_name",
        "bio",
        "profile_photo_url",
        "years_experience",
        "areas_served",
        "specialties",
        "verification_status",
        "is_featured",
        "created_at",
    }

    return {
        key: value
        for key, value in broker.items()
        if key in allowed
    }


@router.patch("/profile")
def update_broker_profile(
    payload: BrokerProfileUpdate,
    auth=Depends(get_current_broker),
):
    broker = auth["broker"]

    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="No profile changes supplied.",
        )

    for key, value in list(changes.items()):
        if isinstance(value, str):
            changes[key] = value.strip() or None

    from datetime import datetime, timezone

    changes["updated_at"] = (
        datetime.now(timezone.utc).isoformat()
    )

    try:
        result = (
            supabase.table("brokers")
            .update(changes)
            .eq("id", broker["id"])
            .eq("user_id", str(auth["user"].id))
            .execute()
        )

        rows = result.data or []

        if not rows:
            raise HTTPException(
                status_code=404,
                detail="Broker profile not found.",
            )

        return {
            "success": True,
            "message": "Broker profile updated.",
            "data": _public_broker_record(rows[0]),
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to update broker profile.",
        )


@router.get("/public/{broker_id}")
def public_broker_profile(broker_id: UUID):
    try:
        result = (
            supabase.table("brokers")
            .select(PUBLIC_BROKER_FIELDS)
            .eq("id", str(broker_id))
            .eq("verification_status", "verified")
            .limit(1)
            .execute()
        )

        rows = result.data or []

        if not rows:
            raise HTTPException(
                status_code=404,
                detail="Verified broker not found.",
            )

        return {
            "success": True,
            "data": _public_broker_record(rows[0]),
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to load broker profile.",
        )


@router.get("/public/{broker_id}/properties")
def public_broker_properties(broker_id: UUID):
    try:
        verified = (
            supabase.table("brokers")
            .select("id")
            .eq("id", str(broker_id))
            .eq("verification_status", "verified")
            .limit(1)
            .execute()
        )

        if not verified.data:
            raise HTTPException(
                status_code=404,
                detail="Verified broker not found.",
            )

        result = (
            supabase.table("properties")
            .select(
                "id,title,slug,description,price,currency,"
                "bedrooms,bathrooms,status,created_at,"
                "district_id,city_id,area_id"
            )
            .eq("broker_id", str(broker_id))
            .eq("verification_status", "approved")
            .eq("is_published", True)
            .is_("archived_at", "null")
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )

        rows = result.data or []

        return {
            "success": True,
            "data": rows,
            "count": len(rows),
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to load broker properties.",
        )


@router.get("/public")
def public_brokers(page: int = 1):
    if page < 1 or page > 10000: raise HTTPException(422, "Invalid page")
    rows = supabase.table("brokers").select(PUBLIC_BROKER_FIELDS).eq("verification_status", "verified").order("id").range((page-1)*20, page*20).execute().data or []
    return {"data": [_public_broker_record(row) for row in rows[:20]], "has_more": len(rows)>20}
