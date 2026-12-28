from app.activity_access import approved_activities
from app.models.supplier_created_product import SupplierCreatedProductCreate
import logging
import time
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException

from app.config.supabase import supabase
from app.middleware.auth import (
    get_current_user,
    get_user_profile,
)


from app.models.category_suggestions import CategorySuggestionCreate
from app.models.supplier_products import SupplierProductCreate


logger = logging.getLogger(__name__)

# Shared catalogue options cache.
# This cache is local to the running FastAPI process.
CATALOGUE_CACHE_TTL = 300
_catalogue_cache = {
    "data": None,
    "expires_at": 0.0,
}
_catalogue_cache_lock = Lock()


router = APIRouter(
    prefix="/api/supplier",
    tags=["Supplier Products"],
)


def get_verified_supplier(user):
    """
    Resolve the supplier from the authenticated user.

    Never trust a supplier ID supplied by the browser.
    """

    user_id = str(user.id)

    profile = get_user_profile(user_id)

    if profile.get("role") not in {
        "customer", "broker", "supplier", "property_owner"
    }:
        raise HTTPException(
            403, "A personal commercial account is required."
        )

    try:
        result = (
            supabase.table("provider_profiles")
            .select(
                "id,user_id,display_name,"
                "verification_status,is_active"
            )
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Supplier lookup failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to verify supplier account.",
        )

    if not result.data:
        raise HTTPException(
            status_code=403,
            detail="Supplier registration is required.",
        )

    supplier = result.data[0]

    if not supplier["is_active"]:
        raise HTTPException(
            status_code=403,
            detail="Supplier account is inactive.",
        )

    if supplier["verification_status"] != "verified":
        raise HTTPException(
            status_code=403,
            detail="Supplier verification is required.",
        )

    from app.activity_access import approved_activities

    activities = approved_activities(supplier["id"])

    if not any(
        activity.get("activity_group") == "materials"
        for activity in activities
    ):
        raise HTTPException(
            403, "Approved material supply activity is required."
        )

    return supplier


def get_material_supplier(user):
    supplier = get_verified_supplier(user)
    if not any(a['activity_group'] == 'materials' for a in approved_activities(supplier['id'])):
        raise HTTPException(403, 'An approved materials supply activity is required.')
    return supplier


@router.get("/catalogue/products")
def list_supplier_catalogue_products(
    user=Depends(get_current_user),
):
    # Only active, verified suppliers can use this catalogue.
    get_material_supplier(user)

    try:
        result = (
            supabase.table("products")
            .select(
                """
                id,
                name,
                description,
                slug,
                product_categories (
                    id,
                    name
                ),
                product_units (
                    id,
                    name
                )
                """
            )
            .eq("is_active", True)
            .order("name")
            .execute()
        )

    except Exception:
        logger.exception("Unable to load product catalogue")
        raise HTTPException(
            status_code=500,
            detail="Unable to load product catalogue.",
        )

    products = []

    for item in result.data or []:
        category = item.get("product_categories") or {}
        unit = item.get("product_units") or {}

        products.append({
            "id": item["id"],
            "name": item["name"],
            "description": item.get("description"),
            "slug": item.get("slug"),
            "category_id": category.get("id"),
            "category_name": category.get("name"),
            "unit_id": unit.get("id"),
            "unit_name": unit.get("name"),
        })

    return {
        "success": True,
        "data": products,
        "count": len(products),
    }


