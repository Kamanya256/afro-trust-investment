from fastapi import APIRouter, HTTPException

from app.config.supabase import supabase
from app.models.auth import LoginRequest, RegisterRequest


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)

TERMS_VERSION = "1.0"
PRIVACY_VERSION = "1.0"


def require_client():
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured.",
        )


def get_profile(user_id: str):
    result = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "role,avatar_url,is_active"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        return None

    return result.data[0]


@router.post("/register", status_code=201)
def register(payload: RegisterRequest):
    require_client()
    created_user_id = None

    try:
        result = supabase.auth.admin.create_user(
            {
                "email": payload.email,
                "password": payload.password,
                "email_confirm": True,
                "user_metadata": {
                    "full_name": payload.full_name,
                    "phone": payload.phone,
                    "whatsapp_number": (
                        payload.whatsapp_number
                        or payload.phone
                    ),
                    "role": payload.role,
                },
            }
        )

        if not result.user:
            raise HTTPException(
                status_code=400,
                detail="Account could not be created.",
            )

        created_user_id = str(result.user.id)

        profile = get_profile(created_user_id)

        if not profile:
            raise RuntimeError(
                "Account was created but profile creation failed."
            )

        supabase.table("user_legal_acceptances").insert(
            [
                {
                    "user_id": created_user_id,
                    "document_type": "terms",
                    "document_version": TERMS_VERSION,
                    "accepted": True,
                },
                {
                    "user_id": created_user_id,
                    "document_type": "privacy_policy",
                    "document_version": PRIVACY_VERSION,
                    "accepted": True,
                },
            ]
        ).execute()

        return {
            "success": True,
            "message": "Account created successfully.",
            "data": {
                "user_id": created_user_id,
                "email": result.user.email,
                "role": profile["role"],
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        if created_user_id:
            try:
                supabase.auth.admin.delete_user(created_user_id)
            except Exception:
                pass

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


@router.post("/login")
def login(payload: LoginRequest):
    require_client()

    try:
        result = supabase.auth.sign_in_with_password(
            {
                "email": payload.email,
                "password": payload.password,
            }
        )

        if not result.user or not result.session:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password.",
            )

        profile = get_profile(str(result.user.id))

        if not profile:
            raise HTTPException(
                status_code=403,
                detail="Account profile was not found.",
            )

        if not profile["is_active"]:
            raise HTTPException(
                status_code=403,
                detail="This account is currently inactive.",
            )

        return {
            "success": True,
            "access_token": result.session.access_token,
            "refresh_token": result.session.refresh_token,
            "user": {
                "id": str(result.user.id),
                "email": result.user.email,
                "full_name": profile["full_name"],
                "phone": profile["phone"],
                "whatsapp_number": profile["whatsapp_number"],
                "role": profile["role"],
                "avatar_url": profile["avatar_url"],
            },
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )
