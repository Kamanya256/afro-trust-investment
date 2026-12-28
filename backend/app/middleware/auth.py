from fastapi import Header, HTTPException
from time import perf_counter

from app.config.supabase import supabase


def get_current_user(
    authorization: str | None = Header(default=None),
):
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Authentication required.",
        )

    parts = authorization.split(" ", 1)

    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Invalid Authorization header.",
        )

    token = parts[1].strip()

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Missing access token.",
        )

    try:
        auth_start = perf_counter()

        try:
            result = supabase.auth.get_user(token)
        finally:
            auth_duration = perf_counter() - auth_start

            print(
                f"[PERF AUTH] get_user={auth_duration:.3f}s",
                flush=True,
            )

        if not result or not result.user:
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired access token.",
            )

        get_user_profile(str(result.user.id))
        return result.user

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
        )


def get_optional_current_user(
    authorization: str | None = Header(default=None),
):
    """
    Return the authenticated user when a valid Bearer token
    is supplied.

    Public requests without an Authorization header remain
    anonymous.

    If a token is supplied but is invalid or expired, reject
    it rather than silently treating it as a guest.
    """

    if not authorization:
        return None

    return get_current_user(authorization)


def get_user_profile(user_id: str):
    try:
        result = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,whatsapp_number,"
                "role,is_active"
            )
            .eq("id", user_id)
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=403,
                detail="Account profile was not found.",
            )

        profile = result.data[0]

        if profile.get("is_active") is not True:
            raise HTTPException(
                status_code=403,
                detail="This account is inactive.",
            )

        return profile

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load account profile",
        )


def get_current_broker(
    authorization: str | None = Header(default=None),
):
    user = get_current_user(authorization)
    profile = get_user_profile(str(user.id))

    # Commercial authorization is based on
    # the verified broker profile.

    try:
        result = (
            supabase.table("brokers")
            .select("*")
            .eq("user_id", str(user.id))
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=403,
                detail="Broker profile was not found.",
            )

        if result.data[0].get("verification_status") != "verified":
            raise HTTPException(403, "Broker verification is required.")

        return {
            "user": user,
            "profile": profile,
            "broker": result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load broker account",
        )


def get_current_property_supplier(
    authorization: str | None = Header(default=None),
):
    """
    Authenticate a user who is allowed to submit properties.

    Supported supplier roles:
      - broker
      - property_owner

    Customers cannot submit properties.
    """

    user = get_current_user(authorization)
    user_id = str(user.id)
    profile = get_user_profile(user_id)

    role = profile["role"]

    if role == "customer":
        try:
            broker_rows = (
                supabase.table("brokers")
                .select("id")
                .eq("user_id", user_id)
                .eq("verification_status", "verified")
                .limit(1)
                .execute()
                .data or []
            )
        except Exception:
            raise HTTPException(
                503, "Unable to verify commercial access."
            )

        if broker_rows:
            role = "broker"

    if role == "broker":
        try:
            result = (
                supabase.table("brokers")
                .select("*")
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )

            if not result.data:
                raise HTTPException(
                    status_code=403,
                    detail="Broker profile was not found.",
                )

            if result.data[0].get("verification_status") != "verified":
                raise HTTPException(403, "Broker verification is required.")

            return {
                "user": user,
                "profile": profile,
                "supplier_type": "broker",
                "supplier": result.data[0],
                "broker": result.data[0],
                "owner": None,
            }

        except HTTPException:
            raise

        except Exception as exc:
            raise HTTPException(
                status_code=500,
                detail=f"Could not load broker account",
            )

    if role == "property_owner":
        try:
            result = (
                supabase.table("property_owners")
                .select("*")
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )

            if not result.data:
                raise HTTPException(
                    status_code=403,
                    detail="Property-owner profile was not found.",
                )

            return {
                "user": user,
                "profile": profile,
                "supplier_type": "property_owner",
                "supplier": result.data[0],
                "broker": None,
                "owner": result.data[0],
            }

        except HTTPException:
            raise

        except Exception as exc:
            raise HTTPException(
                status_code=500,
                detail=f"Could not load property-owner account",
            )

    raise HTTPException(
        status_code=403,
        detail=(
            "Only registered property brokers and property owners "
            "can submit properties."
        ),
    )


def get_current_admin(
    authorization: str | None = Header(default=None),
):
    """
    Authenticate an Afro Trust administrator.

    Both admin and super_admin may use ordinary administration
    functions.
    """

    user = get_current_user(authorization)
    user_id = str(user.id)
    profile = get_user_profile(user_id)

    if profile["role"] not in {"admin", "super_admin"}:
        raise HTTPException(
            status_code=403,
            detail="Administrator access required.",
        )

    return {
        "user": user,
        "profile": profile,
        "is_super_admin": profile["role"] == "super_admin",
    }


def get_current_super_admin(
    authorization: str | None = Header(default=None),
):
    """
    Authenticate a Super Admin.

    Reserved for actions that should not be available to ordinary
    administrators.
    """

    auth = get_current_admin(authorization)

    if auth["profile"]["role"] != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Super Admin access required.",
        )

    return auth
