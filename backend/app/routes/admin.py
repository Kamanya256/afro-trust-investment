from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config.supabase import supabase
from app.middleware.auth import get_current_admin
from app.models.property import PropertyCreateRequest, PropertyUpdateRequest


router = APIRouter(
    prefix="/api/admin",
    tags=["Admin"],
)


class ModerationRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=2000)


def moderator_id(auth: dict) -> str:
    return str(auth["user"].id)


def property_slug(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


@router.post("/properties", status_code=201)
def create_afro_trust_property(
    payload: PropertyCreateRequest,
    auth: dict = Depends(get_current_admin),
):
    """Create an internal Afro Trust property listing."""

    try:
        data = payload.model_dump(
            exclude_none=True,
            mode="json",
        )

        data["submitted_by"] = moderator_id(auth)
        data["listing_source"] = "afro_trust"
        data["broker_id"] = None
        data["owner_id"] = None

        data["slug"] = property_slug(payload.title)
        data["status"] = "available"

        # Internal listings are approved by an authorised
        # Afro Trust administrator but start unpublished so
        # photos/details can be completed before going live.
        data["verification_status"] = "approved"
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
                detail="Afro Trust property could not be created.",
            )

        property_row = result.data[0]

        record_moderation(
            property_row=property_row,
            auth=auth,
            action="approved",
            new_status="approved",
            new_published=False,
            notes="Property created internally by Afro Trust.",
        )

        return {
            "success": True,
            "message": (
                "Afro Trust property created. "
                "Add photos and review it before publishing."
            ),
            "data": property_row,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="Unable to complete the request.",
        )


