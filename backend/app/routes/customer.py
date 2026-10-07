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

# ============================================================
# CUSTOMER ACCOUNT V2
# Profile, overview, property needs, service requests,
# and deterministic property recommendations.
# ============================================================

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from pydantic import BaseModel, Field


# ------------------------------------------------------------
# Request models
# ------------------------------------------------------------

class CustomerProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150,
    )
    phone: str | None = Field(
        default=None,
        max_length=50,
    )
    whatsapp_number: str | None = Field(
        default=None,
        max_length=50,
    )


class CustomerPropertyNeedCreateRequest(BaseModel):
    title: str = Field(
        min_length=2,
        max_length=160,
    )

    purpose_id: int | None = None
    category_id: int | None = None
    subtype_id: int | None = None

    country_id: int | None = None
    district_id: int | None = None
    city_id: int | None = None
    area_id: int | None = None

    preferred_location_text: str | None = Field(
        default=None,
        max_length=250,
    )

    min_budget: Decimal | None = None
    max_budget: Decimal | None = None
    currency: str = Field(
        default="UGX",
        min_length=3,
        max_length=10,
    )

    min_bedrooms: int | None = Field(
        default=None,
        ge=0,
    )

    furnished_preference: str = "any"

    min_land_size: Decimal | None = Field(
        default=None,
        ge=0,
    )

    land_unit: str | None = Field(
        default=None,
        max_length=30,
    )

    requirements: str | None = Field(
        default=None,
        max_length=3000,
    )

    urgency: str = "flexible"
    wants_contact: bool = True


class CustomerPropertyNeedUpdateRequest(BaseModel):
    title: str | None = Field(
        default=None,
        min_length=2,
        max_length=160,
    )

    purpose_id: int | None = None
    category_id: int | None = None
    subtype_id: int | None = None

    country_id: int | None = None
    district_id: int | None = None
    city_id: int | None = None
    area_id: int | None = None

    preferred_location_text: str | None = Field(
        default=None,
        max_length=250,
    )

    min_budget: Decimal | None = None
    max_budget: Decimal | None = None

    currency: str | None = Field(
        default=None,
        min_length=3,
        max_length=10,
    )

    min_bedrooms: int | None = Field(
        default=None,
        ge=0,
    )

    furnished_preference: str | None = None

    min_land_size: Decimal | None = Field(
        default=None,
        ge=0,
    )

    land_unit: str | None = Field(
        default=None,
        max_length=30,
    )

    requirements: str | None = Field(
        default=None,
        max_length=3000,
    )

    urgency: str | None = None
    wants_contact: bool | None = None
    is_active: bool | None = None


class CustomerRequestCreateRequest(BaseModel):
    request_type: str
    subject: str = Field(
        min_length=2,
        max_length=200,
    )
    message: str = Field(
        min_length=2,
        max_length=5000,
    )
    preferred_contact_method: str = "phone"


# ------------------------------------------------------------
# Allowed values
# ------------------------------------------------------------

CUSTOMER_FURNISHED_VALUES = {
    "any",
    "furnished",
    "unfurnished",
}

CUSTOMER_URGENCY_VALUES = {
    "urgent",
    "within_30_days",
    "within_3_months",
    "within_6_months",
    "flexible",
}

CUSTOMER_REQUEST_TYPES = {
    "property_search",
    "construction",
    "materials",
    "architecture",
    "surveying",
    "valuation",
    "title_processing",
    "property_management",
    "investment",
    "inspection",
    "callback",
    "suggestion",
    "other",
}

CUSTOMER_CONTACT_METHODS = {
    "phone",
    "whatsapp",
    "email",
}


# ------------------------------------------------------------
# Helpers
# ------------------------------------------------------------

def _utc_now():
    return datetime.now(timezone.utc).isoformat()


def _clean_optional_text(value):
    if value is None:
        return None

    value = str(value).strip()

    return value or None


def _decimal_or_none(value):
    if value is None:
        return None

    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return None


