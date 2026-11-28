"""Afro Trust marketplace reviews and analytics."""

from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
from uuid import UUID
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.routes.supplier_products import get_verified_supplier

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace/insights",
    tags=["Marketplace Reviews and Analytics"],
)


class ReviewCreate(BaseModel):
    order_id: UUID
    rating: int = Field(ge=1, le=5)
    review_text: str = Field(default="", max_length=2000)


class SupplierResponse(BaseModel):
    response: str = Field(min_length=2, max_length=2000)


class ReviewReport(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)


class ModerationDecision(BaseModel):
    status: str
    notes: str = Field(default="", max_length=2000)


def profile_for(user):
    return get_user_profile(str(user.id))


def require_admin(user):
    profile = profile_for(user)
    if profile.get("role") not in ("admin", "super_admin"):
        raise HTTPException(403, "Administrator access required.")
    return profile


def supplier_for(user):
    return get_verified_supplier(user)


def rows(table, filters=None, order="created_at", limit=1000):
    query = supabase.table(table).select("*")

    for key, value in (filters or {}).items():
        query = query.eq(key, value)

    return (
        query.order(order, desc=True)
        .limit(limit)
        .execute()
        .data or []
    )


def one(table, field, value):
    result = (
        supabase.table(table)
        .select("*")
        .eq(field, str(value))
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def visible_review(review, user_id, provider_id=None, is_admin=False):
    return (
        is_admin
        or review["customer_user_id"] == user_id
        or (
            provider_id is not None
            and review["provider_id"] == provider_id
        )
    )


@router.get("/customer/reviews")
def customer_reviews(user=Depends(get_current_user)):
    profile = profile_for(user)

    if profile.get("role") != "customer":
        raise HTTPException(403, "Customer account required.")

    return {
        "success": True,
        "data": rows(
            "marketplace_order_reviews",
            {"customer_user_id": str(user.id)},
        ),
    }


@router.get("/customer/reviewable-orders")
def reviewable_orders(user=Depends(get_current_user)):
    profile = profile_for(user)

    if profile.get("role") != "customer":
        raise HTTPException(403, "Customer account required.")

    orders = rows(
        "marketplace_orders",
        {
            "customer_user_id": str(user.id),
            "status": "completed",
        },
    )

    reviews = rows(
        "marketplace_order_reviews",
        {"customer_user_id": str(user.id)},
    )

    reviewed_ids = {r["order_id"] for r in reviews}

    return {
        "success": True,
        "data": [
            order for order in orders
            if order["id"] not in reviewed_ids
        ],
    }


@router.post("/customer/reviews")
def create_review(
    payload: ReviewCreate,
    user=Depends(get_current_user),
):
    profile = profile_for(user)

    if profile.get("role") != "customer":
        raise HTTPException(403, "Customer account required.")

    order = one(
        "marketplace_orders",
        "id",
        payload.order_id,
    )

    if not order:
        raise HTTPException(404, "Order not found.")

    if order["customer_user_id"] != str(user.id):
        raise HTTPException(403, "This is not your order.")

    if order["status"] != "completed":
        raise HTTPException(
            409,
            "Only completed orders can be reviewed.",
        )

    existing = one(
        "marketplace_order_reviews",
        "order_id",
        payload.order_id,
    )

    if existing:
        raise HTTPException(
            409,
            "This order has already been reviewed.",
        )

    try:
        result = (
            supabase.table("marketplace_order_reviews")
            .insert({
                "order_id": str(payload.order_id),
                "provider_id": order["provider_id"],
                "customer_user_id": str(user.id),
                "rating": payload.rating,
                "review_text": payload.review_text.strip(),
            })
            .execute()
        )

        return {
            "success": True,
            "data": result.data,
        }

    except Exception as exc:
        logger.exception("Review creation failed")
        raise HTTPException(
            409,
            "Unable to submit review. It may already exist.",
        ) from exc


@router.get("/supplier/reviews")
def supplier_reviews(user=Depends(get_current_user)):
    supplier = supplier_for(user)

    return {
        "success": True,
        "data": rows(
            "marketplace_order_reviews",
            {"provider_id": str(supplier["id"])},
        ),
    }


@router.post("/supplier/reviews/{review_id}/respond")
def respond_to_review(
    review_id: UUID,
    payload: SupplierResponse,
    user=Depends(get_current_user),
):
    supplier = supplier_for(user)

    review = one(
        "marketplace_order_reviews",
        "id",
        review_id,
    )

    if not review or review["provider_id"] != str(supplier["id"]):
        raise HTTPException(404, "Review not found.")

    if review["status"] == "hidden":
        raise HTTPException(
            409,
            "Cannot respond to a hidden review.",
        )

    if review.get("supplier_response"):
        raise HTTPException(
            409,
            "A supplier response already exists.",
        )

    result = (
        supabase.table("marketplace_order_reviews")
        .update({
            "supplier_response": payload.response.strip(),
            "supplier_responded_at": datetime.now().astimezone().isoformat(),
            "updated_at": datetime.now().astimezone().isoformat(),
        })
        .eq("id", str(review_id))
        .eq("provider_id", str(supplier["id"]))
        .is_("supplier_response", "null")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            409,
            "Review was already answered.",
        )

    return {"success": True, "data": result.data}


@router.post("/supplier/reviews/{review_id}/report")
def report_review(
    review_id: UUID,
    payload: ReviewReport,
    user=Depends(get_current_user),
):
    supplier = supplier_for(user)

    review = one(
        "marketplace_order_reviews",
        "id",
        review_id,
    )

    if not review or review["provider_id"] != str(supplier["id"]):
        raise HTTPException(404, "Review not found.")

    if review["status"] == "hidden":
        raise HTTPException(
            409,
            "This review is already hidden.",
        )

    existing = (
        supabase.table("marketplace_review_reports")
        .select("id")
        .eq("review_id", str(review_id))
        .eq("provider_id", str(supplier["id"]))
        .limit(1)
        .execute()
    )

    if existing.data:
        raise HTTPException(
            409,
            "This review has already been reported.",
        )

    try:
        result = (
            supabase.table("marketplace_review_reports")
            .insert({
                "review_id": str(review_id),
                "provider_id": str(supplier["id"]),
                "reported_by": str(user.id),
                "reason": payload.reason.strip(),
                "status": "pending",
            })
            .execute()
        )

    except Exception as exc:
        logger.exception("Review report creation failed")
        raise HTTPException(
            409,
            "Unable to submit review report.",
        ) from exc

    return {
        "success": True,
        "message": "Review report submitted for moderation.",
        "data": result.data,
    }


@router.get("/admin/reviews")
def admin_reviews(user=Depends(get_current_user)):
    require_admin(user)

    return {
        "success": True,
        "data": rows("marketplace_order_reviews"),
    }


@router.post("/admin/reviews/{review_id}/moderate")
def moderate_review(
    review_id: UUID,
    payload: ModerationDecision,
    user=Depends(get_current_user),
):
    require_admin(user)

    if payload.status not in ("published", "hidden"):
        raise HTTPException(400, "Invalid moderation decision.")

    review = one(
        "marketplace_order_reviews",
        "id",
        review_id,
    )

    if not review:
        raise HTTPException(404, "Review not found.")

    result = (
        supabase.table("marketplace_order_reviews")
        .update({
            "status": payload.status,
            "moderated_by": str(user.id),
            "moderated_at": datetime.now().astimezone().isoformat(),
            "moderation_notes": payload.notes.strip(),
            "updated_at": datetime.now().astimezone().isoformat(),
        })
        .eq("id", str(review_id))
        .execute()
    )

    return {"success": True, "data": result.data}


def summarize(orders, revisions, reviews, deliveries):
    status_counts = Counter(
        order["status"] for order in orders
    )

    revision_counts = Counter(
        revision["status"] for revision in revisions
    )

    rating_counts = Counter(
        review["rating"]
        for review in reviews
        if review["status"] == "published"
    )

    monthly = defaultdict(
        lambda: {
            "orders": 0,
            "completed_value": 0.0,
            "order_value": 0.0,
        }
    )

    currencies = sorted({
        order.get("currency", "UGX")
        for order in orders
    })

    # Keep monetary totals separate by currency.
    currency_totals = defaultdict(
        lambda: {
            "order_value": Decimal("0"),
            "completed_value": Decimal("0"),
        }
    )

    for order in orders:
        month = order["created_at"][:7]
        amount = Decimal(str(order["total_amount"] or 0))
        currency = order.get("currency") or "UGX"

        monthly[month]["orders"] += 1

        currency_totals[currency]["order_value"] += amount

        if order["status"] == "completed":
            currency_totals[currency]["completed_value"] += amount

        # Monthly monetary graph is UGX-only to avoid
        # combining different currencies.
        if currency == "UGX":
            monthly[month]["order_value"] += float(amount)

            if order["status"] == "completed":
                monthly[month]["completed_value"] += float(amount)

    published = [
        review for review in reviews
        if review["status"] == "published"
    ]

    average_rating = (
        round(
            sum(r["rating"] for r in published)
            / len(published),
            2,
        )
        if published else 0
    )

    delivered_records = [
        delivery for delivery in deliveries
        if delivery.get("delivered_at")
    ]

    confirmed_records = [
        delivery for delivery in deliveries
        if delivery.get("customer_confirmed_at")
    ]

    return {
        "summary": {
            "total_orders": len(orders),
            "completed_orders": status_counts["completed"],
            "delivered_orders": status_counts["delivered"],
            "disputed_orders": status_counts["disputed"],
            "total_revisions": len(revisions),
            "approved_revisions": revision_counts["approved"],
            "rejected_revisions": revision_counts["rejected"],
            "delivered_records": len(delivered_records),
            "confirmed_receipts": len(confirmed_records),
            "published_reviews": len(published),
            "average_rating": average_rating,
        },
        "order_status": [
            {"name": key, "count": value}
            for key, value in sorted(status_counts.items())
        ],
        "revision_status": [
            {"name": key, "count": value}
            for key, value in sorted(revision_counts.items())
        ],
        "rating_distribution": [
            {"name": f"{rating} stars", "count": rating_counts[rating]}
            for rating in range(1, 6)
        ],
        "monthly": [
            {"month": month, **values}
            for month, values in sorted(monthly.items())
        ],
        "currency_totals": [
            {
                "currency": currency,
                "order_value": float(values["order_value"]),
                "completed_value": float(values["completed_value"]),
            }
            for currency, values in sorted(currency_totals.items())
        ],
        "currencies": currencies,
        "scope": {
            "max_records_per_table": 1000,
            "monthly_value_currency": "UGX",
            "value_definition": (
                "Completed order value, not confirmed cash receipts"
            ),
        },
    }


@router.get("/analytics")
def analytics(
    scope: str = "supplier",
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    if scope == "supplier":
        supplier = supplier_for(user)
        provider_id = str(supplier["id"])
        orders = rows(
            "marketplace_orders",
            {"provider_id": provider_id},
        )
        reviews = rows(
            "marketplace_order_reviews",
            {"provider_id": provider_id},
        )

    elif scope == "customer":
        profile = profile_for(user)

        if profile.get("role") != "customer":
            raise HTTPException(403, "Customer account required.")

        orders = rows(
            "marketplace_orders",
            {"customer_user_id": user_id},
        )
        reviews = rows(
            "marketplace_order_reviews",
            {"customer_user_id": user_id},
        )

    elif scope == "admin":
        require_admin(user)
        orders = rows("marketplace_orders")
        reviews = rows("marketplace_order_reviews")

    else:
        raise HTTPException(400, "Invalid analytics scope.")

    order_ids = {order["id"] for order in orders}

    # Query in chunks by order IDs, rather than retrieving
    # unrelated customers' revisions and deliveries.
    def related(table):
        if not order_ids:
            return []

        ids = list(order_ids)
        output = []

        for start in range(0, len(ids), 100):
            batch = ids[start:start + 100]

            result = (
                supabase.table(table)
                .select("*")
                .in_("order_id", batch)
                .limit(1000)
                .execute()
            )

            output.extend(result.data or [])

        return output

    revisions = related("marketplace_order_revisions")
    deliveries = related("marketplace_order_deliveries")

    return {
        "success": True,
        "data": summarize(
            orders,
            revisions,
            reviews,
            deliveries,
        ),
    }


@router.get("/public/providers/{provider_id}/reviews")
def public_provider_reviews(provider_id: UUID):
    """Published order reviews for an active, verified provider."""

    provider = (
        supabase.table("provider_profiles")
        .select("id")
        .eq("id", str(provider_id))
        .eq("verification_status", "verified")
        .eq("is_active", True)
        .limit(1)
        .execute()
        .data or []
    )

    if not provider:
        raise HTTPException(404, "Verified provider not found.")

    result = (
        supabase.table("marketplace_order_reviews")
        .select(
            "id,rating,review_text,supplier_response,created_at"
        )
        .eq("provider_id", str(provider_id))
        .eq("status", "published")
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )

    reviews = result.data or []

    count = len(reviews)

    average = (
        round(
            sum(int(review["rating"]) for review in reviews) / count,
            2
        )
        if count else 0
    )

    return {
        "provider_id": str(provider_id),
        "average_rating": average,
        "review_count": count,
        "scope": "latest_100_published_reviews",
        "reviews": reviews,
    }

