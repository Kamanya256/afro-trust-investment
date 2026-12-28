from pydantic import BaseModel, Field
import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.supabase import supabase
from app.middleware.auth import (
    get_current_property_supplier,
    get_optional_current_user,
    get_user_profile,
)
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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



def _smart_price_value(
    number_text: str,
    suffix: str | None,
) -> float | None:
    """
    Convert friendly price expressions into UGX numbers.

    Examples:
        500 million -> 500000000
        300m        -> 300000000
        1.2b        -> 1200000000
        750k        -> 750000
    """
    try:
        value = float(
            number_text.replace(",", "")
        )
    except (TypeError, ValueError):
        return None

    unit = (suffix or "").strip().lower()

    multipliers = {
        "k": 1_000,
        "thousand": 1_000,
        "m": 1_000_000,
        "million": 1_000_000,
        "b": 1_000_000_000,
        "billion": 1_000_000_000,
    }

    return value * multipliers.get(unit, 1)


def _lookup_smart_match(
    table_name: str,
    search_text: str,
):
    """
    Find the best lookup row whose name/slug occurs
    inside the customer's natural-language search.
    """
    try:
        result = (
            supabase.table(table_name)
            .select("id,name,slug")
            .execute()
        )
    except Exception:
        # Some lookup tables such as locations may
        # not contain a slug column.
        try:
            result = (
                supabase.table(table_name)
                .select("id,name")
                .execute()
            )
        except Exception:
            return None

    text = search_text.lower()

    candidates = []

    for row in result.data or []:
        values = [
            str(row.get("name") or "").strip(),
            str(row.get("slug") or "")
            .replace("-", " ")
            .strip(),
        ]

        for value in values:
            if not value:
                continue

            pattern = (
                r"(?<![a-z0-9])"
                + re.escape(value.lower())
                + r"(?![a-z0-9])"
            )

            if re.search(pattern, text):
                candidates.append(
                    (len(value), row)
                )
                break

    if not candidates:
        return None

    # Prefer the longest match:
    # "commercial property" should beat "property".
    candidates.sort(
        key=lambda item: item[0],
        reverse=True,
    )

    return candidates[0][1]



def _remaining_search_keywords(
    search_text: str,
    smart_filters: dict,
) -> str:
    """
    Remove structured property-search language and return
    meaningful free-text keywords.

    Examples:
        "Modern apartment"
            -> "modern"

        "luxury 2 bedroom apartment in Bwebajja"
            -> "luxury"

        "2 bedroom apartment in Bwebajja"
            -> ""
    """
    text = " ".join(
        (search_text or "").strip().lower().split()
    )

    if not text:
        return ""

    # Remove bedroom expressions.
    text = re.sub(
        r"\b\d{1,2}\s*"
        r"(?:bed|beds|bedroom|bedrooms)\b",
        " ",
        text,
    )

    # Remove price expressions.
    price_number = (
        r"\d[\d,]*(?:\.\d+)?\s*"
        r"(?:billion|million|thousand|b|m|k)?"
    )

    text = re.sub(
        r"\b(?:under|below|maximum|max|up to|"
        r"above|over|minimum|min|from)\s+"
        + price_number +
        r"\b",
        " ",
        text,
    )

    # Remove furnishing words.
    text = re.sub(
        r"\b(?:furnished|unfurnished)\b",
        " ",
        text,
    )

    # Remove matched lookup names/slugs.
    lookup_specs = [
        ("property_categories", "category_id"),
        ("property_subtypes", "subtype_id"),
        ("property_purposes", "purpose_id"),
        ("districts", "district_id"),
        ("cities", "city_id"),
        ("areas", "area_id"),
    ]

    for table_name, filter_name in lookup_specs:
        lookup_id = smart_filters.get(
            filter_name
        )

        if lookup_id is None:
            continue

        try:
            try:
                result = (
                    supabase.table(table_name)
                    .select("id,name,slug")
                    .eq("id", lookup_id)
                    .limit(1)
                    .execute()
                )
            except Exception:
                result = (
                    supabase.table(table_name)
                    .select("id,name")
                    .eq("id", lookup_id)
                    .limit(1)
                    .execute()
                )

            rows = result.data or []

            if not rows:
                continue

            row = rows[0]

            values = {
                str(row.get("name") or "")
                .strip()
                .lower(),
                str(row.get("slug") or "")
                .replace("-", " ")
                .strip()
                .lower(),
            }

            for value in values:
                if not value:
                    continue

                text = re.sub(
                    r"(?<![a-z0-9])"
                    + re.escape(value)
                    + r"(?![a-z0-9])",
                    " ",
                    text,
                )

        except Exception:
            pass

    # Remove common connecting words that carry no
    # property-search meaning after structured parsing.
    text = re.sub(
        r"\b(?:in|at|near|around|for|with|"
        r"property|properties|a|an|the)\b",
        " ",
        text,
    )

    text = re.sub(
        r"\s+",
        " ",
        text,
    ).strip()

    return text