def _validate_property_need_values(data: dict):
    furnished = data.get("furnished_preference")

    if (
        furnished is not None
        and furnished not in CUSTOMER_FURNISHED_VALUES
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid furnished preference.",
        )

    urgency = data.get("urgency")

    if (
        urgency is not None
        and urgency not in CUSTOMER_URGENCY_VALUES
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid urgency value.",
        )

    min_budget = _decimal_or_none(
        data.get("min_budget")
    )
    max_budget = _decimal_or_none(
        data.get("max_budget")
    )

    if (
        min_budget is not None
        and min_budget < 0
    ):
        raise HTTPException(
            status_code=422,
            detail="Minimum budget cannot be negative.",
        )

    if (
        max_budget is not None
        and max_budget < 0
    ):
        raise HTTPException(
            status_code=422,
            detail="Maximum budget cannot be negative.",
        )

    if (
        min_budget is not None
        and max_budget is not None
        and min_budget > max_budget
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Minimum budget cannot be greater "
                "than maximum budget."
            ),
        )


def _lookup_map(table_name: str, ids):
    clean_ids = list({
        value
        for value in ids
        if value is not None
    })

    if not clean_ids:
        return {}

    rows = (
        supabase.table(table_name)
        .select("id,name,slug")
        .in_("id", clean_ids)
        .execute()
    ).data or []

    return {
        row["id"]: row
        for row in rows
    }


def _location_map(table_name: str, ids):
    clean_ids = list({
        value
        for value in ids
        if value is not None
    })

    if not clean_ids:
        return {}

    rows = (
        supabase.table(table_name)
        .select("id,name")
        .in_("id", clean_ids)
        .execute()
    ).data or []

    return {
        row["id"]: row
        for row in rows
    }


def _decorate_property_needs(rows):
    if not rows:
        return rows

    purposes = _lookup_map(
        "property_purposes",
        [row.get("purpose_id") for row in rows],
    )

    categories = _lookup_map(
        "property_categories",
        [row.get("category_id") for row in rows],
    )

    subtypes = _lookup_map(
        "property_subtypes",
        [row.get("subtype_id") for row in rows],
    )

    countries = _location_map(
        "countries",
        [row.get("country_id") for row in rows],
    )

    districts = _location_map(
        "districts",
        [row.get("district_id") for row in rows],
    )

    cities = _location_map(
        "cities",
        [row.get("city_id") for row in rows],
    )

    areas = _location_map(
        "areas",
        [row.get("area_id") for row in rows],
    )

    for row in rows:
        row["purpose"] = purposes.get(
            row.get("purpose_id")
        )
        row["category"] = categories.get(
            row.get("category_id")
        )
        row["subtype"] = subtypes.get(
            row.get("subtype_id")
        )
        row["country"] = countries.get(
            row.get("country_id")
        )
        row["district"] = districts.get(
            row.get("district_id")
        )
        row["city"] = cities.get(
            row.get("city_id")
        )
        row["area"] = areas.get(
            row.get("area_id")
        )

    return rows


def _customer_need_or_404(
    need_id: str,
    customer_user_id: str,
):
    rows = (
        supabase.table("customer_property_needs")
        .select("*")
        .eq("id", need_id)
        .eq("customer_user_id", customer_user_id)
        .limit(1)
        .execute()
    ).data or []

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Property requirement not found.",
        )

    return rows[0]


def _safe_count(table_name: str, column: str, value: str):
    rows = (
        supabase.table(table_name)
        .select("id")
        .eq(column, value)
        .execute()
    ).data or []

    return len(rows)


def _property_images_for_ids(property_ids):
    ids = list({
        value
        for value in property_ids
        if value
    })

    if not ids:
        return {}

    rows = (
        supabase.table("property_images")
        .select(
            "id,property_id,image_url,"
            "is_cover,sort_order"
        )
        .in_("property_id", ids)
        .order("sort_order")
        .execute()
    ).data or []

    grouped = {}

    for row in rows:
        property_id = row.get("property_id")

        grouped.setdefault(
            property_id,
            [],
        ).append(row)

    return grouped


def _recommendation_score(
    need: dict,
    property_row: dict,
):
    """
    Deterministic recommendation score.

    Only fields explicitly supplied by the customer contribute
    to the score. Strong classification mismatches are rejected.
    """

    score = 0
    possible = 0
    reasons = []

    # Purpose is a strong requirement.
    if need.get("purpose_id"):
        possible += 20

        if (
            property_row.get("purpose_id")
            != need.get("purpose_id")
        ):
            return None

        score += 20
        reasons.append("Matches your transaction type")

    # Category is a strong requirement.
    if need.get("category_id"):
        possible += 20

        if (
            property_row.get("category_id")
            != need.get("category_id")
        ):
            return None

        score += 20
        reasons.append("Matches your property type")

    # Subtype is also strong when supplied.
    if need.get("subtype_id"):
        possible += 10

        if (
            property_row.get("subtype_id")
            != need.get("subtype_id")
        ):
            return None

        score += 10
        reasons.append("Matches your preferred subtype")

    # Location matching.
    location_fields = [
        ("country_id", 4, "country"),
        ("district_id", 8, "district"),
        ("city_id", 10, "city"),
        ("area_id", 14, "preferred area"),
    ]

    for field, weight, label in location_fields:
        wanted = need.get(field)

        if wanted:
            possible += weight

            if property_row.get(field) == wanted:
                score += weight
                reasons.append(
                    f"Matches your {label}"
                )

    # Budget.
    min_budget = _decimal_or_none(
        need.get("min_budget")
    )
    max_budget = _decimal_or_none(
        need.get("max_budget")
    )
    price = _decimal_or_none(
        property_row.get("price")
    )

    if (
        min_budget is not None
        or max_budget is not None
    ):
        possible += 18

        if price is not None:
            within_min = (
                min_budget is None
                or price >= min_budget
            )
            within_max = (
                max_budget is None
                or price <= max_budget
            )

            if within_min and within_max:
                score += 18
                reasons.append("Within your budget")

    # Bedrooms.
    min_bedrooms = need.get("min_bedrooms")

    if min_bedrooms is not None:
        possible += 8

        bedrooms = property_row.get("bedrooms")

        if (
            bedrooms is not None
            and bedrooms >= min_bedrooms
        ):
            score += 8
            reasons.append(
                "Meets your bedroom requirement"
            )

    # Furnishing.
    furnished_preference = (
        need.get("furnished_preference")
        or "any"
    )

    if furnished_preference != "any":
        possible += 5

        wanted_furnished = (
            furnished_preference == "furnished"
        )

        if (
            property_row.get("furnished")
            is wanted_furnished
        ):
            score += 5
            reasons.append(
                "Matches your furnishing preference"
            )

    # Land requirement.
    min_land_size = _decimal_or_none(
        need.get("min_land_size")
    )

    if min_land_size is not None:
        possible += 5

        property_land = _decimal_or_none(
            property_row.get("land_size")
        )

        if (
            property_land is not None
            and property_land >= min_land_size
        ):
            score += 5
            reasons.append(
                "Meets your land-size requirement"
            )

    if possible <= 0:
        return {
            "score": 50,
            "reasons": [
                "Available property selected "
                "for your active search"
            ],
        }

    percentage = round(
        (score / possible) * 100
    )

    return {
        "score": percentage,
        "reasons": reasons,
    }


# ------------------------------------------------------------
# Profile
# ------------------------------------------------------------

@router.get("/profile")
def customer_profile(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    rows = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "avatar_url,role,is_active,"
            "created_at,updated_at"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    ).data or []

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Customer profile not found.",
        )

    email = getattr(user, "email", None)

    return {
        "success": True,
        "data": {
            **rows[0],
            "email": email,
        },
    }


@router.patch("/profile")
def update_customer_profile(
    payload: CustomerProfileUpdateRequest,
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    changes = payload.model_dump(
        exclude_unset=True
    )

    for field in (
        "full_name",
        "phone",
        "whatsapp_number",
    ):
        if field in changes:
            changes[field] = _clean_optional_text(
                changes[field]
            )

    if (
        "full_name" in changes
        and not changes["full_name"]
    ):
        raise HTTPException(
            status_code=422,
            detail="Full name cannot be empty.",
        )

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="No profile changes were supplied.",
        )

    changes["updated_at"] = _utc_now()

    result = (
        supabase.table("profiles")
        .update(changes)
        .eq("id", user_id)
        .eq("role", "customer")
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Customer profile was not updated.",
        )

    profile = rows[0]

    return {
        "success": True,
        "message": "Profile updated successfully.",
        "data": {
            "id": profile.get("id"),
            "full_name": profile.get("full_name"),
            "phone": profile.get("phone"),
            "whatsapp_number": profile.get(
                "whatsapp_number"
            ),
            "avatar_url": profile.get("avatar_url"),
            "role": profile.get("role"),
            "is_active": profile.get("is_active"),
            "email": getattr(user, "email", None),
        },
    }


# ------------------------------------------------------------
# Account overview
# ------------------------------------------------------------

