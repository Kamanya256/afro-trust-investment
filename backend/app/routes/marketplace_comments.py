"""Afro Trust Investments marketplace comments."""

import logging
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace/comments",
    tags=["Marketplace Comments"],
)


class CommentCreate(BaseModel):
    target_type: Literal["product", "service", "portfolio"]
    target_id: UUID
    comment_text: str = Field(min_length=2, max_length=2000)
    is_recommendation: bool = False


class CommentDecision(BaseModel):
    reason: str = Field(default="", max_length=1000)


class CommentResponse(BaseModel):
    response: str = Field(min_length=2, max_length=2000)


class AdminDecision(BaseModel):
    status: Literal["approved", "rejected", "hidden"]
    reason: str = Field(default="", max_length=1000)


TARGET_TABLES = {
    "product": "supplier_products",
    "service": "professional_services",
    "portfolio": "provider_showcase_items",
}


def get_one(table, column, value):
    result = (
        supabase.table(table)
        .select("*")
        .eq(column, str(value))
        .limit(1)
        .execute()
    )

    return result.data[0] if result.data else None


def get_provider(user):
    provider = get_one(
        "provider_profiles",
        "user_id",
        user.id,
    )

    if not provider:
        raise HTTPException(
            403,
            "Provider registration required.",
        )

    if not provider["is_active"]:
        raise HTTPException(
            403,
            "Provider account inactive.",
        )

    if provider["verification_status"] != "verified":
        raise HTTPException(
            403,
            "Provider verification required.",
        )

    return provider


def require_admin(user):
    profile = get_user_profile(str(user.id))

    if profile.get("role") not in ("admin", "super_admin"):
        raise HTTPException(
            403,
            "Administrator access required.",
        )

    return profile


def resolve_target(target_type, target_id):
    table = TARGET_TABLES[target_type]

    target = get_one(
        table,
        "id",
        target_id,
    )

    if not target:
        raise HTTPException(
            404,
            "Marketplace listing not found.",
        )

    if target_type == "portfolio":
        if not target.get("is_published", False):
            raise HTTPException(
                404,
                "Published portfolio entry not found.",
            )

    if target_type in ("product", "service"):
        if not target.get("is_active"):
            raise HTTPException(
                403,
                "This listing is not active.",
            )

        if target.get("approval_status") != "approved":
            raise HTTPException(
                403,
                "This listing is not approved.",
            )

    provider = get_one(
        "provider_profiles",
        "id",
        target["provider_id"],
    )

    if not provider:
        raise HTTPException(
            404,
            "Provider not found.",
        )

    if (
        not provider["is_active"]
        or provider["verification_status"] != "verified"
    ):
        raise HTTPException(
            403,
            "Provider is not currently available.",
        )

    return target, provider


@router.post("", status_code=201)
def create_comment(
    payload: CommentCreate,
    user=Depends(get_current_user),
):
    profile = get_user_profile(str(user.id))

    if profile.get("role") != "customer":
        raise HTTPException(
            403,
            "Customer account required.",
        )

    _, provider = resolve_target(
        payload.target_type,
        payload.target_id,
    )

    if provider["user_id"] == str(user.id):
        raise HTTPException(
            403,
            "You cannot comment on your own listing.",
        )

    comment_text = payload.comment_text.strip()

    if len(comment_text) < 2:
        raise HTTPException(
            422,
            "Comment must contain at least two characters.",
        )

    try:
        result = (
            supabase.table("marketplace_comments")
            .insert({
                "provider_id": provider["id"],
                "customer_user_id": str(user.id),
                "target_type": payload.target_type,
                "target_id": str(payload.target_id),
                "comment_text": comment_text,
                "is_recommendation": payload.is_recommendation,
                "status": "pending",
            })
            .execute()
        )

    except Exception:
        logger.exception("Comment submission failed")

        raise HTTPException(
            500,
            "Unable to submit comment.",
        )

    return {
        "success": True,
        "message": "Comment submitted for approval.",
        "data": result.data,
    }


@router.get("/mine")
def my_comments(
    user=Depends(get_current_user),
):
    result = (
        supabase.table("marketplace_comments")
        .select("*")
        .eq("customer_user_id", str(user.id))
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )

    return result.data or []


@router.get("/provider")
def provider_comments(
    user=Depends(get_current_user),
):
    provider = get_provider(user)

    result = (
        supabase.table("marketplace_comments")
        .select("*")
        .eq("provider_id", provider["id"])
        .order("created_at", desc=True)
        .limit(200)
        .execute()
    )

    return result.data or []


@router.post("/{comment_id}/approve")
def approve_comment(
    comment_id: UUID,
    user=Depends(get_current_user),
):
    provider = get_provider(user)

    comment = get_one(
        "marketplace_comments",
        "id",
        comment_id,
    )

    if not comment:
        raise HTTPException(404, "Comment not found.")

    if comment["provider_id"] != provider["id"]:
        raise HTTPException(
            403,
            "You cannot approve this comment.",
        )

    if comment["status"] != "pending":
        raise HTTPException(
            409,
            "Only pending comments can be approved.",
        )

    result = (
        supabase.table("marketplace_comments")
        .update({
            "status": "approved",
            "reviewed_by": str(user.id),
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        .eq("id", str(comment_id))
        .eq("provider_id", provider["id"])
        .eq("status", "pending")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            409,
            "Comment status changed. Please refresh.",
        )

    return result.data[0]


@router.post("/{comment_id}/reject")
def reject_comment(
    comment_id: UUID,
    payload: CommentDecision,
    user=Depends(get_current_user),
):
    provider = get_provider(user)

    comment = get_one(
        "marketplace_comments",
        "id",
        comment_id,
    )

    if not comment:
        raise HTTPException(404, "Comment not found.")

    if comment["provider_id"] != provider["id"]:
        raise HTTPException(
            403,
            "You cannot reject this comment.",
        )

    if comment["status"] != "pending":
        raise HTTPException(
            409,
            "Only pending comments can be rejected.",
        )

    result = (
        supabase.table("marketplace_comments")
        .update({
            "status": "rejected",
            "moderation_reason": payload.reason.strip(),
            "reviewed_by": str(user.id),
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        .eq("id", str(comment_id))
        .eq("provider_id", provider["id"])
        .eq("status", "pending")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            409,
            "Comment status changed. Please refresh.",
        )

    return result.data[0]


@router.post("/{comment_id}/respond")
def respond_to_comment(
    comment_id: UUID,
    payload: CommentResponse,
    user=Depends(get_current_user),
):
    provider = get_provider(user)

    comment = get_one(
        "marketplace_comments",
        "id",
        comment_id,
    )

    if not comment:
        raise HTTPException(404, "Comment not found.")

    if comment["provider_id"] != provider["id"]:
        raise HTTPException(
            403,
            "You cannot respond to this comment.",
        )

    if comment["status"] != "approved":
        raise HTTPException(
            409,
            "Only approved comments can receive responses.",
        )

    result = (
        supabase.table("marketplace_comments")
        .update({
            "provider_response": payload.response.strip(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        .eq("id", str(comment_id))
        .eq("provider_id", provider["id"])
        .eq("status", "approved")
        .execute()
    )

    if not result.data:
        raise HTTPException(
            409,
            "Comment status changed. Please refresh.",
        )

    return result.data[0]


@router.get("/public")
def public_comments(
    target_type: Literal["product", "service", "portfolio"],
    target_id: UUID,
):
    resolve_target(target_type, target_id)

    result = (
        supabase.table("marketplace_comments")
        .select(
            "id,provider_id,target_type,target_id,"
            "comment_text,is_recommendation,"
            "provider_response,created_at"
        )
        .eq("target_type", target_type)
        .eq("target_id", str(target_id))
        .eq("status", "approved")
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )

    return result.data or []


@router.post("/{comment_id}/moderate")
def moderate_comment(
    comment_id: UUID,
    payload: AdminDecision,
    user=Depends(get_current_user),
):
    require_admin(user)

    comment = get_one(
        "marketplace_comments",
        "id",
        comment_id,
    )

    if not comment:
        raise HTTPException(404, "Comment not found.")

    now = datetime.now(timezone.utc).isoformat()

    result = (
        supabase.table("marketplace_comments")
        .update({
            "status": payload.status,
            "moderation_reason": payload.reason.strip(),
            "reviewed_by": str(user.id),
            "reviewed_at": now,
            "updated_at": now,
        })
        .eq("id", str(comment_id))
        .execute()
    )

    return result.data[0] if result.data else {}


