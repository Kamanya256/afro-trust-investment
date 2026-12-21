from app.activity_access import approved_activities, SERVICE_GROUPS
import logging

from fastapi import APIRouter, Depends, HTTPException

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/account",
    tags=["Account Roles"],
)


@router.get("/roles")
def get_account_roles(user=Depends(get_current_user)):
    user_id = str(user.id)

    # Confirms that the account exists and is active.
    profile = get_user_profile(user_id)

    try:
        role_result = (
            supabase.table("user_roles")
            .select("role")
            .eq("user_id", user_id)
            .eq("is_active", True)
            .execute()
        )

        provider_result = (
            supabase.table("provider_profiles")
            .select("id,display_name,verification_status,is_active")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )

    except Exception:
        logger.exception("Unable to load account roles")

        raise HTTPException(
            status_code=500,
            detail="Unable to load account roles.",
        )

    roles = sorted({
        item["role"]
        for item in (role_result.data or [])
    })

    # Preserve compatibility with existing primary-role accounts.
    primary_role = profile["role"]

    if primary_role not in {"broker", "supplier"}:
        if primary_role not in roles:
            roles.append(primary_role)

    if primary_role in {
        "customer", "broker", "supplier", "property_owner"
    }:
        if "customer" not in roles:
            roles.append("customer")

    try:
        broker_rows = (
            supabase.table("brokers")
            .select("id,verification_status")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
            .data or []
        )
    except Exception:
        raise HTTPException(
            503, "Unable to verify broker capabilities."
        )

    broker = broker_rows[0] if broker_rows else None

    roles = [r for r in roles if r != "broker"]

    if broker and broker.get("verification_status") == "verified":
        roles.append("broker")

    roles.sort()

    provider = (
        provider_result.data[0]
        if provider_result.data
        else None
    )

    activities = approved_activities(provider['id']) if provider else []
    active = bool(provider and provider['is_active'] and provider['verification_status'] == 'verified')
    if not active:
        roles = [r for r in roles if r != "supplier"]

    sales = active and any(a['activity_group'] == 'materials' for a in activities)
    services = active and any(a['activity_group'] in SERVICE_GROUPS for a in activities)
    return {
        "success": True,
        "data": {
            "primary_role": primary_role,
            "capabilities": {
                "personal_access": primary_role in {
                    "customer", "broker",
                    "supplier", "property_owner"
                },
                "broker_access": bool(
                    broker and
                    broker.get("verification_status") == "verified"
                ),
                "supplier_access": bool(sales),
                "professional_access": bool(services),
                "provider_registered": provider is not None,
            },
            "broker": {
                "registered": broker is not None,
                "verification_status": (
                    broker.get("verification_status")
                    if broker else None
                ),
                "can_publish": bool(
                    broker and
                    broker.get("verification_status") == "verified"
                ),
            },
            "roles": roles,
            "approved_activities": activities,
            "provider_registered": provider is not None,
            "service_provider": {"registered": services, "verification_status": provider['verification_status'] if provider else None},
            "supplier": {
                "registered": sales,
                "provider_id": provider["id"] if provider else None,
                "display_name": (
                    provider["display_name"]
                    if provider
                    else None
                ),
                "verification_status": (
                    provider["verification_status"]
                    if provider
                    else None
                ),
                "is_active": (
                    provider["is_active"]
                    if provider
                    else False
                ),
            },
        },
    }