@router.get("/overview")
def customer_overview(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    profile_rows = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "avatar_url,created_at"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    ).data or []

    profile = (
        profile_rows[0]
        if profile_rows
        else {}
    )

    saved_count = _safe_count(
        "favorites",
        "user_id",
        user_id,
    )

    enquiry_count = _safe_count(
        "enquiries",
        "customer_user_id",
        user_id,
    )

    viewing_count = _safe_count(
        "viewing_requests",
        "customer_user_id",
        user_id,
    )

    active_needs = (
        supabase.table("customer_property_needs")
        .select("id")
        .eq("customer_user_id", user_id)
        .eq("is_active", True)
        .execute()
    ).data or []

    open_requests = (
        supabase.table("customer_requests")
        .select("id,status")
        .eq("customer_user_id", user_id)
        .execute()
    ).data or []

    open_request_count = sum(
        1
        for item in open_requests
        if item.get("status")
        not in {
            "completed",
            "closed",
            "cancelled",
        }
    )

    return {
        "success": True,
        "data": {
            "profile": {
                **profile,
                "email": getattr(
                    user,
                    "email",
                    None,
                ),
            },
            "counts": {
                "saved_properties": saved_count,
                "enquiries": enquiry_count,
                "viewings": viewing_count,
                "active_property_needs": len(
                    active_needs
                ),
                "open_requests": open_request_count,
            },
        },
    }


# ------------------------------------------------------------
# Property needs
# ------------------------------------------------------------