@router.get("/products")
def list_my_supplier_products(
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    try:
        result = (
            supabase.table("supplier_products")
            .select(
                """
                id,
                provider_id,
                product_id,
                sku,
                stock_quantity,
                stock_status,
                reorder_level,
                approval_status,
                is_active,
                delivery_available,
                minimum_order_quantity,
                created_at,
                updated_at,
                products (
                    id,
                    name,
                    description,
                    product_categories (
                        id,
                        name
                    ),
                    product_units (
                        id,
                        name
                    )
                ),
                supplier_product_prices (
                    id,
                    price,
                    currency,
                    minimum_quantity,
                    valid_from,
                    valid_until,
                    created_at
                )
                """
            )
            .eq("provider_id", supplier["id"])
            .order("created_at", desc=True)
            .execute()
        )

    except Exception:
        logger.exception(
            "Unable to load supplier products"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to load supplier products.",
        )

    from datetime import datetime, timezone

    products = []
    now = datetime.now(timezone.utc)

    for item in result.data or []:
        product = item.get("products") or {}

        category = (
            product.get("product_categories") or {}
        )

        unit = (
            product.get("product_units") or {}
        )

        prices = item.get(
            "supplier_product_prices"
        ) or []

        active_prices = []

        for price in prices:
            valid_from = datetime.fromisoformat(
                price["valid_from"].replace("Z", "+00:00")
            )

            valid_until = price.get("valid_until")

            if valid_until:
                valid_until = datetime.fromisoformat(
                    valid_until.replace("Z", "+00:00")
                )

            if valid_from <= now and (
                valid_until is None
                or valid_until > now
            ):
                active_prices.append(price)

        active_prices.sort(
            key=lambda p: (
                p["valid_from"],
                p.get("created_at") or "",
                p["id"],
            ),
            reverse=True,
        )

        current_price = (
            active_prices[0]
            if active_prices
            else None
        )

        products.append({
            "id": item["id"],
            "product_id": item["product_id"],
            "product_name": product.get("name"),
            "description": product.get("description"),
            "category_name": category.get("name"),
            "unit_name": unit.get("name"),
            "sku": item.get("sku"),
            "stock_quantity": item.get(
                "stock_quantity"
            ),
            "stock_status": item.get(
                "stock_status"
            ),
            "reorder_level": item.get(
                "reorder_level"
            ),
            "approval_status": item.get(
                "approval_status"
            ),
            "is_active": item.get("is_active"),
            "delivery_available": item.get(
                "delivery_available"
            ),
            "minimum_order_quantity": item.get(
                "minimum_order_quantity"
            ),
            "price": (
                current_price.get("price")
                if current_price
                else None
            ),
            "currency": (
                current_price.get("currency")
                if current_price
                else None
            ),
            "created_at": item.get("created_at"),
            "updated_at": item.get("updated_at"),
        })

    return {
        "success": True,
        "data": products,
        "count": len(products),
    }


@router.post("/products", status_code=201)
def create_my_supplier_product(
    payload: SupplierProductCreate,
    user=Depends(get_current_user),
):
    """
    Register a product and its initial price atomically.

    Supplier identity comes from the authenticated account.
    """

    supplier = get_material_supplier(user)

    try:
        result = supabase.rpc(
            "register_supplier_product",
            {
                "p_provider_id": supplier["id"],
                "p_product_id": str(payload.product_id),
                "p_price": str(payload.price),
                "p_stock_quantity": (
                    str(payload.stock_quantity)
                    if payload.stock_quantity is not None
                    else None
                ),
                "p_stock_status": payload.stock_status,
                "p_delivery_available": (
                    payload.delivery_available
                ),
                "p_minimum_order_quantity": str(
                    payload.minimum_order_quantity
                ),
                "p_sku": (
                    payload.sku.strip() or None
                    if payload.sku is not None
                    else None
                ),
            },
        ).execute()

    except Exception:
        logger.exception(
            "Unable to register supplier product"
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Product registration failed. "
                "Please check the product details."
            ),
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Product registration returned no ID.",
        )

    return {
        "success": True,
        "message": (
            "Product submitted successfully. "
            "Administrator approval is pending."
        ),
        "data": {
            "id": result.data,
            "approval_status": "pending",
        },
    }


