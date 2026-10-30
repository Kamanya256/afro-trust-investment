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

    if primary_role not in roles:
        roles.append(primary_role)
        roles.sort()

    provider = (
        provider_result.data[0]
        if provider_result.data
        else None
    )

    return {
        "success": True,
        "data": {
            "primary_role": primary_role,
            "roles": roles,
            "supplier": {
                "registered": provider is not None,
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