@router.get("/property-needs")
def customer_property_needs(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    rows = (
        supabase.table("customer_property_needs")
        .select("*")
        .eq("customer_user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    _decorate_property_needs(rows)

    return {
        "success": True,
        "data": rows,
        "count": len(rows),
    }


@router.post(
    "/property-needs",
    status_code=status.HTTP_201_CREATED,
)
def create_customer_property_need(
    payload: CustomerPropertyNeedCreateRequest,
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    data = payload.model_dump()

    _validate_property_need_values(data)

    data["customer_user_id"] = user_id
    data["title"] = data["title"].strip()
    data["currency"] = data["currency"].strip().upper()

    for field in (
        "preferred_location_text",
        "land_unit",
        "requirements",
    ):
        data[field] = _clean_optional_text(
            data.get(field)
        )

    result = (
        supabase.table("customer_property_needs")
        .insert(data)
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=500,
            detail=(
                "Property requirement could not "
                "be created."
            ),
        )

    _decorate_property_needs(rows)

    return {
        "success": True,
        "message": (
            "Your property requirement has been saved."
        ),
        "data": rows[0],
    }


@router.patch("/property-needs/{need_id}")
def update_customer_property_need(
    need_id: str,
    payload: CustomerPropertyNeedUpdateRequest,
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    existing = _customer_need_or_404(
        need_id,
        user_id,
    )

    changes = payload.model_dump(
        exclude_unset=True
    )

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="No changes were supplied.",
        )

    candidate = {
        **existing,
        **changes,
    }

    _validate_property_need_values(candidate)

    if "title" in changes:
        changes["title"] = (
            changes["title"].strip()
            if changes["title"]
            else changes["title"]
        )

    if (
        "currency" in changes
        and changes["currency"]
    ):
        changes["currency"] = (
            changes["currency"]
            .strip()
            .upper()
        )

    for field in (
        "preferred_location_text",
        "land_unit",
        "requirements",
    ):
        if field in changes:
            changes[field] = _clean_optional_text(
                changes[field]
            )

    changes["updated_at"] = _utc_now()

    result = (
        supabase.table("customer_property_needs")
        .update(changes)
        .eq("id", need_id)
        .eq("customer_user_id", user_id)
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Property requirement not found.",
        )

    _decorate_property_needs(rows)

    return {
        "success": True,
        "message": (
            "Property requirement updated."
        ),
        "data": rows[0],
    }


@router.delete("/property-needs/{need_id}")
def archive_customer_property_need(
    need_id: str,
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    _customer_need_or_404(
        need_id,
        user_id,
    )

    result = (
        supabase.table("customer_property_needs")
        .update({
            "is_active": False,
            "updated_at": _utc_now(),
        })
        .eq("id", need_id)
        .eq("customer_user_id", user_id)
        .execute()
    )

    if not (result.data or []):
        raise HTTPException(
            status_code=404,
            detail="Property requirement not found.",
        )

    return {
        "success": True,
        "message": (
            "Property requirement archived."
        ),
    }


# ------------------------------------------------------------
# Customer requests / suggestions
# ------------------------------------------------------------

@router.get("/requests")
def customer_requests(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    rows = (
        supabase.table("customer_requests")
        .select(
            "id,request_type,subject,message,"
            "preferred_contact_method,status,"
            "created_at,updated_at,"
            "contacted_at,closed_at"
        )
        .eq("customer_user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    return {
        "success": True,
        "data": rows,
        "count": len(rows),
    }


@router.post(
    "/requests",
    status_code=status.HTTP_201_CREATED,
)
def create_customer_request(
    payload: CustomerRequestCreateRequest,
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    request_type = (
        payload.request_type
        .strip()
        .lower()
    )

    contact_method = (
        payload.preferred_contact_method
        .strip()
        .lower()
    )

    if request_type not in CUSTOMER_REQUEST_TYPES:
        raise HTTPException(
            status_code=422,
            detail="Invalid request type.",
        )

    if contact_method not in CUSTOMER_CONTACT_METHODS:
        raise HTTPException(
            status_code=422,
            detail="Invalid preferred contact method.",
        )

    result = (
        supabase.table("customer_requests")
        .insert({
            "customer_user_id": user_id,
            "request_type": request_type,
            "subject": payload.subject.strip(),
            "message": payload.message.strip(),
            "preferred_contact_method":
                contact_method,
            "status": "new",
        })
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=500,
            detail=(
                "Your request could not be submitted."
            ),
        )

    row = rows[0]

    # Explicit customer-safe response.
    safe_row = {
        "id": row.get("id"),
        "request_type": row.get(
            "request_type"
        ),
        "subject": row.get("subject"),
        "message": row.get("message"),
        "preferred_contact_method": row.get(
            "preferred_contact_method"
        ),
        "status": row.get("status"),
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at"),
        "contacted_at": row.get("contacted_at"),
        "closed_at": row.get("closed_at"),
    }

    return {
        "success": True,
        "message": (
            "Your request has been sent to Afro Trust."
        ),
        "data": safe_row,
    }


# ------------------------------------------------------------
# Recommendations
# ------------------------------------------------------------

@router.get("/recommendations")
def customer_recommendations(
    user=Depends(get_current_user),
):
    user_id = _require_customer(user)

    needs = (
        supabase.table("customer_property_needs")
        .select("*")
        .eq("customer_user_id", user_id)
        .eq("is_active", True)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    if not needs:
        return {
            "success": True,
            "data": [],
            "count": 0,
            "message": (
                "Add a property requirement to receive "
                "personalized recommendations."
            ),
        }

    properties = (
        supabase.table("properties")
        .select(CUSTOMER_PROPERTY_FIELDS)
        .eq("verification_status", "approved")
        .eq("is_published", True)
        .eq("status", "available")
        .order("created_at", desc=True)
        .limit(250)
        .execute()
    ).data or []

    images_by_property = _property_images_for_ids([
        row.get("id")
        for row in properties
    ])

    matches = []

    for need in needs:
        for property_row in properties:
            result = _recommendation_score(
                need,
                property_row,
            )

            if result is None:
                continue

            # Avoid very weak recommendations.
            if result["score"] < 45:
                continue

            property_copy = dict(property_row)

            images = images_by_property.get(
                property_copy.get("id"),
                [],
            )

            property_copy["images"] = images

            cover = next(
                (
                    image
                    for image in images
                    if image.get("is_cover")
                ),
                images[0] if images else None,
            )

            property_copy["cover_image"] = cover

            matches.append({
                "need_id": need.get("id"),
                "need_title": need.get("title"),
                "match_score": result["score"],
                "match_reasons": result["reasons"],
                "property": property_copy,
            })

    # A property can match several needs. Keep its best score.
    best_by_property = {}

    for match in matches:
        property_id = (
            match.get("property") or {}
        ).get("id")

        if not property_id:
            continue

        current = best_by_property.get(
            property_id
        )

        if (
            current is None
            or match["match_score"]
            > current["match_score"]
        ):
            best_by_property[property_id] = match

    recommendations = sorted(
        best_by_property.values(),
        key=lambda item: (
            item["match_score"],
            (
                item.get("property") or {}
            ).get("created_at") or "",
        ),
        reverse=True,
    )[:50]

    return {
        "success": True,
        "data": recommendations,
        "count": len(recommendations),
    }