@router.post("/catalogue/category-suggestions", status_code=201)
def create_category_suggestion(
    payload: CategorySuggestionCreate,
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    name = payload.suggested_name.strip()
    normalized_name = " ".join(name.casefold().split())

    try:
        # Check existing public categories.
        categories_result = (
            supabase.table("product_categories")
            .select("id,name")
            .execute()
        )

        for category in categories_result.data or []:
            existing_name = " ".join(
                category["name"].casefold().split()
            )

            if existing_name == normalized_name:
                raise HTTPException(
                    status_code=409,
                    detail={
                        "message": "This category already exists.",
                        "category_id": category["id"],
                        "category_name": category["name"],
                    },
                )

        # Validate the proposed parent category.
        if payload.suggested_parent_category_id is not None:
            parent_result = (
                supabase.table("product_categories")
                .select("id")
                .eq(
                    "id",
                    payload.suggested_parent_category_id,
                )
                .eq("is_active", True)
                .limit(1)
                .execute()
            )

            if not parent_result.data:
                raise HTTPException(
                    status_code=422,
                    detail="Selected parent category is invalid.",
                )

        # Prevent repeated suggestions from this supplier.
        suggestions_result = (
            supabase.table("product_category_suggestions")
            .select("id,suggested_name,review_status")
            .eq("provider_id", supplier["id"])
            .in_("review_status", ["pending", "approved"])
            .execute()
        )

        for suggestion in suggestions_result.data or []:
            existing_name = " ".join(
                suggestion["suggested_name"].casefold().split()
            )

            if existing_name == normalized_name:
                raise HTTPException(
                    status_code=409,
                    detail={
                        "message": "You already submitted this category.",
                        "suggestion_id": suggestion["id"],
                        "review_status": suggestion["review_status"],
                    },
                )

        # Save the supplier's category suggestion.
        result = (
            supabase.table("product_category_suggestions")
            .insert({
                "provider_id": supplier["id"],
                "suggested_name": name,
                "suggested_description": (
                    payload.suggested_description
                ),
                "suggested_parent_category_id": (
                    payload.suggested_parent_category_id
                ),
                "review_status": "pending",
            })
            .execute()
        )

    except HTTPException:
        raise

    except Exception:
        logger.exception("Unable to save category suggestion")
        raise HTTPException(
            status_code=500,
            detail="Unable to save category suggestion.",
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Category suggestion was not saved.",
        )

    return {
        "success": True,
        "message": "Category suggestion submitted successfully.",
        "data": result.data[0],
    }


@router.post("/catalogue/products/create", status_code=201)
def create_supplier_catalogue_product(
    payload: SupplierCreatedProductCreate,
    user=Depends(get_current_user),
):
    supplier = get_material_supplier(user)

    try:
        result = supabase.rpc(
            "register_supplier_created_product",
            {
                "p_provider_id": supplier["id"],
                "p_name": payload.name,
                "p_category_id": payload.category_id,
                "p_unit_id": payload.unit_id,
                "p_brand_id": payload.brand_id,
                "p_description": payload.description,
                "p_specifications": payload.specifications,
                "p_price": str(payload.price),
                "p_stock_quantity": (
                    str(payload.stock_quantity)
                    if payload.stock_quantity is not None
                    else None
                ),
                "p_stock_status": payload.stock_status,
                "p_delivery_available": payload.delivery_available,
                "p_minimum_order_quantity": str(
                    payload.minimum_order_quantity
                ),
                "p_sku": payload.sku,
            },
        ).execute()

    except Exception as exc:
        logger.exception("Supplier-created product registration failed")

        error_message = str(exc).lower()

        if (
            "product already exists" in error_message
            or "idx_products_normalized_identity" in error_message
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "A matching product already exists in the catalogue. "
                    "Please select the existing product."
                ),
            )

        raise HTTPException(
            status_code=500,
            detail="Unable to register the new product.",
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="Product registration returned no result.",
        )

    return {
        "success": True,
        "message": "New product registered successfully.",
        "data": result.data,
    }


@router.get("/catalogue/options")
def get_supplier_catalogue_options(
    user=Depends(get_current_user),
):
    # Always verify the supplier before serving cached data.
    get_material_supplier(user)

    with _catalogue_cache_lock:
        now = time.monotonic()

        if (
            _catalogue_cache["data"] is not None
            and now < _catalogue_cache["expires_at"]
        ):
            return {
                "success": True,
                "data": _catalogue_cache["data"],
            }

        try:
            categories = (
                supabase.table("product_categories")
                .select("id,name")
                .eq("is_active", True)
                .order("name")
                .execute()
            )

            units = (
                supabase.table("product_units")
                .select("id,name")
                .order("name")
                .execute()
            )

            brands = (
                supabase.table("product_brands")
                .select("id,name")
                .eq("is_active", True)
                .order("name")
                .execute()
            )

        except Exception:
            logger.exception("Unable to load supplier catalogue options")
            raise HTTPException(
                status_code=500,
                detail="Unable to load catalogue options.",
            )

        data = {
            "categories": categories.data or [],
            "units": units.data or [],
            "brands": brands.data or [],
        }

        _catalogue_cache["data"] = data
        _catalogue_cache["expires_at"] = (
            time.monotonic() + CATALOGUE_CACHE_TTL
        )

        return {
            "success": True,
            "data": data,
        }
