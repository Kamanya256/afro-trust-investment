from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, Field
from typing import Literal

from app.config.supabase import create_supabase_client, create_public_supabase_client, supabase
from app.models.auth import LoginRequest, RegisterRequest
from app.middleware.auth import get_current_user


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)

TERMS_VERSION = "2.0"
PRIVACY_VERSION = "2.0"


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
                        "signup_intent": payload.signup_intent,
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
            "signup_intent": (current_user.user_metadata or {}).get("signup_intent", "customer"),
            "full_name": profile.get("full_name"),
            "phone": profile.get("phone"),
            "whatsapp_number": profile.get(
                "whatsapp_number"
            ),
            "role": profile["role"],
            "avatar_url": profile.get("avatar_url"),
        },
    }


@router.get("/legal-status")
def legal_status(current_user=Depends(get_current_user)):
    rows = supabase.table("user_legal_acceptances").select("document_type,document_version,accepted").eq("user_id", str(current_user.id)).execute().data or []
    accepted = {(r["document_type"],r["document_version"]) for r in rows if r.get("accepted") is True}
    return {"accepted": {("terms", TERMS_VERSION), ("privacy_policy", PRIVACY_VERSION)}.issubset(accepted)}


class LegalAcceptanceRequest(BaseModel):
    version: str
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
    if payload.version != TERMS_VERSION or not payload.accept_terms or not payload.accept_privacy:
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

class OnboardingRequest(BaseModel):
    kind: Literal["broker", "supplier", "professional"]
    display_name: str = Field(min_length=2, max_length=150)
    business_name: str = Field(default="", max_length=200)
    phone: str = Field(min_length=7, max_length=30)
    whatsapp: str = Field(default="", max_length=30)
    bio: str = Field(min_length=5, max_length=2000)
    provider_kind: Literal["individual", "business", "company", "organization"] = "individual"
    country_id: int = Field(gt=0)
    administrative_unit_id: int = Field(gt=0)
    physical_address: str = Field(min_length=3, max_length=500)
    activity_category_ids: list[int] = Field(default_factory=list, max_length=20)


def onboarding_record(uid, kind):
    name = "brokers" if kind == "broker" else "provider_profiles"
    rows = supabase.table(name).select("id,verification_status").eq("user_id",uid).limit(1).execute().data or []
    return {"registered": bool(rows), **(rows[0] if rows else {})}


@router.get("/onboarding")
def onboarding_status(kind: Literal["broker", "supplier", "professional"], current_user=Depends(get_current_user)):
    return {"data": onboarding_record(str(current_user.id), kind)}


@router.post("/onboarding")
def onboarding_submit(payload: OnboardingRequest, current_user=Depends(get_current_user)):
    uid = str(current_user.id)
    profile = get_profile(uid)
    if not profile or not profile.get("is_active") or profile["role"] != "customer":
        raise HTTPException(403,"An active customer account is required to apply.")
    if onboarding_record(uid,payload.kind)["registered"]:
        raise HTTPException(409,"An application already exists. Open your workspace.")
    import re
    for key, minimum in (("display_name",2),("bio",5),("physical_address",3)):
        value = getattr(payload,key).strip()
        if len(value)<minimum:
            raise HTTPException(422,f"Complete {key.replace('_',' ')}.")
        setattr(payload,key,value)
    for key in ("phone","whatsapp"):
        value = getattr(payload,key).strip()
        if key == "whatsapp" and not value:
            continue
        if not re.fullmatch(r"\+?[0-9 ()-]+",value) or not 7 <= len(re.sub(r"\D","",value)) <= 15:
            raise HTTPException(422,f"Enter a valid {key} number.")
        setattr(payload,key,value)
    unit = supabase.table("administrative_units").select("id,country_id,name,parent_id,is_active").eq("id",payload.administrative_unit_id).eq("country_id",payload.country_id).eq("is_active",True).limit(1).execute().data
    if not unit:
        raise HTTPException(422,"Invalid administrative location.")
    # Resolve the full path on the server, never trust a client-supplied path.
    path = [unit[0]["name"]]
    seen = {unit[0]["id"]}
    parent = unit[0]["parent_id"]
    while parent is not None:
        if parent in seen or len(seen)>=20:
            raise HTTPException(422,"Invalid administrative hierarchy.")
        rows = supabase.table("administrative_units").select("id,name,parent_id").eq("id",parent).eq("country_id",payload.country_id).eq("is_active",True).limit(1).execute().data or []
        if not rows:
            raise HTTPException(422,"Administrative hierarchy is incomplete.")
        seen.add(parent)
        path.insert(0,rows[0]["name"])
        parent=rows[0]["parent_id"]
    if payload.kind == "broker":
        supabase.table("brokers").insert({"user_id":uid,"public_name":payload.display_name,"business_name":payload.business_name or payload.display_name,"private_phone":payload.phone,"private_whatsapp":payload.whatsapp or None,"email":current_user.email,"bio":payload.bio,"physical_address":payload.physical_address+" — "+" / ".join(path),"verification_status":"pending"}).execute()
    else:
        from app.models.providers import ProviderRegistrationCreate
        from app.routes.providers import register_provider
        ids=payload.activity_category_ids
        if not ids or len(set(ids))!=len(ids) or any(i<=0 for i in ids):
            raise HTTPException(422,"Select valid business activities.")
        categories=supabase.table("provider_activity_categories").select("id,activity_group").in_("id",ids).eq("is_active",True).execute().data or []
        if len(categories)!=len(ids) or (payload.kind=="professional" and any(c["activity_group"]=="materials" for c in categories)):
            raise HTTPException(422,"Invalid business activities.")
        register_provider(ProviderRegistrationCreate(provider_kind=payload.provider_kind,display_name=payload.display_name,business_name=payload.business_name or None,bio=payload.bio,public_phone=payload.phone,public_whatsapp=payload.whatsapp or None,public_email=current_user.email,activity_category_ids=ids),user=current_user)
        supabase.table("provider_profiles").update({"country_id":payload.country_id,"administrative_unit_id":payload.administrative_unit_id,"physical_address":payload.physical_address}).eq("user_id",uid).execute()
    return {"data":onboarding_record(uid,payload.kind)}
