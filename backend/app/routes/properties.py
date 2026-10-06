from pydantic import BaseModel, Field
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


PUBLIC_PROPERTY_FIELDS = (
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
    "views_count,"
    "created_at"
)


@router.get("")
def list_properties(
    limit: int = Query(default=24, ge=1, le=100),
    page: int = Query(default=1, ge=1),
    q: str | None = Query(default=None, max_length=120),
    purpose_id: int | None = Query(default=None, ge=1),
    category_id: int | None = Query(default=None, ge=1),
    subtype_id: int | None = Query(default=None, ge=1),
    country_id: int | None = Query(default=None, ge=1),
    district_id: int | None = Query(default=None, ge=1),
    city_id: int | None = Query(default=None, ge=1),
    area_id: int | None = Query(default=None, ge=1),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    bedrooms: int | None = Query(default=None, ge=0),
    furnished: bool | None = Query(default=None),
    sort: str = Query(default="newest"),
):
    try:
        offset = (page - 1) * limit

        query = (
            supabase.table("properties")
            .select(PUBLIC_PROPERTY_FIELDS)
            .eq("is_published", True)
            .eq("verification_status", "approved")
            .eq("status", "available")
        )

        if q and q.strip():
            search_term = q.strip()

            # -------------------------------------------------
            # Public marketplace keyword search
            #
            # Search property text directly and also resolve
            # human-readable location/category/purpose names
            # into their database IDs.
            #
            # This allows searches such as:
            #   Bwebajja
            #   Wakiso
            #   Entebbe
            #   Apartment
            #   Land
            #   Sale
            #
            # without exposing private supplier information.
            # -------------------------------------------------

            or_filters = [
                f"title.ilike.%{search_term}%",
                f"description.ilike.%{search_term}%",
                f"neighborhood.ilike.%{search_term}%",
                f"landmark.ilike.%{search_term}%",
            ]

            lookup_specs = [
                ("districts", "district_id"),
                ("cities", "city_id"),
                ("areas", "area_id"),
                ("property_categories", "category_id"),
                ("property_subtypes", "subtype_id"),
                ("property_purposes", "purpose_id"),
            ]

            for table_name, property_field in lookup_specs:
                try:
                    lookup_result = (
                        supabase.table(table_name)
                        .select("id,name")
                        .ilike(
                            "name",
                            f"%{search_term}%",
                        )
                        .limit(20)
                        .execute()
                    )

                    lookup_ids = [
                        row["id"]
                        for row in (
                            lookup_result.data or []
                        )
                        if row.get("id") is not None
                    ]

                    if lookup_ids:
                        joined_ids = ",".join(
                            str(value)
                            for value in lookup_ids
                        )

                        or_filters.append(
                            f"{property_field}.in.({joined_ids})"
                        )

                except Exception:
                    # A lookup failure should not make the
                    # whole public marketplace unavailable.
                    pass

            query = query.or_(
                ",".join(or_filters)
            )

        if purpose_id is not None:
            query = query.eq(
                "purpose_id",
                purpose_id,
            )

        if category_id is not None:
            query = query.eq(
                "category_id",
                category_id,
            )

        if subtype_id is not None:
            query = query.eq(
                "subtype_id",
                subtype_id,
            )

        if country_id is not None:
            query = query.eq(
                "country_id",
                country_id,
            )

        if district_id is not None:
            query = query.eq(
                "district_id",
                district_id,
            )

        if city_id is not None:
            query = query.eq(
                "city_id",
                city_id,
            )

        if area_id is not None:
            query = query.eq(
                "area_id",
                area_id,
            )

        if min_price is not None:
            query = query.gte(
                "price",
                min_price,
            )

        if max_price is not None:
            query = query.lte(
                "price",
                max_price,
            )

        if bedrooms is not None:
            query = query.gte(
                "bedrooms",
                bedrooms,
            )

        if furnished is not None:
            query = query.eq(
                "furnished",
                furnished,
            )

        if sort == "price_low":
            query = query.order(
                "price",
                desc=False,
            )

        elif sort == "price_high":
            query = query.order(
                "price",
                desc=True,
            )

        elif sort == "oldest":
            query = query.order(
                "created_at",
                desc=False,
            )

        else:
            query = query.order(
                "created_at",
                desc=True,
            )

        # Request one extra row.
        # If it exists, another page is available.
        result = (
            query
            .range(
                offset,
                offset + limit,
            )
            .execute()
        )

        fetched_rows = result.data or []

        has_more = len(fetched_rows) > limit

        rows = fetched_rows[:limit]

        if not rows:
            return {
                "success": True,
                "data": [],
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "has_more": False,
                },
            }

        property_ids = [
            row["id"]
            for row in rows
        ]

        images = (
            supabase.table("property_images")
            .select(
                "id,property_id,image_url,"
                "is_cover,sort_order"
            )
            .in_("property_id", property_ids)
            .order("sort_order")
            .execute()
        ).data or []

        image_map = {}

        for image in images:
            image_map.setdefault(
                image["property_id"],
                [],
            ).append(image)

        for row in rows:
            row_images = image_map.get(
                row["id"],
                [],
            )

            row["images"] = row_images

            row["cover_image"] = next(
                (
                    image
                    for image in row_images
                    if image.get("is_cover")
                ),
                row_images[0]
                if row_images
                else None,
            )

        return {
            "success": True,
            "data": rows,
            "pagination": {
                "page": page,
                "limit": limit,
                "has_more": has_more,
            },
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
            .select(PUBLIC_PROPERTY_FIELDS)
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

        property_row = result.data[0]

        images = (
            supabase.table("property_images")
            .select(
                "id,property_id,image_url,is_cover,sort_order"
            )
            .eq(
                "property_id",
                str(property_id),
            )
            .order("sort_order")
            .execute()
        ).data or []

        property_row["images"] = images

        property_row["cover_image"] = next(
            (
                image
                for image in images
                if image.get("is_cover")
            ),
            images[0]
            if images
            else None,
        )

        return {
            "success": True,
            "data": property_row,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        )


# ============================================================
# PUBLIC PROPERTY LEADS & TRACKING
# ============================================================

class PublicEnquiryRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=7, max_length=40)
    whatsapp_number: str | None = Field(
        default=None,
        max_length=40,
    )
    email: str | None = Field(
        default=None,
        max_length=254,
    )
    message: str | None = Field(
        default=None,
        max_length=3000,
    )
    source: str = "website"


class PublicTrackingRequest(BaseModel):
    source: str = "website"


PUBLIC_LEAD_SOURCES = {
    "website",
    "whatsapp",
    "tiktok",
    "facebook",
    "instagram",
    "google",
    "referral",
    "other",
}


def public_property_or_404(property_id: str):
    """
    Only public, approved properties may generate
    public enquiries or tracking events.
    """

    result = (
        supabase.table("properties")
        .select(
            "id,title,status,"
            "verification_status,is_published"
        )
        .eq("id", property_id)
        .eq("verification_status", "approved")
        .eq("is_published", True)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Published property not found.",
        )

    return result.data[0]


def clean_optional_text(value):
    if value is None:
        return None

    value = str(value).strip()

    return value or None


def clean_public_source(source: str | None):
    value = (source or "website").strip().lower()

    if value not in PUBLIC_LEAD_SOURCES:
        return "website"

    return value


@router.post(
    "/{property_id}/enquiries",
    status_code=201,
)
def create_public_property_enquiry(
    property_id: str,
    payload: PublicEnquiryRequest,
):
    public_property_or_404(property_id)

    full_name = payload.full_name.strip()
    phone = payload.phone.strip()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Please enter your full name.",
        )

    if len(phone) < 7:
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid phone number.",
        )

    row = {
        "property_id": property_id,
        "full_name": full_name,
        "phone": phone,
        "whatsapp_number": (
            clean_optional_text(
                payload.whatsapp_number
            )
            or phone
        ),
        "email": clean_optional_text(payload.email),
        "message": clean_optional_text(
            payload.message
        ),
        "source": clean_public_source(
            payload.source
        ),
        "status": "new",
    }

    result = (
        supabase.table("enquiries")
        .insert(row)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Enquiry could not be submitted.",
        )

    enquiry = result.data[0]

    return {
        "success": True,
        "message": (
            "Your enquiry has been received. "
            "Afro Trust will contact you."
        ),
        "data": {
            "id": enquiry.get("id"),
            "property_id": property_id,
            "status": enquiry.get(
                "status",
                "new",
            ),
        },
    }


@router.post(
    "/{property_id}/track-view",
    status_code=201,
)
def track_public_property_view(
    property_id: str,
    payload: PublicTrackingRequest,
):
    public_property_or_404(property_id)

    result = (
        supabase.table("property_views")
        .insert(
            {
                "property_id": property_id,
                "source": clean_public_source(
                    payload.source
                ),
            }
        )
        .execute()
    )

    return {
        "success": True,
        "tracked": bool(result.data),
    }


@router.post(
    "/{property_id}/track-whatsapp",
    status_code=201,
)
def track_public_whatsapp_click(
    property_id: str,
    payload: PublicTrackingRequest,
):
    public_property_or_404(property_id)

    result = (
        supabase.table("whatsapp_clicks")
        .insert(
            {
                "property_id": property_id,
                "source": clean_public_source(
                    payload.source
                ),
            }
        )
        .execute()
    )

    return {
        "success": True,
        "tracked": bool(result.data),
    }