def _parse_smart_property_search(
    search_text: str,
) -> dict:
    """
    Convert common customer property-search phrases
    into structured database filters.

    This is deterministic and does not use an external
    AI service.
    """
    text = " ".join(
        (search_text or "").strip().lower().split()
    )

    parsed = {}

    if not text:
        return parsed

    # Bedrooms:
    # "2 bedroom", "2 bedrooms", "2 bed", "2 beds"
    bedroom_match = re.search(
        r"\b(\d{1,2})\s*"
        r"(?:bed|beds|bedroom|bedrooms)\b",
        text,
    )

    if bedroom_match:
        parsed["bedrooms"] = int(
            bedroom_match.group(1)
        )

    # Furnishing intent.
    if re.search(
        r"\bunfurnished\b",
        text,
    ):
        parsed["furnished"] = False

    elif re.search(
        r"\bfurnished\b",
        text,
    ):
        parsed["furnished"] = True

    # Friendly price expressions.
    #
    # Examples:
    # under 500 million
    # below 300m
    # maximum 1.2b
    # above 200 million
    # over 150m
    price_pattern = (
        r"(\d[\d,]*(?:\.\d+)?)\s*"
        r"(billion|million|thousand|b|m|k)?\b"
    )

    max_match = re.search(
        r"\b(?:under|below|maximum|max|up to)\s+"
        + price_pattern,
        text,
    )

    if max_match:
        value = _smart_price_value(
            max_match.group(1),
            max_match.group(2),
        )

        if value is not None:
            parsed["max_price"] = value

    min_match = re.search(
        r"\b(?:above|over|minimum|min|from)\s+"
        + price_pattern,
        text,
    )

    if min_match:
        value = _smart_price_value(
            min_match.group(1),
            min_match.group(2),
        )

        if value is not None:
            parsed["min_price"] = value

    # Property classification.
    category = _lookup_smart_match(
        "property_categories",
        text,
    )

    if category:
        parsed["category_id"] = category["id"]

    subtype = _lookup_smart_match(
        "property_subtypes",
        text,
    )

    if subtype:
        parsed["subtype_id"] = subtype["id"]

    # Sale / rent / lease.
    purpose = _lookup_smart_match(
        "property_purposes",
        text,
    )

    if purpose:
        parsed["purpose_id"] = purpose["id"]

    # Location hierarchy.
    district = _lookup_smart_match(
        "districts",
        text,
    )

    if district:
        parsed["district_id"] = district["id"]

    city = _lookup_smart_match(
        "cities",
        text,
    )

    if city:
        parsed["city_id"] = city["id"]

    area = _lookup_smart_match(
        "areas",
        text,
    )

    if area:
        parsed["area_id"] = area["id"]

    return parsed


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

        smart_filters = (
            _parse_smart_property_search(q)
            if q and q.strip()
            else {}
        )

        remaining_keywords = (
            _remaining_search_keywords(
                q,
                smart_filters,
            )
            if q and q.strip()
            else ""
        )

        # Explicit URL/form filters always take precedence
        # over values inferred from the natural-language
        # search phrase.
        effective_purpose_id = (
            purpose_id
            if purpose_id is not None
            else smart_filters.get("purpose_id")
        )

        effective_category_id = (
            category_id
            if category_id is not None
            else smart_filters.get("category_id")
        )

        effective_subtype_id = (
            subtype_id
            if subtype_id is not None
            else smart_filters.get("subtype_id")
        )

        effective_district_id = (
            district_id
            if district_id is not None
            else smart_filters.get("district_id")
        )

        effective_city_id = (
            city_id
            if city_id is not None
            else smart_filters.get("city_id")
        )

        effective_area_id = (
            area_id
            if area_id is not None
            else smart_filters.get("area_id")
        )

        effective_min_price = (
            min_price
            if min_price is not None
            else smart_filters.get("min_price")
        )

        effective_max_price = (
            max_price
            if max_price is not None
            else smart_filters.get("max_price")
        )

        effective_bedrooms = (
            bedrooms
            if bedrooms is not None
            else smart_filters.get("bedrooms")
        )

        effective_furnished = (
            furnished
            if furnished is not None
            else smart_filters.get("furnished")
        )

        query = (
            supabase.table("properties")
            .select(PUBLIC_PROPERTY_FIELDS)
            .eq("is_published", True)
            .eq("verification_status", "approved")
            .eq("status", "available")
        )

        if q and q.strip():
            search_term = q.strip()

            # If smart search successfully recognized one or
            # more structured parts of the phrase, those parts
            # are applied through database filters below.
            #
            # For a fully structured phrase such as
            # "2 bedroom apartment in Bwebajja", do not require
            # the entire sentence to appear literally in title
            # or description.
            # When structured values were recognized,
            # search only meaningful leftover words.
            #
            # "Modern apartment" -> "modern"
            # "2 bedroom apartment in Bwebajja" -> ""
            literal_search_term = (
                remaining_keywords
                if smart_filters
                else search_term
            )

            use_literal_keyword_search = bool(
                literal_search_term.strip()
            )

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

            keyword_term = (
                literal_search_term
                if smart_filters
                else search_term
            )

            or_filters = [
                f"title.ilike.%{keyword_term}%",
                f"description.ilike.%{keyword_term}%",
                f"neighborhood.ilike.%{keyword_term}%",
                f"landmark.ilike.%{keyword_term}%",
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

            if use_literal_keyword_search:
                query = query.or_(
                    ",".join(or_filters)
                )

        if effective_purpose_id is not None:
            query = query.eq(
                "purpose_id",
                effective_purpose_id,
            )

        if effective_category_id is not None:
            query = query.eq(
                "category_id",
                effective_category_id,
            )

        if effective_subtype_id is not None:
            query = query.eq(
                "subtype_id",
                effective_subtype_id,
            )

        if country_id is not None:
            query = query.eq(
                "country_id",
                country_id,
            )

        if effective_district_id is not None:
            query = query.eq(
                "district_id",
                effective_district_id,
            )

        if effective_city_id is not None:
            query = query.eq(
                "city_id",
                effective_city_id,
            )

        if effective_area_id is not None:
            query = query.eq(
                "area_id",
                effective_area_id,
            )

        if effective_min_price is not None:
            query = query.gte(
                "price",
                effective_min_price,
            )

        if effective_max_price is not None:
            query = query.lte(
                "price",
                effective_max_price,
            )

        if effective_bedrooms is not None:
            query = query.gte(
                "bedrooms",
                effective_bedrooms,
            )

        if effective_furnished is not None:
            query = query.eq(
                "furnished",
                effective_furnished,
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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
            detail="Unable to complete the request.",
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
    current_user=Depends(get_optional_current_user),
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

    customer_user_id = None

    if current_user is not None:
        profile = get_user_profile(
            str(current_user.id)
        )

        if profile.get("role") == "customer":
            customer_user_id = str(
                current_user.id
            )

    row = {
        "property_id": property_id,
        "customer_user_id": customer_user_id,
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
