from fastapi import Header, HTTPException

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
        result = supabase.auth.get_user(token)

        if not result or not result.user:
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired access token.",
            )

        return result.user

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token.",
        )


def get_current_broker(
    authorization: str | None = Header(default=None),
):
    user = get_current_user(authorization)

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
                detail="This account is not registered as a broker.",
            )

        return {
            "user": user,
            "broker": result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load broker account: {exc}",
        )
