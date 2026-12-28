from uuid import UUID
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query

from app.config.supabase import supabase


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace",
    tags=["Public Marketplace Products"],
)

BUCKET = "supplier-product-images"


def parse_date(value):
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


@router.get("/products")
def list_public_marketplace_products(
    provider_id: UUID | None = Query(default=None),
    offer_id: UUID | None = Query(default=None),
    search: str = Query(default="", max_length=100),
    category_id: int | None = Query(default=None, ge=1),
    district_id: int | None = Query(default=None, ge=1),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=12, ge=1, le=50),
):
    try:
        query = (
            supabase.table("supplier_products")
            .select(
                """
                id,
                product_id,
                provider_id,
                stock_status,
                delivery_available,
                minimum_order_quantity,
                created_at,
                products!inner (
                    id,
                    name,
                    description,
                    is_active,
                    product_categories (
                        id,
                        name
                    ),
                    product_units (
                        id,
                        name
                    )
                ),
                provider_profiles!inner (
                    id,
                    business_name,
                    display_name,
                    district_id,
                    city_id,
                    area_id,
                    verification_status,
                    is_active
                ),
                supplier_product_prices (
                    id,
                    price,
                    currency,
                    valid_from,
                    valid_until,
                    created_at
                ),
                supplier_product_images (
                    id,
                    storage_path,
                    is_primary,
                    sort_order
                )
                """
            )
            .eq("approval_status", "approved")
            .eq("is_active", True)
            .eq("products.is_active", True)
            .eq(
                "provider_profiles.verification_status",
                "verified",
            )
            .eq("provider_profiles.is_active", True)
        )

        if provider_id is not None:
            query = query.eq("provider_id", str(provider_id))
        if offer_id is not None:
            query = query.eq("id", str(offer_id))
        if district_id is not None:
            query = query.eq(
                "provider_profiles.district_id",
                district_id,
            )

        if search.strip():
            query = query.ilike(
                "products.name",
                f"%{search.strip()}%",
            )

        if category_id is not None:
            query = query.eq(
                "products.product_categories.id",
                category_id,
            )

        # Fetch a bounded set for initial catalogue development.
        # Proper database-side pagination will be introduced
        # when the catalogue grows.
        result = (
            query.order("created_at", desc=True)
            .limit(500)
            .execute()
        )

        now = datetime.now(timezone.utc)
        offers = []

        for item in result.data or []:
            product = item.get("products") or {}
            supplier = item.get("provider_profiles") or {}

            category = product.get("product_categories") or {}
            unit = product.get("product_units") or {}

            if search.strip() and search.strip().lower() not in (
                product.get("name") or ""
            ).lower():
                continue

            if category_id is not None:
                if category.get("id") != category_id:
                    continue

            prices = item.get("supplier_product_prices") or []

            active_prices = []

            for price in prices:
                valid_from = parse_date(price.get("valid_from"))
                valid_until = parse_date(price.get("valid_until"))

                if valid_from and valid_from <= now and (
                    valid_until is None or valid_until > now
                ):
                    active_prices.append(price)

            active_prices.sort(
                key=lambda p: (
                    p.get("valid_from") or "",
                    p.get("created_at") or "",
                    p.get("id") or "",
                ),
                reverse=True,
            )

            current_price = (
                active_prices[0] if active_prices else None
            )

            images = item.get("supplier_product_images") or []

            images.sort(
                key=lambda image: (
                    not image.get("is_primary", False),
                    image.get("sort_order") or 0,
                )
            )

            primary_image = images[0] if images else None

            image_url = None

            if primary_image:
                image_url = (
                    supabase.storage
                    .from_(BUCKET)
                    .get_public_url(primary_image["storage_path"])
                )

            offers.append({
                "id": item["id"],
                "product_id": item["product_id"],
                "product_name": product.get("name"),
                "description": product.get("description"),
                "category": category,
                "unit": unit,
                "stock_status": item.get("stock_status"),
                "delivery_available": item.get(
                    "delivery_available"
                ),
                "minimum_order_quantity": item.get(
                    "minimum_order_quantity"
                ),
                "price": (
                    current_price.get("price")
                    if current_price else None
                ),
                "currency": (
                    current_price.get("currency")
                    if current_price else None
                ),
                "image_url": image_url,
                "supplier": {
                    "id": supplier.get("id"),
                    "name": (
                        supplier.get("business_name")
                        or supplier.get("display_name")
                    ),
                    "district_id": supplier.get("district_id"),
                    "city_id": supplier.get("city_id"),
                    "area_id": supplier.get("area_id"),
                },
            })

        start = (page - 1) * page_size
        end = start + page_size

        return {
            "success": True,
            "data": offers[start:end],
            "pagination": {
                "page": page,
                "page_size": page_size,
                "has_more": len(offers) > end,
            },
            "count": len(offers),
        }

    except Exception:
        logger.exception(
            "Unable to load public marketplace products"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to load marketplace products.",
        )
