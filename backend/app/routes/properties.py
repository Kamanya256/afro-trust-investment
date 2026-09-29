import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_broker
from app.models.property import (
    PropertyCreateRequest,
    PropertyUpdateRequest,
)


router = APIRouter(
    prefix="/api/properties",
    tags=["Properties"],
)


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


@router.get("/categories")
def categories():
    try:
        result = (
            supabase.table("property_categories")
            .select("id,name,slug,description")
            .eq("is_active", True)
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )



@router.get("/purposes")
def purposes():
    try:
        result = (
            supabase.table("property_purposes")
            .select("id,name,slug")
            .eq("is_active", True)
            .order("id")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("")
def list_properties(
    limit: int = Query(default=24, ge=1, le=100),
):
    try:
        result = (
            supabase.table("properties")
            .select("*")
            .eq("is_published", True)
            .eq("verification_status", "approved")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )

        return {
            "success": True,
            "data": result.data,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


@router.post("", status_code=201)
def create_property(
    payload: PropertyCreateRequest,
    auth=Depends(get_current_broker),
):
    broker = auth["broker"]

    try:
        data = payload.model_dump(
            exclude_none=True,
            mode="json",
        )

        data["broker_id"] = broker["id"]
        data["slug"] = slugify(payload.title)

        # New listings always enter moderation.
        data["status"] = "available"
        data["verification_status"] = "pending"
        data["is_published"] = False
        data["is_featured"] = False

        result = (
            supabase.table("properties")
            .insert(data)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=500,
                detail="Property could not be created.",
            )

        return {
            "success": True,
            "message": (
                "Property created and submitted "
                "for approval."
            ),
            "data": result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


@router.get("/mine")
def my_properties(
    auth=Depends(get_current_broker),
):
    broker = auth["broker"]

    try:
        result = (
            supabase.table("properties")
            .select("*")
            .eq("broker_id", broker["id"])
            .order("created_at", desc=True)
            .execute()
        )

        return {
            "success": True,
            "data": result.data,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


@router.patch("/{property_id}")
def update_property(
    property_id: UUID,
    payload: PropertyUpdateRequest,
    auth=Depends(get_current_broker),
):
    broker = auth["broker"]

    try:
        existing = (
            supabase.table("properties")
            .select("id,broker_id")
            .eq("id", str(property_id))
            .eq("broker_id", broker["id"])
            .limit(1)
            .execute()
        )

        if not existing.data:
            raise HTTPException(
                status_code=404,
                detail="Property not found.",
            )

        changes = payload.model_dump(
            exclude_unset=True,
            exclude_none=True,
            mode="json",
        )

        if not changes:
            raise HTTPException(
                status_code=400,
                detail="No changes supplied.",
            )

        if "title" in changes:
            changes["slug"] = slugify(changes["title"])

        # Editing requires the listing to be reviewed again.
        changes["verification_status"] = "pending"
        changes["is_published"] = False

        result = (
            supabase.table("properties")
            .update(changes)
            .eq("id", str(property_id))
            .eq("broker_id", broker["id"])
            .execute()
        )

        return {
            "success": True,
            "message": (
                "Property updated and returned "
                "to pending approval."
            ),
            "data": result.data[0] if result.data else None,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


@router.get("/{property_id}")
def property_details(property_id: UUID):
    try:
        result = (
            supabase.table("properties")
            .select("*")
            .eq("id", str(property_id))
            .eq("is_published", True)
            .eq("verification_status", "approved")
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Property not found.",
            )

        return {
            "success": True,
            "data": result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )
