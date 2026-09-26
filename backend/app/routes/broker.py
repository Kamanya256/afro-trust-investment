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
            detail=str(exc),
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
            detail=str(exc),
        )
