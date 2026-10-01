import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import get_current_property_supplier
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


def supplier_filter(auth):
    if auth["supplier_type"] == "broker":
        return "broker_id", auth["supplier"]["id"]

    return "owner_id", auth["supplier"]["id"]


def apply_supplier_to_property(data, auth):
    user_id = str(auth["user"].id)

    data["submitted_by"] = user_id

    if auth["supplier_type"] == "broker":
        data["listing_source"] = "broker"
        data["broker_id"] = auth["supplier"]["id"]
        data["owner_id"] = None
    else:
        data["listing_source"] = "property_owner"
        data["owner_id"] = auth["supplier"]["id"]
        data["broker_id"] = None

    return data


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
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


@router.get("/categories/{category_id}/subtypes")
def category_subtypes(category_id: int):
    try:
        result = (
            supabase.table("property_subtypes")
            .select("id,category_id,name,slug")
            .eq("category_id", category_id)
            .eq("is_active", True)
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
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
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


@router.get("/mine")
def my_properties(
    auth=Depends(get_current_property_supplier),
):
    column, supplier_id = supplier_filter(auth)

    try:
        result = (
            supabase.table("properties")
            .select("*")
            .eq(column, supplier_id)
            .order("created_at", desc=True)
            .execute()
        )

        return {
            "success": True,
            "supplier_type": auth["supplier_type"],
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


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
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


@router.post("", status_code=201)
def create_property(
    payload: PropertyCreateRequest,
    auth=Depends(get_current_property_supplier),
):
    try:
        data = payload.model_dump(
            exclude_none=True,
            mode="json",
        )

        data = apply_supplier_to_property(data, auth)

        data["slug"] = slugify(payload.title)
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
                "for Afro Trust approval."
            ),
            "supplier_type": auth["supplier_type"],
            "data": result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


@router.patch("/{property_id}")
def update_property(
    property_id: UUID,
    payload: PropertyUpdateRequest,
    auth=Depends(get_current_property_supplier),
):
    column, supplier_id = supplier_filter(auth)

    try:
        existing = (
            supabase.table("properties")
            .select("id,broker_id,owner_id,listing_source")
            .eq("id", str(property_id))
            .eq(column, supplier_id)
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

        changes["verification_status"] = "pending"
        changes["is_published"] = False

        result = (
            supabase.table("properties")
            .update(changes)
            .eq("id", str(property_id))
            .eq(column, supplier_id)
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
