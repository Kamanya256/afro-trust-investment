from fastapi import Depends, HTTPException, status

from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile


def _profile_from_context(context):
    """
    get_user_profile may return the profile directly or inside
    an authentication context depending on the auth middleware.
    """
    if isinstance(context, dict):
        profile = context.get("profile")

        if isinstance(profile, dict):
            return profile

        if context.get("id") and context.get("role"):
            return context

    return None


def _load_staff_profile(user_id: str):
    result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        return None

    return result.data[0]


def _load_permissions(staff_id: str):
    result = (
        supabase.table("staff_permissions")
        .select(
            "permission_id,"
            "permissions(code,name,module)"
        )
        .eq("staff_id", staff_id)
        .execute()
    )

    codes = []

    for row in result.data or []:
        permission = row.get("permissions")

        if isinstance(permission, dict):
            code = permission.get("code")

            if code:
                codes.append(code)

    return codes


def require_permission(permission_code: str):
    async def checker(
        user=Depends(get_current_user),
    ):
        profile = get_user_profile(str(user.id))

        if not profile:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication profile not found.",
            )

        if not profile.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive.",
            )

        role = profile.get("role")

        # Super Admin remains the highest authority.
        if role == "super_admin":
            return {
                "profile": profile,
                "staff": None,
                "permissions": ["*"],
                "is_super_admin": True,
            }

        # Existing Admin keeps operational access.
        if role == "admin":
            return {
                "profile": profile,
                "staff": None,
                "permissions": ["*"],
                "is_super_admin": False,
                "is_admin": True,
            }

        if role != "staff":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Staff access required.",
            )

        staff = _load_staff_profile(profile["id"])

        if not staff:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Staff profile not found.",
            )

        if staff.get("employment_status") != "active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Staff account is not active.",
            )

        permissions = _load_permissions(staff["id"])

        if permission_code not in permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "You do not have permission "
                    f"'{permission_code}'."
                ),
            )

        return {
            "profile": profile,
            "staff": staff,
            "permissions": permissions,
            "is_super_admin": False,
            "is_admin": False,
        }

    return checker


async def get_staff_context(
    user=Depends(get_current_user),
):
    profile = get_user_profile(str(user.id))

    if not profile:
        raise HTTPException(
            status_code=401,
            detail="Authentication profile not found.",
        )

    role = profile.get("role")

    if role in {"super_admin", "admin"}:
        return {
            "profile": profile,
            "staff": None,
            "permissions": ["*"],
            "is_super_admin": role == "super_admin",
            "is_admin": role == "admin",
        }

    if role != "staff":
        raise HTTPException(
            status_code=403,
            detail="Staff access required.",
        )

    staff = _load_staff_profile(profile["id"])

    if not staff:
        raise HTTPException(
            status_code=403,
            detail="Staff profile not found.",
        )

    if staff.get("employment_status") != "active":
        raise HTTPException(
            status_code=403,
            detail="Staff account is not active.",
        )

    return {
        "profile": profile,
        "staff": staff,
        "permissions": _load_permissions(
            staff["id"]
        ),
        "is_super_admin": False,
        "is_admin": False,
    }
