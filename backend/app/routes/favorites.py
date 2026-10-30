from fastapi import APIRouter, Depends, HTTPException, status
from time import perf_counter

from app.config.supabase import supabase
from app.middleware.auth import get_current_user


router = APIRouter(
    prefix="/api/favorites",
    tags=["Customer Favorites"],
)


# Keep the customer-facing property payload aligned with
# the public marketplace privacy boundary.
FAVORITE_PROPERTY_FIELDS = (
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


def _user_id(user) -> str:
    """
    Extract the authenticated Supabase user's UUID.
    """
    value = getattr(user, "id", None)

    if value is None and isinstance(user, dict):
        value = user.get("id")

    if not value:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user ID is unavailable.",
        )

    return str(value)


def _public_property_or_404(
    property_id: str,
):
    """
    Favorites may only be created for properties that are
    currently available on the public marketplace.
    """
    result = (
        supabase.table("properties")
        .select(FAVORITE_PROPERTY_FIELDS)
        .eq("id", property_id)
        .eq("is_published", True)
        .eq("verification_status", "approved")
        .eq("status", "available")
        .limit(1)
        .execute()
    )

    rows = result.data or []

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property is not available.",
        )

    return rows[0]


def _attach_images(properties: list[dict]):
    """
    Attach public property images without exposing supplier
    information.
    """
    if not properties:
        return properties

    property_ids = [
        row["id"]
        for row in properties
        if row.get("id")
    ]

    if not property_ids:
        return properties

    images_result = (
        supabase.table("property_images")
        .select(
            "id,property_id,image_url,is_cover,sort_order"
        )
        .in_("property_id", property_ids)
        .order("sort_order")
        .execute()
    )

    image_map = {
        property_id: []
        for property_id in property_ids
    }

    for image in images_result.data or []:
        property_id = image.get("property_id")

        if property_id in image_map:
            image_map[property_id].append(image)

    for prop in properties:
        images = image_map.get(
            prop.get("id"),
            [],
        )

        prop["images"] = images

        cover = next(
            (
                image
                for image in images
                if image.get("is_cover")
            ),
            None,
        )

        if cover is None and images:
            cover = images[0]

        prop["cover_image"] = (
            cover.get("image_url")
            if cover
            else None
        )

    return properties


@router.get("")
def list_my_favorites(
    user=Depends(get_current_user),
):
    """
    Return the authenticated user's saved properties.
    """
    user_id = _user_id(user)
    perf_start = perf_counter()

    favorite_result = (
        supabase.table("favorites")
        .select("property_id,created_at")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )

    perf_favorites = perf_counter()
    favorites = favorite_result.data or []

    if not favorites:
        return {
            "success": True,
            "data": [],
            "count": 0,
        }

    property_ids = [
        row["property_id"]
        for row in favorites
        if row.get("property_id")
    ]

    if not property_ids:
        return {
            "success": True,
            "data": [],
            "count": 0,
        }

    property_result = (
        supabase.table("properties")
        .select(FAVORITE_PROPERTY_FIELDS)
        .in_("id", property_ids)
        .eq("is_published", True)
        .eq("verification_status", "approved")
        .eq("status", "available")
        .execute()
    )

    perf_properties = perf_counter()
    properties = property_result.data or []

    _attach_images(properties)
    perf_images = perf_counter()
    print(
        "[PERF FAVORITES] "
        f"favorites_query={perf_favorites-perf_start:.3f}s "
        f"properties_query={perf_properties-perf_favorites:.3f}s "
        f"images_query={perf_images-perf_properties:.3f}s "
        f"total_queries={perf_images-perf_start:.3f}s",
        flush=True,
    )

    property_map = {
        row["id"]: row
        for row in properties
    }

    data = []

    for favorite in favorites:
        prop = property_map.get(
            favorite.get("property_id")
        )

        if not prop:
            continue

        data.append({
            "property_id": favorite["property_id"],
            "saved_at": favorite.get("created_at"),
            "property": prop,
        })

    return {
        "success": True,
        "data": data,
        "count": len(data),
    }


@router.get("/{property_id}/status")
def favorite_status(
    property_id: str,
    user=Depends(get_current_user),
):
    """
    Check whether the authenticated user has saved a property.
    """
    user_id = _user_id(user)

    result = (
        supabase.table("favorites")
        .select("property_id")
        .eq("user_id", user_id)
        .eq("property_id", property_id)
        .limit(1)
        .execute()
    )

    return {
        "success": True,
        "is_favorite": bool(result.data),
    }


@router.post(
    "/{property_id}",
    status_code=status.HTTP_201_CREATED,
)
def save_favorite(
    property_id: str,
    user=Depends(get_current_user),
):
    """
    Save a public property for the authenticated user.
    """
    user_id = _user_id(user)

    _public_property_or_404(property_id)

    existing = (
        supabase.table("favorites")
        .select("property_id,created_at")
        .eq("user_id", user_id)
        .eq("property_id", property_id)
        .limit(1)
        .execute()
    )

    # Idempotent behavior:
    # repeated clicks/requests do not create duplicates.
    if existing.data:
        return {
            "success": True,
            "already_saved": True,
            "data": existing.data[0],
        }

    result = (
        supabase.table("favorites")
        .insert({
            "user_id": user_id,
            "property_id": property_id,
        })
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save property.",
        )

    return {
        "success": True,
        "already_saved": False,
        "data": result.data[0],
    }


@router.delete("/{property_id}")
def remove_favorite(
    property_id: str,
    user=Depends(get_current_user),
):
    """
    Remove only the authenticated user's own favorite.
    """
    user_id = _user_id(user)

    existing = (
        supabase.table("favorites")
        .select("property_id")
        .eq("user_id", user_id)
        .eq("property_id", property_id)
        .limit(1)
        .execute()
    )

    if not existing.data:
        return {
            "success": True,
            "removed": False,
        }

    (
        supabase.table("favorites")
        .delete()
        .eq("user_id", user_id)
        .eq("property_id", property_id)
        .execute()
    )

    return {
        "success": True,
        "removed": True,
    }