def get_property_or_404(property_id: str):
    result = (
        supabase.table("properties")
        .select("*")
        .eq("id", property_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Property not found.",
        )

    return result.data[0]


def record_moderation(
    property_row: dict,
    auth: dict,
    action: str,
    new_status: str | None = None,
    new_published: bool | None = None,
    reason: str | None = None,
    notes: str | None = None,
):
    supabase.table("property_moderation_history").insert(
        {
            "property_id": property_row["id"],
            "moderator_id": moderator_id(auth),
            "action": action,
            "previous_verification_status": property_row.get(
                "verification_status"
            ),
            "new_verification_status": (
                new_status
                if new_status is not None
                else property_row.get("verification_status")
            ),
            "previous_is_published": property_row.get(
                "is_published", False
            ),
            "new_is_published": (
                new_published
                if new_published is not None
                else property_row.get("is_published", False)
            ),
            "reason": reason,
            "notes": notes,
        }
    ).execute()


@router.get("/dashboard")
def admin_dashboard(
    auth: dict = Depends(get_current_admin),
):
    properties = (
        supabase.table("properties")
        .select(
            "id,verification_status,is_published,"
            "is_featured,status,listing_source"
        )
        .execute()
    ).data or []

    brokers = (
        supabase.table("brokers")
        .select("id,verification_status")
        .execute()
    ).data or []

    owners = (
        supabase.table("property_owners")
        .select("id,verification_status")
        .execute()
    ).data or []

    return {
        "success": True,
        "data": {
            "properties": {
                "total": len(properties),
                "pending": sum(
                    1 for p in properties
                    if p.get("verification_status") == "pending"
                ),
                "approved": sum(
                    1 for p in properties
                    if p.get("verification_status") == "approved"
                ),
                "rejected": sum(
                    1 for p in properties
                    if p.get("verification_status") == "rejected"
                ),
                "published": sum(
                    1 for p in properties
                    if p.get("is_published") is True
                ),
                "featured": sum(
                    1 for p in properties
                    if p.get("is_featured") is True
                ),
            },
            "brokers": {
                "total": len(brokers),
                "pending": sum(
                    1 for b in brokers
                    if b.get("verification_status") == "pending"
                ),
                "verified": sum(
                    1 for b in brokers
                    if b.get("verification_status") == "verified"
                ),
            },
            "property_owners": {
                "total": len(owners),
                "pending": sum(
                    1 for o in owners
                    if o.get("verification_status") == "pending"
                ),
                "verified": sum(
                    1 for o in owners
                    if o.get("verification_status") == "verified"
                ),
            },
        },
    }


@router.get("/properties")
def admin_properties(
    verification_status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("properties")
        .select("*")
        .order("created_at", desc=True)
    )

    if verification_status:
        query = query.eq(
            "verification_status",
            verification_status,
        )

    rows = query.execute().data or []

    if not rows:
        return {
            "success": True,
            "data": [],
        }

    property_ids = [row["id"] for row in rows]

    images = (
        supabase.table("property_images")
        .select(
            "id,property_id,image_url,is_cover,sort_order"
        )
        .in_("property_id", property_ids)
        .order("sort_order")
        .execute()
    ).data or []

    image_map = {}

    for image in images:
        image_map.setdefault(
            image["property_id"], []
        ).append(image)

    for row in rows:
        row["images"] = image_map.get(row["id"], [])
        row["cover_image"] = next(
            (
                image["image_url"]
                for image in row["images"]
                if image.get("is_cover")
            ),
            (
                row["images"][0]["image_url"]
                if row["images"]
                else None
            ),
        )

    return {
        "success": True,
        "data": rows,
    }


@router.get("/properties/{property_id}")
def admin_property_detail(
    property_id: str,
    auth: dict = Depends(get_current_admin),
):
    property_row = get_property_or_404(property_id)

    images = (
        supabase.table("property_images")
        .select("*")
        .eq("property_id", property_id)
        .order("sort_order")
        .execute()
    ).data or []

    videos = (
        supabase.table("property_videos")
        .select("*")
        .eq("property_id", property_id)
        .execute()
    ).data or []

    history = (
        supabase.table("property_moderation_history")
        .select("*")
        .eq("property_id", property_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    supplier = None

    if (
        property_row.get("listing_source") == "broker"
        and property_row.get("broker_id")
    ):
        result = (
            supabase.table("brokers")
            .select(
                "id,user_id,public_name,"
                "verification_status,profile_photo_url,"
                "years_experience"
            )
            .eq("id", property_row["broker_id"])
            .limit(1)
            .execute()
        )

        if result.data:
            supplier = {
                "type": "broker",
                **result.data[0],
            }

    elif (
        property_row.get("listing_source")
        == "property_owner"
        and property_row.get("owner_id")
    ):
        result = (
            supabase.table("property_owners")
            .select("*")
            .eq("id", property_row["owner_id"])
            .limit(1)
            .execute()
        )

        if result.data:
            supplier = {
                "type": "property_owner",
                **result.data[0],
            }

    return {
        "success": True,
        "data": {
            "property": property_row,
            "images": images,
            "videos": videos,
            "supplier": supplier,
            "moderation_history": history,
        },
    }




@router.patch("/properties/{property_id}")
def update_afro_trust_property(
    property_id: str,
    payload: PropertyUpdateRequest,
    auth: dict = Depends(get_current_admin),
):
    """
    Edit a property entered directly by Afro Trust.

    Unlike supplier edits, this does not return the property
    to pending approval and does not automatically unpublish it.
    """
    property_row = get_property_or_404(property_id)

    if property_row.get("listing_source") != "afro_trust":
        raise HTTPException(
            status_code=403,
            detail=(
                "Direct editing is only available for "
                "Afro Trust internal listings."
            ),
        )

    changes = payload.model_dump(
        exclude_unset=True,
        exclude_none=True,
        mode="json",
    )

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No property changes supplied.",
        )

    # These workflow/security fields must never be changed
    # through the general property editor.
    protected = {
        "id",
        "submitted_by",
        "listing_source",
        "broker_id",
        "owner_id",
        "verification_status",
        "is_published",
        "is_featured",
        "created_at",
    }

    for field in protected:
        changes.pop(field, None)

    if "title" in changes:
        changes["slug"] = property_slug(changes["title"])

    result = (
        supabase.table("properties")
        .update(changes)
        .eq("id", property_id)
        .eq("listing_source", "afro_trust")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Afro Trust property not found.",
        )

    return {
        "success": True,
        "message": "Property details updated successfully.",
        "data": result.data[0],
    }


@router.delete("/properties/{property_id}")
def delete_afro_trust_property(
    property_id: str,
    auth: dict = Depends(get_current_admin),
):
    """
    Permanently delete an Afro Trust internal listing.

    Supplier listings are intentionally excluded from this
    destructive endpoint.
    """
    property_row = get_property_or_404(property_id)

    if property_row.get("listing_source") != "afro_trust":
        raise HTTPException(
            status_code=403,
            detail=(
                "Only Afro Trust internal listings can be "
                "permanently deleted here."
            ),
        )

    images = (
        supabase.table("property_images")
        .select("id,storage_path")
        .eq("property_id", property_id)
        .execute()
    ).data or []

    # Remove Storage objects first.
    storage_paths = [
        row["storage_path"]
        for row in images
        if row.get("storage_path")
    ]

    if storage_paths:
        try:
            supabase.storage.from_("property-images").remove(
                storage_paths
            )
        except Exception:
            # Database cleanup can still continue if a storage
            # object was already missing.
            pass

    # Explicit cleanup avoids depending entirely on cascade rules.
    cleanup_tables = [
        "property_images",
        "property_videos",
        "property_moderation_history",
    ]

    for table in cleanup_tables:
        try:
            (
                supabase.table(table)
                .delete()
                .eq("property_id", property_id)
                .execute()
            )
        except Exception:
            # Some optional related tables may have different
            # FK behaviour. The final property delete will expose
            # any real remaining FK restriction.
            pass

    try:
        result = (
            supabase.table("properties")
            .delete()
            .eq("id", property_id)
            .eq("listing_source", "afro_trust")
            .execute()
        )
    except Exception as exc:
        raise HTTPException(
            status_code=409,
            detail=(
                "This property has related operational records "
                "and cannot yet be permanently deleted. "
                f"{exc}"
            ),
        )

    return {
        "success": True,
        "message": "Property permanently deleted.",
        "data": result.data,
    }


@router.post("/properties/{property_id}/publish")
def publish_afro_trust_property(
    property_id: str,
    auth: dict = Depends(get_current_admin),
):
    """
    Direct publishing workflow for listings entered internally
    by Afro Trust Investments.

    Broker and property-owner listings must continue through
    the normal moderation/approval workflow.
    """

    property_row = get_property_or_404(property_id)

    if property_row.get("listing_source") != "afro_trust":
        raise HTTPException(
            status_code=403,
            detail=(
                "Direct publishing is only available for "
                "Afro Trust internal listings."
            ),
        )

    images_result = (
        supabase.table("property_images")
        .select("id")
        .eq("property_id", property_id)
        .limit(1)
        .execute()
    )

    if not images_result.data:
        raise HTTPException(
            status_code=400,
            detail=(
                "Upload at least one property photo before "
                "publishing."
            ),
        )

    result = (
        supabase.table("properties")
        .update(
            {
                "verification_status": "approved",
                "is_published": True,
            }
        )
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="published",
        new_status="approved",
        new_published=True,
        reason="Afro Trust internal listing published.",
        notes=None,
    )

    return {
        "success": True,
        "message": (
            "Afro Trust property published successfully."
        ),
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/approve")
def approve_property(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    property_row = get_property_or_404(property_id)

    update_data = {
        "verification_status": "approved",
        "is_published": True,
    }

    result = (
        supabase.table("properties")
        .update(update_data)
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="approved",
        new_status="approved",
        new_published=True,
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property approved and published.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/reject")
def reject_property(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A rejection reason is required.",
        )

    property_row = get_property_or_404(property_id)

    result = (
        supabase.table("properties")
        .update(
            {
                "verification_status": "rejected",
                "is_published": False,
            }
        )
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="rejected",
        new_status="rejected",
        new_published=False,
        reason=payload.reason.strip(),
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property rejected.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/return")
def return_property_for_correction(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A correction reason is required.",
        )

    property_row = get_property_or_404(property_id)

    result = (
        supabase.table("properties")
        .update(
            {
                "verification_status": "pending",
                "is_published": False,
            }
        )
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="returned_for_correction",
        new_status="pending",
        new_published=False,
        reason=payload.reason.strip(),
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property returned for correction.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/unpublish")
def unpublish_property(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    property_row = get_property_or_404(property_id)

    result = (
        supabase.table("properties")
        .update({"is_published": False})
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="unpublished",
        new_published=False,
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property unpublished.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/feature")
def feature_property(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    property_row = get_property_or_404(property_id)

    if property_row.get("verification_status") != "approved":
        raise HTTPException(
            status_code=400,
            detail="Only approved properties can be featured.",
        )

    result = (
        supabase.table("properties")
        .update({"is_featured": True})
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="featured",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property featured.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/properties/{property_id}/unfeature")
def unfeature_property(
    property_id: str,
    payload: ModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    property_row = get_property_or_404(property_id)

    result = (
        supabase.table("properties")
        .update({"is_featured": False})
        .eq("id", property_id)
        .execute()
    )

    record_moderation(
        property_row,
        auth,
        action="unfeatured",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Property removed from featured listings.",
        "data": result.data[0] if result.data else None,
    }


# ============================================================
# BROKER ADMINISTRATION
# ============================================================

class BrokerModerationRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=2000)


def get_broker_or_404(broker_id: str):
    result = (
        supabase.table("brokers")
        .select("*")
        .eq("id", broker_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Broker not found.",
        )

    return result.data[0]


def record_broker_moderation(
    broker: dict,
    auth: dict,
    action: str,
    new_status: str | None = None,
    reason: str | None = None,
    notes: str | None = None,
):
    supabase.table("broker_verification_history").insert(
        {
            "broker_id": broker["id"],
            "moderator_id": moderator_id(auth),
            "action": action,
            "previous_status": broker.get(
                "verification_status"
            ),
            "new_status": (
                new_status
                if new_status is not None
                else broker.get("verification_status")
            ),
            "reason": reason,
            "notes": notes,
        }
    ).execute()


@router.get("/brokers")
def admin_brokers(
    verification_status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("brokers")
        .select("*")
        .order("created_at", desc=True)
    )

    if verification_status:
        query = query.eq(
            "verification_status",
            verification_status,
        )

    brokers = query.execute().data or []

    if not brokers:
        return {
            "success": True,
            "data": [],
        }

    user_ids = [
        row["user_id"]
        for row in brokers
        if row.get("user_id")
    ]

    profiles = []

    if user_ids:
        profiles = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,whatsapp_number,"
                "role,is_active"
            )
            .in_("id", user_ids)
            .execute()
        ).data or []

    profile_map = {
        row["id"]: row
        for row in profiles
    }

    broker_ids = [row["id"] for row in brokers]

    properties = []

    if broker_ids:
        properties = (
            supabase.table("properties")
            .select(
                "id,broker_id,verification_status,"
                "is_published,views_count"
            )
            .in_("broker_id", broker_ids)
            .execute()
        ).data or []

    for broker in brokers:
        profile = profile_map.get(
            broker.get("user_id"),
            {},
        )

        broker_properties = [
            row
            for row in properties
            if row.get("broker_id") == broker["id"]
        ]

        broker["profile"] = profile

        broker["statistics"] = {
            "total_properties": len(broker_properties),
            "approved_properties": sum(
                1
                for row in broker_properties
                if row.get("verification_status")
                == "approved"
            ),
            "published_properties": sum(
                1
                for row in broker_properties
                if row.get("is_published") is True
            ),
            "total_views": sum(
                int(row.get("views_count") or 0)
                for row in broker_properties
            ),
        }

        # Never expose the complete NIN in list results.
        broker.pop("nin", None)

    return {
        "success": True,
        "data": brokers,
    }


@router.get("/brokers/{broker_id}")
def admin_broker_detail(
    broker_id: str,
    auth: dict = Depends(get_current_admin),
):
    broker = get_broker_or_404(broker_id)

    profile_result = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "role,is_active"
        )
        .eq("id", broker["user_id"])
        .limit(1)
        .execute()
    )

    profile = (
        profile_result.data[0]
        if profile_result.data
        else None
    )

    properties = (
        supabase.table("properties")
        .select(
            "id,title,price,currency,"
            "verification_status,is_published,"
            "is_featured,status,views_count,"
            "created_at"
        )
        .eq("broker_id", broker_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    history = (
        supabase.table("broker_verification_history")
        .select("*")
        .eq("broker_id", broker_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    nin = broker.get("nin")

    # Admin needs identity verification information,
    # but we still avoid returning unnecessary full identity
    # numbers to the frontend.
    if nin:
        clean = str(nin).strip()

        if len(clean) > 6:
            broker["nin_masked"] = (
                clean[:3]
                + ("*" * (len(clean) - 6))
                + clean[-3:]
            )
        else:
            broker["nin_masked"] = "******"
    else:
        broker["nin_masked"] = None

    broker.pop("nin", None)

    statistics = {
        "total_properties": len(properties),
        "pending_properties": sum(
            1
            for row in properties
            if row.get("verification_status") == "pending"
        ),
        "approved_properties": sum(
            1
            for row in properties
            if row.get("verification_status") == "approved"
        ),
        "published_properties": sum(
            1
            for row in properties
            if row.get("is_published") is True
        ),
        "total_views": sum(
            int(row.get("views_count") or 0)
            for row in properties
        ),
    }

    return {
        "success": True,
        "data": {
            "broker": broker,
            "profile": profile,
            "statistics": statistics,
            "properties": properties,
            "verification_history": history,
        },
    }


@router.post("/brokers/{broker_id}/verify")
def verify_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update(
            {
                "verification_status": "verified",
                "verification_notes": payload.notes,
                "verified_at": datetime.now(timezone.utc).isoformat(),
                "verified_by": moderator_id(auth),
                "suspended_at": None,
                "suspension_reason": None,
            }
        )
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="verified",
        new_status="verified",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker verified successfully.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/reject")
def reject_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A rejection reason is required.",
        )

    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update(
            {
                "verification_status": "rejected",
                "verification_notes": payload.reason.strip(),
                "verified_at": None,
                "verified_by": None,
            }
        )
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="rejected",
        new_status="rejected",
        reason=payload.reason.strip(),
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker verification rejected.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/return")
def return_broker_for_correction(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A correction reason is required.",
        )

    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update(
            {
                "verification_status": "pending",
                "verification_notes": payload.reason.strip(),
                "verified_at": None,
                "verified_by": None,
            }
        )
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="returned_for_correction",
        new_status="pending",
        reason=payload.reason.strip(),
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker returned for correction.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/suspend")
def suspend_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A suspension reason is required.",
        )

    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update(
            {
                "verification_status": "suspended",
                "suspended_at": datetime.now(timezone.utc).isoformat(),
                "suspension_reason": payload.reason.strip(),
            }
        )
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="suspended",
        new_status="suspended",
        reason=payload.reason.strip(),
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker suspended.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/reactivate")
def reactivate_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update(
            {
                "verification_status": "verified",
                "suspended_at": None,
                "suspension_reason": None,
            }
        )
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="reactivated",
        new_status="verified",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker reactivated.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/feature")
def feature_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    broker = get_broker_or_404(broker_id)

    if broker.get("verification_status") != "verified":
        raise HTTPException(
            status_code=400,
            detail="Only verified brokers can be featured.",
        )

    result = (
        supabase.table("brokers")
        .update({"is_featured": True})
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="featured",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker featured.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/brokers/{broker_id}/unfeature")
def unfeature_broker(
    broker_id: str,
    payload: BrokerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    broker = get_broker_or_404(broker_id)

    result = (
        supabase.table("brokers")
        .update({"is_featured": False})
        .eq("id", broker_id)
        .execute()
    )

    record_broker_moderation(
        broker,
        auth,
        action="unfeatured",
        reason=payload.reason,
        notes=payload.notes,
    )

    return {
        "success": True,
        "message": "Broker removed from featured brokers.",
        "data": result.data[0] if result.data else None,
    }


# ============================================================
# PROPERTY OWNER ADMINISTRATION
# ============================================================

class OwnerModerationRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=2000)


def get_owner_or_404(owner_id: str):
    result = (
        supabase.table("property_owners")
        .select("*")
        .eq("id", owner_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Property owner not found.",
        )

    return result.data[0]


def record_owner_moderation(
    owner: dict,
    auth: dict,
    action: str,
    new_status: str | None = None,
    reason: str | None = None,
    notes: str | None = None,
):
    supabase.table(
        "property_owner_verification_history"
    ).insert(
        {
            "owner_id": owner["id"],
            "moderator_id": moderator_id(auth),
            "action": action,
            "previous_status": owner.get(
                "verification_status"
            ),
            "new_status": (
                new_status
                if new_status is not None
                else owner.get("verification_status")
            ),
            "reason": reason,
            "notes": notes,
        }
    ).execute()


@router.get("/property-owners")
def admin_property_owners(
    verification_status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("property_owners")
        .select("*")
        .order("created_at", desc=True)
    )

    if verification_status:
        query = query.eq(
            "verification_status",
            verification_status,
        )

    owners = query.execute().data or []

    if not owners:
        return {
            "success": True,
            "data": [],
        }

    user_ids = [
        row["user_id"]
        for row in owners
        if row.get("user_id")
    ]

    profiles = []

    if user_ids:
        profiles = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,whatsapp_number,"
                "role,is_active"
            )
            .in_("id", user_ids)
            .execute()
        ).data or []

    profile_map = {
        row["id"]: row
        for row in profiles
    }

    owner_ids = [row["id"] for row in owners]

    properties = []

    if owner_ids:
        properties = (
            supabase.table("properties")
            .select(
                "id,owner_id,verification_status,"
                "is_published,status"
            )
            .in_("owner_id", owner_ids)
            .execute()
        ).data or []

    for owner in owners:
        owner_properties = [
            row
            for row in properties
            if row.get("owner_id") == owner["id"]
        ]

        owner["profile"] = profile_map.get(
            owner.get("user_id"),
            {},
        )

        owner["statistics"] = {
            "total_properties": len(owner_properties),
            "approved_properties": sum(
                1
                for row in owner_properties
                if row.get("verification_status")
                == "approved"
            ),
            "published_properties": sum(
                1
                for row in owner_properties
                if row.get("is_published") is True
            ),
        }

        # Identity number must not appear in directory results.
        owner.pop("nin", None)

    return {
        "success": True,
        "data": owners,
    }


@router.get("/property-owners/{owner_id}")
def admin_property_owner_detail(
    owner_id: str,
    auth: dict = Depends(get_current_admin),
):
    owner = get_owner_or_404(owner_id)

    profile_result = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "role,is_active"
        )
        .eq("id", owner["user_id"])
        .limit(1)
        .execute()
    )

    profile = (
        profile_result.data[0]
        if profile_result.data
        else None
    )

    properties = (
        supabase.table("properties")
        .select(
            "id,title,price,currency,"
            "verification_status,is_published,"
            "is_featured,status,created_at"
        )
        .eq("owner_id", owner_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    history = (
        supabase.table(
            "property_owner_verification_history"
        )
        .select("*")
        .eq("owner_id", owner_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    nin = owner.get("nin")

    if nin:
        clean = str(nin).strip()

        if len(clean) > 6:
            owner["nin_masked"] = (
                clean[:3]
                + ("*" * (len(clean) - 6))
                + clean[-3:]
            )
        else:
            owner["nin_masked"] = "******"
    else:
        owner["nin_masked"] = None

    owner.pop("nin", None)

    return {
        "success": True,
        "data": {
            "owner": owner,
            "profile": profile,
            "statistics": {
                "total_properties": len(properties),
                "pending_properties": sum(
                    1
                    for row in properties
                    if row.get("verification_status")
                    == "pending"
                ),
                "approved_properties": sum(
                    1
                    for row in properties
                    if row.get("verification_status")
                    == "approved"
                ),
                "published_properties": sum(
                    1
                    for row in properties
                    if row.get("is_published") is True
                ),
            },
            "properties": properties,
            "verification_history": history,
        },
    }


@router.post("/property-owners/{owner_id}/verify")
def verify_property_owner(
    owner_id: str,
    payload: OwnerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    owner = get_owner_or_404(owner_id)

    result = (
        supabase.table("property_owners")
        .update(
            {
                "verification_status": "verified",
                "verification_notes": payload.notes,
                "verified_at": datetime.now(
                    timezone.utc
                ).isoformat(),
                "verified_by": moderator_id(auth),
                "is_active": True,
            }
        )
        .eq("id", owner_id)
        .execute()
    )

    record_owner_moderation(
        owner,
        auth,
        "verified",
        "verified",
        payload.reason,
        payload.notes,
    )

    return {
        "success": True,
        "message": "Property owner verified.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/property-owners/{owner_id}/reject")
def reject_property_owner(
    owner_id: str,
    payload: OwnerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A rejection reason is required.",
        )

    owner = get_owner_or_404(owner_id)

    result = (
        supabase.table("property_owners")
        .update(
            {
                "verification_status": "rejected",
                "verification_notes": payload.reason.strip(),
                "verified_at": None,
                "verified_by": None,
            }
        )
        .eq("id", owner_id)
        .execute()
    )

    record_owner_moderation(
        owner,
        auth,
        "rejected",
        "rejected",
        payload.reason.strip(),
        payload.notes,
    )

    return {
        "success": True,
        "message": "Property owner verification rejected.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/property-owners/{owner_id}/return")
def return_property_owner(
    owner_id: str,
    payload: OwnerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A correction reason is required.",
        )

    owner = get_owner_or_404(owner_id)

    result = (
        supabase.table("property_owners")
        .update(
            {
                "verification_status": "pending",
                "verification_notes": payload.reason.strip(),
                "verified_at": None,
                "verified_by": None,
            }
        )
        .eq("id", owner_id)
        .execute()
    )

    record_owner_moderation(
        owner,
        auth,
        "returned_for_correction",
        "pending",
        payload.reason.strip(),
        payload.notes,
    )

    return {
        "success": True,
        "message": "Owner returned for correction.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/property-owners/{owner_id}/suspend")
def suspend_property_owner(
    owner_id: str,
    payload: OwnerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    if not payload.reason or not payload.reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A suspension reason is required.",
        )

    owner = get_owner_or_404(owner_id)

    result = (
        supabase.table("property_owners")
        .update(
            {
                "verification_status": "suspended",
                "verification_notes": payload.reason.strip(),
                "is_active": False,
            }
        )
        .eq("id", owner_id)
        .execute()
    )

    record_owner_moderation(
        owner,
        auth,
        "suspended",
        "suspended",
        payload.reason.strip(),
        payload.notes,
    )

    return {
        "success": True,
        "message": "Property owner suspended.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/property-owners/{owner_id}/reactivate")
def reactivate_property_owner(
    owner_id: str,
    payload: OwnerModerationRequest,
    auth: dict = Depends(get_current_admin),
):
    owner = get_owner_or_404(owner_id)

    result = (
        supabase.table("property_owners")
        .update(
            {
                "verification_status": "verified",
                "verification_notes": payload.notes,
                "is_active": True,
            }
        )
        .eq("id", owner_id)
        .execute()
    )

    record_owner_moderation(
        owner,
        auth,
        "reactivated",
        "verified",
        payload.reason,
        payload.notes,
    )

    return {
        "success": True,
        "message": "Property owner reactivated.",
        "data": result.data[0] if result.data else None,
    }


# ============================================================
# ADMIN CRM - ENQUIRIES & VIEWINGS
# ============================================================

class EnquiryUpdateRequest(BaseModel):
    status: str | None = None
    admin_notes: str | None = Field(default=None, max_length=5000)
    assigned_to: str | None = None


class ViewingUpdateRequest(BaseModel):
    status: str | None = None
    scheduled_date: str | None = None
    scheduled_time: str | None = None
    meeting_location: str | None = Field(default=None, max_length=1000)
    admin_notes: str | None = Field(default=None, max_length=5000)
    assigned_to: str | None = None


def crm_property_map(property_ids: list[str]):
    if not property_ids:
        return {}

    rows = (
        supabase.table("properties")
        .select(
            "id,title,price,currency,status,"
            "verification_status,is_published,"
            "listing_source,broker_id,owner_id"
        )
        .in_("id", list(set(property_ids)))
        .execute()
    ).data or []

    return {row["id"]: row for row in rows}


@router.get("/enquiries")
def admin_enquiries(
    status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("enquiries")
        .select("*")
        .order("created_at", desc=True)
    )

    if status:
        query = query.eq("status", status)

    rows = query.execute().data or []

    properties = crm_property_map(
        [
            row["property_id"]
            for row in rows
            if row.get("property_id")
        ]
    )

    for row in rows:
        row["property"] = properties.get(
            row.get("property_id")
        )

    return {
        "success": True,
        "data": rows,
    }


@router.get("/enquiries/{enquiry_id}")
def admin_enquiry_detail(
    enquiry_id: str,
    auth: dict = Depends(get_current_admin),
):
    result = (
        supabase.table("enquiries")
        .select("*")
        .eq("id", enquiry_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found.",
        )

    enquiry = result.data[0]

    property_result = (
        supabase.table("properties")
        .select(
            "id,title,description,price,currency,"
            "status,verification_status,is_published,"
            "listing_source,broker_id,owner_id"
        )
        .eq("id", enquiry["property_id"])
        .limit(1)
        .execute()
    )

    property_data = (
        property_result.data[0]
        if property_result.data
        else None
    )

    viewings = (
        supabase.table("viewing_requests")
        .select("*")
        .eq("property_id", enquiry["property_id"])
        .order("created_at", desc=True)
        .execute()
    ).data or []

    related_viewings = [
        row
        for row in viewings
        if (
            row.get("enquiry_id") == enquiry_id
            or (
                not row.get("enquiry_id")
                and enquiry.get("customer_user_id")
                and row.get("customer_user_id")
                == enquiry.get("customer_user_id")
            )
            or (
                not row.get("enquiry_id")
                and enquiry.get("phone")
                and row.get("phone") == enquiry.get("phone")
            )
        )
    ]

    return {
        "success": True,
        "data": {
            "enquiry": enquiry,
            "property": property_data,
            "viewings": related_viewings,
        },
    }


@router.patch("/enquiries/{enquiry_id}")
def update_admin_enquiry(
    enquiry_id: str,
    payload: EnquiryUpdateRequest,
    auth: dict = Depends(get_current_admin),
):
    existing = (
        supabase.table("enquiries")
        .select("*")
        .eq("id", enquiry_id)
        .limit(1)
        .execute()
    )

    if not existing.data:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found.",
        )

    allowed_statuses = {
        "new",
        "contacted",
        "viewing_scheduled",
        "negotiating",
        "closed",
        "lost",
    }

    update = {}

    if payload.status is not None:
        if payload.status not in allowed_statuses:
            raise HTTPException(
                status_code=400,
                detail="Invalid enquiry status.",
            )

        update["status"] = payload.status

        if payload.status == "contacted":
            update["contacted_at"] = datetime.now(
                timezone.utc
            ).isoformat()

        if payload.status in {"closed", "lost"}:
            update["closed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

    if payload.admin_notes is not None:
        update["admin_notes"] = payload.admin_notes

    if payload.assigned_to is not None:
        update["assigned_to"] = (
            payload.assigned_to or None
        )

    if not update:
        return {
            "success": True,
            "message": "No changes supplied.",
            "data": existing.data[0],
        }

    result = (
        supabase.table("enquiries")
        .update(update)
        .eq("id", enquiry_id)
        .execute()
    )

    return {
        "success": True,
        "message": "Enquiry updated.",
        "data": result.data[0] if result.data else None,
    }


@router.get("/viewings")
def admin_viewings(
    status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("viewing_requests")
        .select("*")
        .order("created_at", desc=True)
    )

    if status:
        query = query.eq("status", status)

    rows = query.execute().data or []

    properties = crm_property_map(
        [
            row["property_id"]
            for row in rows
            if row.get("property_id")
        ]
    )

    for row in rows:
        row["property"] = properties.get(
            row.get("property_id")
        )

    return {
        "success": True,
        "data": rows,
    }


@router.get("/viewings/{viewing_id}")
def admin_viewing_detail(
    viewing_id: str,
    auth: dict = Depends(get_current_admin),
):
    result = (
        supabase.table("viewing_requests")
        .select("*")
        .eq("id", viewing_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Viewing request not found.",
        )

    viewing = result.data[0]

    property_result = (
        supabase.table("properties")
        .select(
            "id,title,description,price,currency,"
            "status,verification_status,is_published,"
            "listing_source,broker_id,owner_id"
        )
        .eq("id", viewing["property_id"])
        .limit(1)
        .execute()
    )

    enquiry = None

    if viewing.get("enquiry_id"):
        enquiry_result = (
            supabase.table("enquiries")
            .select("*")
            .eq("id", viewing["enquiry_id"])
            .limit(1)
            .execute()
        )

        if enquiry_result.data:
            enquiry = enquiry_result.data[0]

    return {
        "success": True,
        "data": {
            "viewing": viewing,
            "property": (
                property_result.data[0]
                if property_result.data
                else None
            ),
            "enquiry": enquiry,
        },
    }


@router.patch("/viewings/{viewing_id}")
def update_admin_viewing(
    viewing_id: str,
    payload: ViewingUpdateRequest,
    auth: dict = Depends(get_current_admin),
):
    existing = (
        supabase.table("viewing_requests")
        .select("*")
        .eq("id", viewing_id)
        .limit(1)
        .execute()
    )

    if not existing.data:
        raise HTTPException(
            status_code=404,
            detail="Viewing request not found.",
        )

    allowed_statuses = {
        "requested",
        "contacted",
        "scheduled",
        "confirmed",
        "completed",
        "cancelled",
        "no_show",
    }

    update = {}

    if payload.status is not None:
        if payload.status not in allowed_statuses:
            raise HTTPException(
                status_code=400,
                detail="Invalid viewing status.",
            )

        update["status"] = payload.status

        if payload.status == "confirmed":
            update["confirmed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

        if payload.status == "completed":
            update["completed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

        if payload.status == "cancelled":
            update["cancelled_at"] = datetime.now(
                timezone.utc
            ).isoformat()

    if payload.scheduled_date is not None:
        update["scheduled_date"] = (
            payload.scheduled_date or None
        )

    if payload.scheduled_time is not None:
        update["scheduled_time"] = (
            payload.scheduled_time or None
        )

    if payload.meeting_location is not None:
        update["meeting_location"] = (
            payload.meeting_location
        )

    if payload.admin_notes is not None:
        update["admin_notes"] = payload.admin_notes

    if payload.assigned_to is not None:
        update["assigned_to"] = (
            payload.assigned_to or None
        )

    result = (
        supabase.table("viewing_requests")
        .update(update)
        .eq("id", viewing_id)
        .execute()
    )

    return {
        "success": True,
        "message": "Viewing updated.",
        "data": result.data[0] if result.data else None,
    }


@router.post("/enquiries/{enquiry_id}/create-viewing")
def create_viewing_from_enquiry(
    enquiry_id: str,
    payload: ViewingUpdateRequest,
    auth: dict = Depends(get_current_admin),
):
    result = (
        supabase.table("enquiries")
        .select("*")
        .eq("id", enquiry_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found.",
        )

    enquiry = result.data[0]

    viewing = {
        "property_id": enquiry["property_id"],
        "customer_user_id": enquiry.get(
            "customer_user_id"
        ),
        "full_name": enquiry.get("full_name"),
        "phone": enquiry.get("phone"),
        "whatsapp_number": enquiry.get(
            "whatsapp_number"
        ),
        "preferred_date": payload.scheduled_date,
        "preferred_time": payload.scheduled_time,
        "notes": enquiry.get("message"),
        "status": "scheduled",
        "enquiry_id": enquiry_id,
        "scheduled_date": payload.scheduled_date,
        "scheduled_time": payload.scheduled_time,
        "meeting_location": payload.meeting_location,
        "admin_notes": payload.admin_notes,
        "assigned_to": payload.assigned_to,
    }

    created = (
        supabase.table("viewing_requests")
        .insert(viewing)
        .execute()
    )

    (
        supabase.table("enquiries")
        .update(
            {
                "status": "viewing_scheduled",
            }
        )
        .eq("id", enquiry_id)
        .execute()
    )

    return {
        "success": True,
        "message": "Viewing scheduled from enquiry.",
        "data": created.data[0] if created.data else None,
    }


# ============================================================
# ADMIN - DEALS & BUSINESS ANALYTICS
# ============================================================

class DealCreateRequest(BaseModel):
    property_id: str
    customer_id: str | None = None
    enquiry_id: str | None = None
    viewing_id: str | None = None

    deal_type: str
    agreed_amount: float | None = None
    currency: str = "UGX"

    commission_type: str | None = None
    commission_rate: float | None = None
    commission_amount: float | None = None

    deal_date: str | None = None
    expected_close_date: str | None = None
    notes: str | None = Field(default=None, max_length=5000)


class DealUpdateRequest(BaseModel):
    status: str | None = None

    agreed_amount: float | None = None
    currency: str | None = None

    commission_type: str | None = None
    commission_rate: float | None = None
    commission_amount: float | None = None
    commission_paid: float | None = None

    payment_status: str | None = None

    deal_date: str | None = None
    expected_close_date: str | None = None

    notes: str | None = Field(default=None, max_length=5000)
    cancellation_reason: str | None = Field(
        default=None,
        max_length=2000,
    )


def deal_property_or_404(property_id: str):
    result = (
        supabase.table("properties")
        .select(
            "id,title,price,currency,status,"
            "listing_source,broker_id,owner_id,"
            "verification_status,is_published"
        )
        .eq("id", property_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Property not found.",
        )

    return result.data[0]


def calculate_commission(
    agreed_amount,
    commission_type,
    commission_rate,
    commission_amount,
):
    if commission_type == "percentage":
        if agreed_amount is None or commission_rate is None:
            return commission_amount

        return round(
            float(agreed_amount)
            * float(commission_rate)
            / 100,
            2,
        )

    if commission_type == "fixed":
        return commission_amount

    return commission_amount


@router.get("/deals")
def admin_deals(
    status: str | None = None,
    auth: dict = Depends(get_current_admin),
):
    query = (
        supabase.table("property_deals")
        .select("*")
        .order("created_at", desc=True)
    )

    if status:
        query = query.eq("status", status)

    deals = query.execute().data or []

    property_ids = [
        row["property_id"]
        for row in deals
        if row.get("property_id")
    ]

    properties = crm_property_map(property_ids)

    for deal in deals:
        deal["property"] = properties.get(
            deal.get("property_id")
        )

    return {
        "success": True,
        "data": deals,
    }


@router.get("/deals/{deal_id}")
def admin_deal_detail(
    deal_id: str,
    auth: dict = Depends(get_current_admin),
):
    result = (
        supabase.table("property_deals")
        .select("*")
        .eq("id", deal_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Deal not found.",
        )

    deal = result.data[0]
    property_data = deal_property_or_404(
        deal["property_id"]
    )

    customer = None

    if deal.get("customer_id"):
        customer_result = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,"
                "whatsapp_number,role"
            )
            .eq("id", deal["customer_id"])
            .limit(1)
            .execute()
        )

        if customer_result.data:
            customer = customer_result.data[0]

    enquiry = None

    if deal.get("enquiry_id"):
        result_enquiry = (
            supabase.table("enquiries")
            .select("*")
            .eq("id", deal["enquiry_id"])
            .limit(1)
            .execute()
        )

        if result_enquiry.data:
            enquiry = result_enquiry.data[0]

    viewing = None

    if deal.get("viewing_id"):
        result_viewing = (
            supabase.table("viewing_requests")
            .select("*")
            .eq("id", deal["viewing_id"])
            .limit(1)
            .execute()
        )

        if result_viewing.data:
            viewing = result_viewing.data[0]

    supplier = None

    if deal.get("broker_id"):
        broker_result = (
            supabase.table("brokers")
            .select(
                "id,public_name,business_name,"
                "verification_status"
            )
            .eq("id", deal["broker_id"])
            .limit(1)
            .execute()
        )

        if broker_result.data:
            supplier = {
                "type": "broker",
                **broker_result.data[0],
            }

    elif deal.get("owner_id"):
        owner_result = (
            supabase.table("property_owners")
            .select(
                "id,display_name,"
                "verification_status"
            )
            .eq("id", deal["owner_id"])
            .limit(1)
            .execute()
        )

        if owner_result.data:
            supplier = {
                "type": "property_owner",
                **owner_result.data[0],
            }

    return {
        "success": True,
        "data": {
            "deal": deal,
            "property": property_data,
            "customer": customer,
            "supplier": supplier,
            "enquiry": enquiry,
            "viewing": viewing,
        },
    }


@router.post("/deals")
def create_admin_deal(
    payload: DealCreateRequest,
    auth: dict = Depends(get_current_admin),
):
    property_data = deal_property_or_404(
        payload.property_id
    )

    allowed_types = {
        "sale",
        "rent",
        "lease",
    }

    if payload.deal_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Invalid deal type.",
        )

    if payload.commission_type not in {
        None,
        "percentage",
        "fixed",
    }:
        raise HTTPException(
            status_code=400,
            detail="Invalid commission type.",
        )

    commission = calculate_commission(
        payload.agreed_amount,
        payload.commission_type,
        payload.commission_rate,
        payload.commission_amount,
    )

    row = {
        "property_id": payload.property_id,
        "broker_id": property_data.get("broker_id"),
        "owner_id": property_data.get("owner_id"),
        "customer_id": payload.customer_id,
        "enquiry_id": payload.enquiry_id,
        "viewing_id": payload.viewing_id,

        "deal_type": payload.deal_type,
        "agreed_amount": payload.agreed_amount,
        "currency": payload.currency,

        "status": "open",

        "commission_type": payload.commission_type,
        "commission_rate": payload.commission_rate,
        "commission_amount": commission,
        "commission_paid": 0,
        "payment_status": "unpaid",

        "deal_date": payload.deal_date,
        "expected_close_date": (
            payload.expected_close_date
        ),

        "notes": payload.notes,
    }

    result = (
        supabase.table("property_deals")
        .insert(row)
        .execute()
    )

    return {
        "success": True,
        "message": "Deal created successfully.",
        "data": result.data[0] if result.data else None,
    }


@router.patch("/deals/{deal_id}")
def update_admin_deal(
    deal_id: str,
    payload: DealUpdateRequest,
    auth: dict = Depends(get_current_admin),
):
    existing_result = (
        supabase.table("property_deals")
        .select("*")
        .eq("id", deal_id)
        .limit(1)
        .execute()
    )

    if not existing_result.data:
        raise HTTPException(
            status_code=404,
            detail="Deal not found.",
        )

    existing = existing_result.data[0]

    allowed_statuses = {
        "open",
        "negotiation",
        "deposit_paid",
        "completed",
        "cancelled",
        "lost",
    }

    allowed_payment_statuses = {
        "unpaid",
        "partially_paid",
        "paid",
    }

    update = {}

    values = payload.model_dump(
        exclude_unset=True
    )

    if "status" in values:
        if values["status"] not in allowed_statuses:
            raise HTTPException(
                status_code=400,
                detail="Invalid deal status.",
            )

        update["status"] = values["status"]

        if values["status"] == "completed":
            update["completed_at"] = datetime.now(
                timezone.utc
            ).isoformat()

            update["verified_at"] = datetime.now(
                timezone.utc
            ).isoformat()

            update["verified_by"] = moderator_id(auth)

        if values["status"] in {
            "cancelled",
            "lost",
        }:
            update["cancelled_at"] = datetime.now(
                timezone.utc
            ).isoformat()

    if "payment_status" in values:
        if (
            values["payment_status"]
            not in allowed_payment_statuses
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid payment status.",
            )

    for field in [
        "agreed_amount",
        "currency",
        "commission_type",
        "commission_rate",
        "commission_amount",
        "commission_paid",
        "payment_status",
        "deal_date",
        "expected_close_date",
        "notes",
        "cancellation_reason",
    ]:
        if field in values:
            update[field] = values[field]

    amount = update.get(
        "agreed_amount",
        existing.get("agreed_amount"),
    )

    commission_type = update.get(
        "commission_type",
        existing.get("commission_type"),
    )

    rate = update.get(
        "commission_rate",
        existing.get("commission_rate"),
    )

    explicit_commission = update.get(
        "commission_amount",
        existing.get("commission_amount"),
    )

    if (
        "agreed_amount" in update
        or "commission_type" in update
        or "commission_rate" in update
    ):
        update["commission_amount"] = (
            calculate_commission(
                amount,
                commission_type,
                rate,
                explicit_commission,
            )
        )

    result = (
        supabase.table("property_deals")
        .update(update)
        .eq("id", deal_id)
        .execute()
    )

    if update.get("status") == "completed":
        property_status = (
            "sold"
            if existing.get("deal_type") == "sale"
            else (
                "rented"
                if existing.get("deal_type") == "rent"
                else "leased"
            )
        )

        (
            supabase.table("properties")
            .update(
                {
                    "status": property_status,
                    "is_published": False,
                }
            )
            .eq("id", existing["property_id"])
            .execute()
        )

    return {
        "success": True,
        "message": "Deal updated successfully.",
        "data": result.data[0] if result.data else None,
    }


@router.get("/analytics")
def admin_business_analytics(
    auth: dict = Depends(get_current_admin),
):
    properties = (
        supabase.table("properties")
        .select(
            "id,title,status,listing_source,"
            "broker_id,owner_id,views_count"
        )
        .execute()
    ).data or []

    enquiries = (
        supabase.table("enquiries")
        .select("id,property_id,status,source")
        .execute()
    ).data or []

    viewings = (
        supabase.table("viewing_requests")
        .select("id,property_id,status")
        .execute()
    ).data or []

    deals = (
        supabase.table("property_deals")
        .select(
            "id,property_id,status,"
            "agreed_amount,currency,"
            "commission_amount,"
            "commission_paid,payment_status"
        )
        .execute()
    ).data or []

    whatsapp = (
        supabase.table("whatsapp_clicks")
        .select("id,property_id,source")
        .execute()
    ).data or []

    view_events = (
        supabase.table("property_views")
        .select("id,property_id")
        .execute()
    ).data or []

    total_views = len(view_events)

    # Older listings may already use aggregate views_count.
    if not total_views:
        total_views = sum(
            int(row.get("views_count") or 0)
            for row in properties
        )

    completed_deals = [
        row
        for row in deals
        if row.get("status") == "completed"
    ]

    active_deals = [
        row
        for row in deals
        if row.get("status")
        in {
            "open",
            "negotiation",
            "deposit_paid",
        }
    ]

    commission_expected = sum(
        float(row.get("commission_amount") or 0)
        for row in deals
        if row.get("status") != "cancelled"
    )

    commission_received = sum(
        float(row.get("commission_paid") or 0)
        for row in deals
    )

    leads = len(enquiries) + len(whatsapp)

    enquiry_conversion = (
        round(
            len(completed_deals)
            / len(enquiries)
            * 100,
            2,
        )
        if enquiries
        else 0
    )

    viewing_conversion = (
        round(
            len(completed_deals)
            / len(viewings)
            * 100,
            2,
        )
        if viewings
        else 0
    )

    property_performance = []

    for property_row in properties:
        property_id = property_row["id"]

        property_enquiries = sum(
            1
            for row in enquiries
            if row.get("property_id") == property_id
        )

        property_whatsapp = sum(
            1
            for row in whatsapp
            if row.get("property_id") == property_id
        )

        property_viewings = sum(
            1
            for row in viewings
            if row.get("property_id") == property_id
        )

        property_deals = sum(
            1
            for row in completed_deals
            if row.get("property_id") == property_id
        )

        event_views = sum(
            1
            for row in view_events
            if row.get("property_id") == property_id
        )

        if view_events:
            views = event_views
        else:
            views = int(
                property_row.get("views_count") or 0
            )

        property_performance.append(
            {
                "property_id": property_id,
                "title": property_row.get("title"),
                "listing_source": property_row.get(
                    "listing_source"
                ),
                "views": views,
                "enquiries": property_enquiries,
                "whatsapp_clicks": property_whatsapp,
                "viewings": property_viewings,
                "completed_deals": property_deals,
            }
        )

    property_performance.sort(
        key=lambda x: (
            x["completed_deals"],
            x["viewings"],
            x["enquiries"] + x["whatsapp_clicks"],
            x["views"],
        ),
        reverse=True,
    )

    return {
        "success": True,
        "data": {
            "funnel": {
                "property_views": total_views,
                "enquiries": len(enquiries),
                "whatsapp_clicks": len(whatsapp),
                "total_leads": leads,
                "viewings": len(viewings),
                "completed_viewings": sum(
                    1
                    for row in viewings
                    if row.get("status")
                    == "completed"
                ),
                "deals": len(deals),
                "active_deals": len(active_deals),
                "completed_deals": len(
                    completed_deals
                ),
            },
            "financial": {
                "commission_expected": (
                    commission_expected
                ),
                "commission_received": (
                    commission_received
                ),
                "commission_outstanding": max(
                    commission_expected
                    - commission_received,
                    0,
                ),
            },
            "conversion": {
                "enquiry_to_completed_deal":
                    enquiry_conversion,
                "viewing_to_completed_deal":
                    viewing_conversion,
            },
            "property_performance":
                property_performance[:20],
        },
    }
