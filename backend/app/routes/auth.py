from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel

from app.config.supabase import create_supabase_client, create_public_supabase_client, supabase
from app.models.auth import LoginRequest, RegisterRequest
from app.middleware.auth import get_current_user


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)

TERMS_VERSION = "1.0"
PRIVACY_VERSION = "1.0"


def require_client():
    """
    Make sure the server-side Supabase client is available.
    """
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured.",
        )


def get_profile(user_id: str):
    """
    Load the application profile belonging to an authenticated user.

    This uses the shared server-side Supabase client because this is
    a normal database operation, not a user authentication operation.
    """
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
    """
    Public customer registration.

    Uses the normal Supabase sign-up process so the
    project's email-confirmation policy is respected.
    """
    require_client()

    try:
        auth_client = create_public_supabase_client()

        result = auth_client.auth.sign_up(
            {
                "email": str(payload.email),
                "password": payload.password,
                "options": {
                    "data": {
                        "full_name": payload.full_name.strip(),
                        "phone": payload.phone,
                        "whatsapp_number": (
                            payload.whatsapp_number
                            or payload.phone
                        ),
                        "role": "customer",
                    }
                },
            }
        )

        if not result.user:
            raise HTTPException(
                status_code=400,
                detail="Registration could not be completed.",
            )

        # A user ID alone does not prove that an account
        # is new or that the email has been confirmed.
        #
        # Legal acceptance must be recorded separately
        # through an authenticated endpoint after login.

        return {
            "success": True,
            "message": (
                "If registration was successful, please check "
                "your email for a confirmation link. "
                "If you already have an account, sign in "
                "or use Forgot Password."
            ),
        }

    except HTTPException:
        raise

    except Exception as exc:
        print(
            f"[AUTH REGISTER ERROR] {type(exc).__name__}",
            flush=True,
        )

        raise HTTPException(
            status_code=400,
            detail=(
                "Registration could not be completed. "
                "Please check your details and try again."
            ),
        )



@router.get("/me")
def authenticated_account(
    current_user=Depends(get_current_user),
):
    """
    Return the trusted application profile for the
    authenticated Supabase user.
    """
    profile = get_profile(str(current_user.id))

    if not profile:
        raise HTTPException(
            status_code=403,
            detail="Account profile was not found.",
        )

    if not profile.get("is_active", True):
        raise HTTPException(
            status_code=403,
            detail="This account is inactive.",
        )

    return {
        "success": True,
        "user": {
            "id": str(current_user.id),
            "email": current_user.email,
            "full_name": profile.get("full_name"),
            "phone": profile.get("phone"),
            "whatsapp_number": profile.get(
                "whatsapp_number"
            ),
            "role": profile["role"],
            "avatar_url": profile.get("avatar_url"),
        },
    }


class LegalAcceptanceRequest(BaseModel):
    accept_terms: bool
    accept_privacy: bool


@router.post("/legal-acceptance")
def accept_legal_documents(
    payload: LegalAcceptanceRequest,
    request: Request,
    current_user=Depends(get_current_user),
):
    """
    Record legal acceptance for the authenticated user.

    The account ID comes from the verified access token,
    never from an untrusted browser-supplied user ID.
    """
    if not payload.accept_terms or not payload.accept_privacy:
        raise HTTPException(
            status_code=422,
            detail=(
                "You must explicitly accept both the "
                "Terms and Conditions and Privacy Policy."
            ),
        )

    user_id = str(current_user.id)

    profile = get_profile(user_id)

    if not profile or not profile.get("is_active", True):
        raise HTTPException(
            status_code=403,
            detail="An active account is required.",
        )

    documents = [
        ("terms", TERMS_VERSION),
        ("privacy_policy", PRIVACY_VERSION),
    ]

    try:
        existing_result = (
            supabase.table("user_legal_acceptances")
            .select(
                "document_type,document_version,accepted"
            )
            .eq("user_id", user_id)
            .execute()
        )

        existing = {
            (
                row["document_type"],
                row["document_version"],
            )
            for row in (existing_result.data or [])
            if row.get("accepted") is True
        }

        missing = [
            {
                "user_id": user_id,
                "document_type": document_type,
                "document_version": version,
                "accepted": True,
                "user_agent": (
                    request.headers.get("user-agent", "")[:500]
                ),
            }
            for document_type, version in documents
            if (document_type, version) not in existing
        ]

        if missing:
            (
                supabase.table("user_legal_acceptances")
                .insert(missing)
                .execute()
            )

        return {
            "success": True,
            "message": "Legal acceptance recorded.",
            "documents": [
                {
                    "type": document_type,
                    "version": version,
                }
                for document_type, version in documents
            ],
        }

    except HTTPException:
        raise

    except Exception as exc:
        print(
            "[LEGAL ACCEPTANCE ERROR]",
            type(exc).__name__,
            flush=True,
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to record legal acceptance.",
        )


@router.post("/login")
def login(payload: LoginRequest):
    """
    Authenticate a user without changing the session state of the
    shared server-side Supabase client.

    A separate Supabase client is created specifically for this login.
    """
    require_client()

    try:
        auth_client = create_public_supabase_client()

        result = auth_client.auth.sign_in_with_password(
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

        profile = get_profile(
            str(result.user.id)
        )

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

    except Exception as exc:
        # Keep the public response generic so authentication internals
        # and credentials are not exposed to the browser.
        print(
            f"[AUTH LOGIN ERROR] "
            f"{type(exc).__name__}"
        )

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )