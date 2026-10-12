import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.models.marketplace import MarketplaceRequestCreate


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/marketplace",
    tags=["Marketplace Requests"],
)


@router.post(
    "/requests",
    status_code=status.HTTP_201_CREATED,
)
def create_marketplace_request(
    payload: MarketplaceRequestCreate,
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    profile = get_user_profile(user_id)

    if profile.get("role") != "customer":
        raise HTTPException(
            status_code=403,
            detail="An active customer account is required.",
        )

    # The customer ID comes exclusively from the verified token.
    # Never accept a customer ID from the request body.

    items = [
        {
            "item_kind": item.item_kind,
            "product_id": (
                str(item.product_id) if item.product_id else None
            ),
            "professional_service_id": (
                str(item.professional_service_id)
                if item.professional_service_id else None
            ),
            "description": item.description.strip(),
            "quantity": str(item.quantity),
        }
        for item in payload.items
    ]

    try:
        result = supabase.rpc(
            "create_marketplace_request",
            {
                "p_customer_user_id": user_id,
                "p_request_type": payload.request_type,
                "p_subject": payload.subject.strip(),
                "p_message": payload.message.strip(),
                "p_contact_method": payload.preferred_contact_method,
                "p_request_kind": payload.request_kind,
                "p_target_provider_id": (
                    str(payload.target_provider_id)
                    if payload.target_provider_id
                    else None
                ),
                "p_items": items,
            },
        ).execute()

    except Exception:
        logger.exception("Marketplace request creation failed")

        raise HTTPException(
            status_code=500,
            detail="Your marketplace request could not be submitted.",
        )

    if not result.data:
        raise HTTPException(
            status_code=500,
            detail="No marketplace request ID was returned.",
        )

    return {
        "success": True,
        "message": "Your marketplace request has been submitted.",
        "data": {
            "id": result.data,
            "status": "submitted",
        },
    }
