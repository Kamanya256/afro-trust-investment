from uuid import uuid4
from pathlib import Path
import mimetypes
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, File, UploadFile
from pydantic import BaseModel, Field

from app.config.supabase import supabase
from app.middleware.auth import (
    get_current_admin,
    get_current_super_admin,
    get_current_user,
)
from app.middleware.staff_permissions import (
    get_staff_context,
    require_permission,
)


router = APIRouter(
    prefix="/api/operations",
    tags=["Staff & Operations"],
)


# ============================================================
# STAFF AUTH / EMAIL SECURITY HELPERS
# ============================================================

def get_staff_auth_user_or_404(user_id: str):
    """
    Load the Supabase Auth user using the server-side Admin API.
    """
    try:
        result = supabase.auth.admin.get_user_by_id(user_id)
        auth_user = getattr(result, "user", None)
    except Exception as exc:
        print(
            "[STAFF AUTH LOOKUP ERROR] "
            f"{type(exc).__name__}: {exc}"
        )
        raise HTTPException(
            status_code=502,
            detail="Unable to verify employee authentication status.",
        )

    if not auth_user:
        raise HTTPException(
            status_code=404,
            detail="Employee authentication account was not found.",
        )

    return auth_user


def staff_email_is_confirmed(auth_user) -> bool:
    """
    Supabase Auth is the authority for email confirmation.
    """
    return bool(
        getattr(auth_user, "email_confirmed_at", None)
        or getattr(auth_user, "confirmed_at", None)
    )



# ============================================================
# SECURE STAFF MEDIA
# ============================================================

STAFF_PROFILE_BUCKET = "staff-profile-images"
STAFF_DOCUMENT_BUCKET = "staff-private-documents"

STAFF_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

STAFF_DOCUMENT_TYPES = {
    **STAFF_IMAGE_TYPES,
    "application/pdf": ".pdf",
}

STAFF_ALLOWED_DOCUMENT_TYPES = {
    "national_id_front",
    "national_id_back",
    "passport",
    "driving_permit",
    "academic_document",
    "employment_document",
    "other",
}

STAFF_PROFILE_MAX_SIZE = 5 * 1024 * 1024
STAFF_DOCUMENT_MAX_SIZE = 10 * 1024 * 1024


def onboarding_staff_for_user(user_id: str):
    result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff record was not found.",
        )

    return result.data[0]


def safe_storage_extension(
    filename: str | None,
    content_type: str,
    allowed: dict,
):
    extension = allowed.get(content_type)

    if extension:
        return extension

    return (
        Path(filename or "").suffix.lower()
        or mimetypes.guess_extension(content_type)
        or ""
    )


def extract_signed_url(result):
    """
    Handle Supabase Storage response variations.
    """
    if isinstance(result, str):
        return result

    if isinstance(result, dict):
        return (
            result.get("signedURL")
            or result.get("signedUrl")
            or result.get("signed_url")
        )

    data = getattr(result, "data", None)

    if isinstance(data, dict):
        return (
            data.get("signedURL")
            or data.get("signedUrl")
            or data.get("signed_url")
        )

    return None


def mask_staff_nin(nin: str | None):
    if not nin:
        return None

    if len(nin) <= 4:
        return "*" * len(nin)

    return (
        nin[:2]
        + "*" * max(len(nin) - 4, 1)
        + nin[-2:]
    )


# ============================================================
# MODELS
# ============================================================

class StaffUpdateRequest(BaseModel):
    job_title: str | None = None
    department: str | None = None
    employment_status: str | None = None
    work_phone: str | None = None
    work_email: str | None = None
    supervisor_id: str | None = None
    hire_date: str | None = None
    notes: str | None = Field(
        default=None,
        max_length=5000,
    )


class PermissionUpdateRequest(BaseModel):
    permission_codes: list[str]


class AssignmentCreateRequest(BaseModel):
    title: str
    description: str | None = None

    assignment_type: str = "general"
    priority: str = "normal"

    assigned_to: str | None = None

    property_id: str | None = None
    enquiry_id: str | None = None
    viewing_id: str | None = None
    deal_id: str | None = None
    broker_id: str | None = None
    owner_id: str | None = None

    due_at: str | None = None


class AssignmentUpdateRequest(BaseModel):
    status: str | None = None
    priority: str | None = None
    assigned_to: str | None = None
    due_at: str | None = None
    description: str | None = None
    completion_notes: str | None = None


class CallLogRequest(BaseModel):
    assignment_id: str | None = None
    property_id: str | None = None
    enquiry_id: str | None = None
    viewing_id: str | None = None
    deal_id: str | None = None
    broker_id: str | None = None
    owner_id: str | None = None
    customer_id: str | None = None

    contact_type: str
    direction: str
    phone_number: str | None = None
    outcome: str

    purpose: str | None = None
    notes: str | None = None

    next_followup_at: str | None = None
    started_at: str | None = None
    ended_at: str | None = None


class SiteVisitCreateRequest(BaseModel):
    property_id: str

    viewing_id: str | None = None
    enquiry_id: str | None = None
    assignment_id: str | None = None

    assigned_staff_id: str | None = None
    customer_id: str | None = None
    broker_id: str | None = None
    owner_id: str | None = None

    scheduled_at: str | None = None
    meeting_location: str | None = None


class SiteVisitUpdateRequest(BaseModel):
    status: str | None = None
    scheduled_at: str | None = None
    meeting_location: str | None = None

    customer_attended: bool | None = None
    supplier_attended: bool | None = None
    staff_attended: bool | None = None

    outcome: str | None = None
    customer_feedback: str | None = None
    staff_notes: str | None = None
    next_action: str | None = None

    cancellation_reason: str | None = None


class CoordinationCreateRequest(BaseModel):
    property_id: str | None = None
    enquiry_id: str | None = None
    viewing_id: str | None = None
    deal_id: str | None = None

    customer_id: str | None = None
    broker_id: str | None = None
    owner_id: str | None = None

    coordination_type: str

    notes: str | None = None
    next_action: str | None = None
    next_action_at: str | None = None


# ============================================================
# HELPERS
# ============================================================

def now_iso():
    return datetime.now(timezone.utc).isoformat()


def actor_profile_id(context):
    profile = context.get("profile") or {}
    return profile.get("id")


def actor_staff_id(context):
    staff = context.get("staff")

    if staff:
        return staff.get("id")

    return None


def audit(
    context,
    action,
    module,
    entity_type=None,
    entity_id=None,
    description=None,
    metadata=None,
):
    try:
        (
            supabase.table("staff_activity_logs")
            .insert(
                {
                    "actor_user_id":
                        actor_profile_id(context),
                    "staff_id":
                        actor_staff_id(context),
                    "action": action,
                    "module": module,
                    "entity_type": entity_type,
                    "entity_id": entity_id,
                    "description": description,
                    "metadata": metadata,
                }
            )
            .execute()
        )
    except Exception:
        # Audit failure must not destroy operational work.
        pass


def staff_or_404(staff_id):
    result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("id", staff_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff member not found.",
        )

    return result.data[0]


def assignment_or_404(assignment_id):
    result = (
        supabase.table("work_assignments")
        .select("*")
        .eq("id", assignment_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Assignment not found.",
        )

    return result.data[0]


# ============================================================
# CURRENT STAFF
# ============================================================

@router.get("/me")
def operations_me(
    context=Depends(get_staff_context),
):
    return {
        "success": True,
        "data": context,
    }


# ============================================================
# PERMISSION CATALOGUE
# ============================================================

@router.get("/permissions")
def permission_catalogue(
    context=Depends(
        require_permission("staff.view")
    ),
):
    rows = (
        supabase.table("permissions")
        .select("*")
        .order("module")
        .order("code")
        .execute()
    ).data or []

    return {
        "success": True,
        "data": rows,
    }


# ============================================================
# STAFF DIRECTORY
# ============================================================

@router.get("/staff")
def staff_directory(
    context=Depends(
        require_permission("staff.view")
    ),
):
    staff_rows = (
        supabase.table("staff_profiles")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    ).data or []

    profile_ids = [
        row["user_id"]
        for row in staff_rows
    ]

    profile_map = {}

    if profile_ids:
        profiles = (
            supabase.table("profiles")
            .select(
                "id,full_name,phone,"
                "whatsapp_number,role,is_active"
            )
            .in_("id", profile_ids)
            .execute()
        ).data or []

        profile_map = {
            row["id"]: row
            for row in profiles
        }

    for row in staff_rows:
        row["profile"] = profile_map.get(
            row["user_id"]
        )

    return {
        "success": True,
        "data": staff_rows,
    }


@router.get("/staff/{staff_id}")
def staff_detail(
    staff_id: str,
    context=Depends(
        require_permission("staff.view")
    ),
):
    staff = staff_or_404(staff_id)

    profile_result = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,"
            "whatsapp_number,role,is_active"
        )
        .eq("id", staff["user_id"])
        .limit(1)
        .execute()
    )

    permission_rows = (
        supabase.table("staff_permissions")
        .select(
            "id,permission_id,"
            "permissions(code,name,module)"
        )
        .eq("staff_id", staff_id)
        .execute()
    ).data or []

    assignments = (
        supabase.table("work_assignments")
        .select("*")
        .eq("assigned_to", staff_id)
        .order("created_at", desc=True)
        .limit(50)
        .execute()
    ).data or []

    return {
        "success": True,
        "data": {
            "staff": staff,
            "profile": (
                profile_result.data[0]
                if profile_result.data
                else None
            ),
            "permissions": permission_rows,
            "assignments": assignments,
        },
    }


@router.patch("/staff/{staff_id}")
def update_staff(
    staff_id: str,
    payload: StaffUpdateRequest,
    context=Depends(
        require_permission("staff.manage")
    ),
):
    staff_or_404(staff_id)

    values = payload.model_dump(
        exclude_unset=True
    )

    allowed_statuses = {
        "active",
        "inactive",
        "suspended",
        "terminated",
    }

    if (
        "employment_status" in values
        and values["employment_status"]
        not in allowed_statuses
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid employment status.",
        )

    values["updated_at"] = now_iso()

    result = (
        supabase.table("staff_profiles")
        .update(values)
        .eq("id", staff_id)
        .execute()
    )

    audit(
        context,
        "staff_updated",
        "staff",
        "staff",
        staff_id,
        "Staff profile updated.",
    )

    return {
        "success": True,
        "message": "Staff profile updated.",
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }


# ============================================================
# STAFF PERMISSION MANAGEMENT
# Super Admin only for now.
# ============================================================

@router.put("/staff/{staff_id}/permissions")
def replace_staff_permissions(
    staff_id: str,
    payload: PermissionUpdateRequest,
    admin=Depends(get_current_super_admin),
):
    staff_or_404(staff_id)

    requested = list(
        dict.fromkeys(payload.permission_codes)
    )

    permission_rows = (
        supabase.table("permissions")
        .select("id,code")
        .in_("code", requested)
        .execute()
    ).data or [] if requested else []

    found_codes = {
        row["code"]
        for row in permission_rows
    }

    missing = set(requested) - found_codes

    if missing:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unknown permissions: "
                + ", ".join(sorted(missing))
            ),
        )

    (
        supabase.table("staff_permissions")
        .delete()
        .eq("staff_id", staff_id)
        .execute()
    )

    if permission_rows:
        rows = [
            {
                "staff_id": staff_id,
                "permission_id": row["id"],
                "granted_by": (
                    admin["profile"]["id"]
                    if admin.get("profile")
                    else None
                ),
            }
            for row in permission_rows
        ]

        (
            supabase.table("staff_permissions")
            .insert(rows)
            .execute()
        )

    return {
        "success": True,
        "message": "Staff permissions updated.",
        "data": requested,
    }


# ============================================================
# WORK ASSIGNMENTS
# ============================================================

@router.get("/assignments")
def assignments(
    status: str | None = None,
    context=Depends(get_staff_context),
):
    profile = context["profile"]
    staff = context.get("staff")

    if profile.get("role") in {
        "admin",
        "super_admin",
    }:
        query = (
            supabase.table("work_assignments")
            .select("*")
            .order("created_at", desc=True)
        )

    else:
        permissions = context.get(
            "permissions",
            [],
        )

        if "assignments.manage" in permissions:
            query = (
                supabase.table("work_assignments")
                .select("*")
                .order("created_at", desc=True)
            )

        elif "assignments.self" in permissions:
            query = (
                supabase.table("work_assignments")
                .select("*")
                .eq("assigned_to", staff["id"])
                .order("created_at", desc=True)
            )

        else:
            raise HTTPException(
                status_code=403,
                detail=(
                    "Assignment permission required."
                ),
            )

    if status:
        query = query.eq("status", status)

    return {
        "success": True,
        "data": query.execute().data or [],
    }


@router.post("/assignments")
def create_assignment(
    payload: AssignmentCreateRequest,
    context=Depends(
        require_permission("assignments.manage")
    ),
):
    if payload.assigned_to:
        staff_or_404(payload.assigned_to)

    row = payload.model_dump()

    row["assigned_by"] = actor_profile_id(
        context
    )

    row["status"] = (
        "assigned"
        if payload.assigned_to
        else "new"
    )

    result = (
        supabase.table("work_assignments")
        .insert(row)
        .execute()
    )

    created = (
        result.data[0]
        if result.data
        else None
    )

    audit(
        context,
        "assignment_created",
        "assignments",
        "work_assignment",
        created.get("id") if created else None,
        payload.title,
    )

    return {
        "success": True,
        "message": "Work assignment created.",
        "data": created,
    }


@router.patch("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: str,
    payload: AssignmentUpdateRequest,
    context=Depends(get_staff_context),
):
    existing = assignment_or_404(
        assignment_id
    )

    profile = context["profile"]
    staff = context.get("staff")
    permissions = context.get(
        "permissions",
        [],
    )

    manager = (
        profile.get("role")
        in {"admin", "super_admin"}
        or "assignments.manage" in permissions
    )

    own_assignment = (
        staff
        and existing.get("assigned_to")
        == staff.get("id")
        and "assignments.self" in permissions
    )

    if not manager and not own_assignment:
        raise HTTPException(
            status_code=403,
            detail=(
                "You cannot update this assignment."
            ),
        )

    values = payload.model_dump(
        exclude_unset=True
    )

    if not manager:
        values.pop("assigned_to", None)
        values.pop("priority", None)
        values.pop("due_at", None)

    allowed_statuses = {
        "new",
        "assigned",
        "accepted",
        "in_progress",
        "waiting",
        "completed",
        "cancelled",
    }

    if (
        "status" in values
        and values["status"]
        not in allowed_statuses
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid assignment status.",
        )

    if values.get("status") == "accepted":
        values["accepted_at"] = now_iso()

    if values.get("status") == "in_progress":
        values["started_at"] = now_iso()

    if values.get("status") == "completed":
        values["completed_at"] = now_iso()

    if values.get("status") == "cancelled":
        values["cancelled_at"] = now_iso()

    values["updated_at"] = now_iso()

    result = (
        supabase.table("work_assignments")
        .update(values)
        .eq("id", assignment_id)
        .execute()
    )

    audit(
        context,
        "assignment_updated",
        "assignments",
        "work_assignment",
        assignment_id,
        "Assignment updated.",
        {"status": values.get("status")},
    )

    return {
        "success": True,
        "message": "Assignment updated.",
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }


# ============================================================
# CALL MANAGEMENT
# ============================================================

@router.get("/calls")
def calls(
    context=Depends(
        require_permission("calls.manage")
    ),
):
    query = (
        supabase.table("call_logs")
        .select("*")
        .order("created_at", desc=True)
    )

    staff = context.get("staff")

    if (
        staff
        and "assignments.manage"
        not in context.get("permissions", [])
    ):
        query = query.eq(
            "staff_id",
            staff["id"],
        )

    return {
        "success": True,
        "data": query.execute().data or [],
    }


@router.post("/calls")
def create_call_log(
    payload: CallLogRequest,
    context=Depends(
        require_permission("calls.manage")
    ),
):
    staff_id = actor_staff_id(context)

    if not staff_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "Assign the call to a staff "
                "profile before recording it."
            ),
        )

    row = payload.model_dump()
    row["staff_id"] = staff_id

    result = (
        supabase.table("call_logs")
        .insert(row)
        .execute()
    )

    created = (
        result.data[0]
        if result.data
        else None
    )

    audit(
        context,
        "call_recorded",
        "calls",
        "call_log",
        created.get("id") if created else None,
        payload.purpose,
    )

    return {
        "success": True,
        "message": "Call recorded.",
        "data": created,
    }


# ============================================================
# SITE VISITS
# ============================================================

@router.get("/site-visits")
def site_visits(
    context=Depends(
        require_permission("site_visits.manage")
    ),
):
    query = (
        supabase.table("site_visits")
        .select("*")
        .order("scheduled_at", desc=False)
    )

    staff = context.get("staff")

    if (
        staff
        and "assignments.manage"
        not in context.get("permissions", [])
    ):
        query = query.eq(
            "assigned_staff_id",
            staff["id"],
        )

    return {
        "success": True,
        "data": query.execute().data or [],
    }


@router.post("/site-visits")
def create_site_visit(
    payload: SiteVisitCreateRequest,
    context=Depends(
        require_permission("site_visits.manage")
    ),
):
    row = payload.model_dump()

    row["created_by"] = actor_profile_id(
        context
    )

    if (
        not row.get("assigned_staff_id")
        and actor_staff_id(context)
    ):
        row["assigned_staff_id"] = (
            actor_staff_id(context)
        )

    result = (
        supabase.table("site_visits")
        .insert(row)
        .execute()
    )

    created = (
        result.data[0]
        if result.data
        else None
    )

    audit(
        context,
        "site_visit_created",
        "site_visits",
        "site_visit",
        created.get("id") if created else None,
        "Site visit created.",
    )

    return {
        "success": True,
        "message": "Site visit created.",
        "data": created,
    }


@router.patch("/site-visits/{visit_id}")
def update_site_visit(
    visit_id: str,
    payload: SiteVisitUpdateRequest,
    context=Depends(
        require_permission("site_visits.manage")
    ),
):
    existing = (
        supabase.table("site_visits")
        .select("*")
        .eq("id", visit_id)
        .limit(1)
        .execute()
    )

    if not existing.data:
        raise HTTPException(
            status_code=404,
            detail="Site visit not found.",
        )

    values = payload.model_dump(
        exclude_unset=True
    )

    allowed_statuses = {
        "scheduled",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
        "rescheduled",
        "no_show",
    }

    if (
        "status" in values
        and values["status"]
        not in allowed_statuses
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid site visit status.",
        )

    if values.get("status") == "in_progress":
        values["started_at"] = now_iso()

    if values.get("status") == "completed":
        values["completed_at"] = now_iso()

    if values.get("status") == "cancelled":
        values["cancelled_at"] = now_iso()

    values["updated_at"] = now_iso()

    result = (
        supabase.table("site_visits")
        .update(values)
        .eq("id", visit_id)
        .execute()
    )

    audit(
        context,
        "site_visit_updated",
        "site_visits",
        "site_visit",
        visit_id,
        "Site visit updated.",
        {"status": values.get("status")},
    )

    return {
        "success": True,
        "message": "Site visit updated.",
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }


# ============================================================
# CUSTOMER / SUPPLIER COORDINATION
# ============================================================

@router.get("/coordination")
def coordination_logs(
    context=Depends(
        require_permission("coordination.manage")
    ),
):
    query = (
        supabase.table("coordination_logs")
        .select("*")
        .order("created_at", desc=True)
    )

    staff = context.get("staff")

    if (
        staff
        and "assignments.manage"
        not in context.get("permissions", [])
    ):
        query = query.eq(
            "staff_id",
            staff["id"],
        )

    return {
        "success": True,
        "data": query.execute().data or [],
    }


@router.post("/coordination")
def create_coordination(
    payload: CoordinationCreateRequest,
    context=Depends(
        require_permission("coordination.manage")
    ),
):
    staff_id = actor_staff_id(context)

    if not staff_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "A staff profile is required "
                "to record coordination."
            ),
        )

    row = payload.model_dump()
    row["staff_id"] = staff_id

    result = (
        supabase.table("coordination_logs")
        .insert(row)
        .execute()
    )

    created = (
        result.data[0]
        if result.data
        else None
    )

    audit(
        context,
        "coordination_recorded",
        "coordination",
        "coordination_log",
        created.get("id") if created else None,
        "Customer/supplier coordination recorded.",
    )

    return {
        "success": True,
        "message": "Coordination recorded.",
        "data": created,
    }


# ============================================================
# AUDIT LOG
# ============================================================

@router.get("/audit")
def activity_log(
    context=Depends(
        require_permission("audit.view")
    ),
):
    rows = (
        supabase.table("staff_activity_logs")
        .select("*")
        .order("created_at", desc=True)
        .limit(500)
        .execute()
    ).data or []

    return {
        "success": True,
        "data": rows,
    }


# ============================================================
# OPERATIONS DASHBOARD
# ============================================================

@router.get("/dashboard")
def operations_dashboard(
    context=Depends(get_staff_context),
):
    profile = context["profile"]
    staff = context.get("staff")

    assignments_query = (
        supabase.table("work_assignments")
        .select("*")
    )

    visits_query = (
        supabase.table("site_visits")
        .select("*")
    )

    if (
        profile.get("role") == "staff"
        and staff
        and "assignments.manage"
        not in context.get("permissions", [])
    ):
        assignments_query = (
            assignments_query.eq(
                "assigned_to",
                staff["id"],
            )
        )

        visits_query = (
            visits_query.eq(
                "assigned_staff_id",
                staff["id"],
            )
        )

    assignments = (
        assignments_query.execute().data or []
    )

    visits = visits_query.execute().data or []

    return {
        "success": True,
        "data": {
            "assignments": {
                "total": len(assignments),
                "new": sum(
                    1
                    for row in assignments
                    if row.get("status") == "new"
                ),
                "assigned": sum(
                    1
                    for row in assignments
                    if row.get("status")
                    == "assigned"
                ),
                "in_progress": sum(
                    1
                    for row in assignments
                    if row.get("status")
                    == "in_progress"
                ),
                "waiting": sum(
                    1
                    for row in assignments
                    if row.get("status")
                    == "waiting"
                ),
                "completed": sum(
                    1
                    for row in assignments
                    if row.get("status")
                    == "completed"
                ),
            },
            "site_visits": {
                "total": len(visits),
                "scheduled": sum(
                    1
                    for row in visits
                    if row.get("status")
                    in {"scheduled", "confirmed"}
                ),
                "completed": sum(
                    1
                    for row in visits
                    if row.get("status")
                    == "completed"
                ),
            },
        },
    }


# ============================================================
# SUPER ADMIN - CREATE STAFF ACCOUNT / INVITATION
# ============================================================

class StaffOnboardingProfileRequest(BaseModel):
    """
    Draft staff-onboarding information.

    Individual onboarding stages may be saved before the
    complete employee profile has been filled in.

    Strict completeness is enforced by the final
    /staff/onboarding/submit endpoint.
    """

    legal_first_name: str | None = Field(
        default=None,
        max_length=100,
    )
    legal_middle_name: str | None = Field(
        default=None,
        max_length=100,
    )
    legal_last_name: str | None = Field(
        default=None,
        max_length=100,
    )

    date_of_birth: str | None = None
    nationality: str | None = Field(
        default=None,
        max_length=100,
    )
    nin: str | None = Field(
        default=None,
        max_length=100,
    )

    primary_phone: str | None = Field(
        default=None,
        max_length=50,
    )
    alternative_phone: str | None = Field(
        default=None,
        max_length=50,
    )
    whatsapp_number: str | None = Field(
        default=None,
        max_length=50,
    )

    residential_address: str | None = Field(
        default=None,
        max_length=500,
    )
    district: str | None = Field(
        default=None,
        max_length=100,
    )

    emergency_contact_name: str | None = Field(
        default=None,
        max_length=200,
    )
    emergency_contact_relationship: str | None = Field(
        default=None,
        max_length=100,
    )
    emergency_contact_phone: str | None = Field(
        default=None,
        max_length=50,
    )

    next_of_kin_name: str | None = Field(
        default=None,
        max_length=200,
    )
    next_of_kin_relationship: str | None = Field(
        default=None,
        max_length=100,
    )
    next_of_kin_phone: str | None = Field(
        default=None,
        max_length=50,
    )

    declaration_accepted: bool = False


class StaffOnboardingReviewRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=5000)


class StaffCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: str

    phone: str | None = None
    whatsapp_number: str | None = None

    job_title: str
    department: str | None = None

    work_phone: str | None = None
    work_email: str | None = None

    hire_date: str | None = None
    notes: str | None = None

    permission_codes: list[str] = Field(
        default_factory=list
    )


@router.post("/staff/create", status_code=201)
def create_staff_account(
    payload: StaffCreateRequest,
    admin=Depends(get_current_super_admin),
):
    """
    Create an internal Afro Trust staff invitation.

    Staff accounts cannot self-register.

    The Super Admin creates the employee record and chooses
    permissions. Supabase sends the employee an invitation email.

    The employee must accept the invitation and establish their
    own credentials before using the Operations system.
    """

    email = payload.email.strip().lower()

    if not email or "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="A valid staff email address is required.",
        )

    # --------------------------------------------------------
    # Validate permissions BEFORE creating Auth account
    # --------------------------------------------------------

    requested_codes = list(
        dict.fromkeys(payload.permission_codes)
    )

    permission_rows = []

    if requested_codes:
        permission_rows = (
            supabase.table("permissions")
            .select("id,code")
            .in_("code", requested_codes)
            .execute()
        ).data or []

        found_codes = {
            row["code"]
            for row in permission_rows
        }

        missing = set(requested_codes) - found_codes

        if missing:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Unknown permissions: "
                    + ", ".join(sorted(missing))
                ),
            )

    # --------------------------------------------------------
    # Send Supabase staff invitation
    # --------------------------------------------------------

    try:
        auth_result = (
            supabase.auth.admin.invite_user_by_email(
                email,
                {
                    "data": {
                        "full_name":
                            payload.full_name.strip(),
                        "phone": payload.phone,
                        "whatsapp_number": (
                            payload.whatsapp_number
                            or payload.phone
                        ),
                        "role": "staff",
                    },
                    "redirect_to":
                        "http://127.0.0.1:5173/staff/setup",
                },
            )
        )

    except Exception as exc:
        print(
            "[STAFF INVITATION ERROR] "
            f"{type(exc).__name__}: {exc}"
        )

        raise HTTPException(
            status_code=400,
            detail=(
                "Staff invitation could not be sent. "
                "Check that the email is valid and is not "
                "already registered."
            ),
        )

    auth_user = getattr(
        auth_result,
        "user",
        None,
    )

    if not auth_user:
        raise HTTPException(
            status_code=500,
            detail=(
                "Supabase did not return the invited "
                "staff account."
            ),
        )

    user_id = str(auth_user.id)

    try:
        # ----------------------------------------------------
        # Application profile
        # ----------------------------------------------------

        profile_data = {
            "id": user_id,
            "full_name":
                payload.full_name.strip(),
            "phone": payload.phone,
            "whatsapp_number": (
                payload.whatsapp_number
                or payload.phone
            ),
            "role": "staff",

            # The employee cannot use Operations until
            # onboarding is completed.
            "is_active": False,
        }

        (
            supabase.table("profiles")
            .upsert(
                profile_data,
                on_conflict="id",
            )
            .execute()
        )

        # ----------------------------------------------------
        # Staff profile
        # ----------------------------------------------------

        staff_data = {
            "user_id": user_id,

            # employee_number intentionally omitted.
            # PostgreSQL generates ATI-STF-YYYY-NNNN.
            "job_title":
                payload.job_title.strip(),
            "department":
                payload.department,
            "employment_status": "inactive",
            "onboarding_status": "invited",
            "invitation_sent_at": now_iso(),
            "work_phone":
                payload.work_phone,
            "work_email": (
                payload.work_email
                or email
            ),
            "hire_date":
                payload.hire_date,
            "notes":
                payload.notes,
            "created_by":
                admin["profile"]["id"],
        }

        staff_result = (
            supabase.table("staff_profiles")
            .insert(staff_data)
            .execute()
        )

        if not staff_result.data:
            raise RuntimeError(
                "Staff profile was not created."
            )

        staff = staff_result.data[0]

        # ----------------------------------------------------
        # Initial permissions
        # ----------------------------------------------------

        if permission_rows:
            grants = [
                {
                    "staff_id": staff["id"],
                    "permission_id":
                        permission["id"],
                    "granted_by":
                        admin["profile"]["id"],
                }
                for permission in permission_rows
            ]

            (
                supabase.table("staff_permissions")
                .insert(grants)
                .execute()
            )

        # ----------------------------------------------------
        # Audit
        # ----------------------------------------------------

        (
            supabase.table("staff_activity_logs")
            .insert(
                {
                    "actor_user_id":
                        admin["profile"]["id"],
                    "staff_id":
                        staff["id"],
                    "action":
                        "staff_invited",
                    "module":
                        "staff",
                    "entity_type":
                        "staff_profile",
                    "entity_id":
                        staff["id"],
                    "description": (
                        "Staff invitation created by "
                        "Super Admin."
                    ),
                    "metadata": {
                        "job_title":
                            payload.job_title,
                        "department":
                            payload.department,
                        "permissions":
                            requested_codes,
                        "email":
                            email,
                    },
                }
            )
            .execute()
        )

        return {
            "success": True,
            "message": (
                "Staff invitation sent successfully. "
                "The employee must complete email "
                "verification before using Operations."
            ),
            "data": {
                "user_id": user_id,
                "staff": staff,
                "permissions":
                    requested_codes,
                "email": email,
                "onboarding_status":
                    "invited",
            },
        }

    except Exception as exc:

        # ----------------------------------------------------
        # Roll back incomplete account
        # ----------------------------------------------------

        try:
            supabase.auth.admin.delete_user(
                user_id
            )
        except Exception:
            pass

        print(
            "[STAFF SETUP ERROR] "
            f"{type(exc).__name__}: {exc}"
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "The staff invitation was created, but "
                "the internal employee profile could not "
                "be completed."
            ),
        )



# ============================================================
# STAFF INVITATION ONBOARDING
# ============================================================

@router.post("/staff/complete-onboarding")
def complete_staff_onboarding(
    user=Depends(get_current_user),
):
    """
    Called after an invited employee establishes their password.

    V2 DOES NOT activate the employee.

    It only moves the account into profile completion.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=403,
            detail=(
                "Your staff email address has not been verified. "
                "Open the Afro Trust invitation email and complete "
                "email verification before continuing."
            ),
        )

    profile_result = (
        supabase.table("profiles")
        .select("id,full_name,role,is_active,avatar_url")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if not profile_result.data:
        raise HTTPException(
            status_code=404,
            detail="Employee profile was not found.",
        )

    profile = profile_result.data[0]

    if profile.get("role") != "staff":
        raise HTTPException(
            status_code=403,
            detail="This invitation does not belong to a staff account.",
        )

    staff_result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not staff_result.data:
        raise HTTPException(
            status_code=404,
            detail="Internal employee record was not found.",
        )

    staff = staff_result.data[0]

    if staff.get("employment_status") in {
        "suspended",
        "terminated",
    }:
        raise HTTPException(
            status_code=403,
            detail=(
                "This employee account cannot continue onboarding. "
                "Contact Afro Trust administration."
            ),
        )

    current = staff.get("onboarding_status") or "invited"

    # Never move an already submitted/approved account backwards.
    if current == "invited":
        result = (
            supabase.table("staff_profiles")
            .update({
                "onboarding_status": "profile_incomplete",
                "onboarding_started_at": now_iso(),
                "updated_at": now_iso(),
            })
            .eq("id", staff["id"])
            .execute()
        )

        if result.data:
            staff = result.data[0]

        try:
            (
                supabase.table("staff_onboarding_history")
                .insert({
                    "staff_id": staff["id"],
                    "actor_user_id": user_id,
                    "action": "password_created",
                    "previous_status": "invited",
                    "new_status": "profile_incomplete",
                    "notes": (
                        "Employee accepted invitation and "
                        "started secure onboarding."
                    ),
                })
                .execute()
            )
        except Exception:
            pass

    return {
        "success": True,
        "message": (
            "Account credentials established. "
            "Complete your employee profile."
        ),
        "data": {
            "profile": profile,
            "staff": staff,
            "next_step": (
                "complete_profile"
                if staff.get("onboarding_status")
                == "profile_incomplete"
                else staff.get("onboarding_status")
            ),
        },
    }


@router.get("/staff/onboarding/me")
def staff_onboarding_me(
    user=Depends(get_current_user),
):
    """
    Onboarding-specific identity endpoint.

    It deliberately works while the staff account is inactive.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)
    email_confirmed = staff_email_is_confirmed(auth_user)

    profile_result = (
        supabase.table("profiles")
        .select(
            "id,full_name,phone,whatsapp_number,"
            "role,is_active,avatar_url"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if not profile_result.data:
        raise HTTPException(
            status_code=404,
            detail="Employee profile was not found.",
        )

    profile = profile_result.data[0]

    if profile.get("role") != "staff":
        raise HTTPException(
            status_code=403,
            detail="Staff onboarding access required.",
        )

    staff_result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not staff_result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff record was not found.",
        )

    staff = staff_result.data[0]

    private_result = (
        supabase.table("staff_private_details")
        .select(
            "legal_first_name,legal_middle_name,"
            "legal_last_name,date_of_birth,nationality,"
            "residential_address,district,"
            "emergency_contact_name,"
            "emergency_contact_relationship,"
            "emergency_contact_phone,"
            "next_of_kin_name,"
            "next_of_kin_relationship,"
            "next_of_kin_phone,"
            "alternative_phone,identity_verified"
        )
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    private_data = (
        private_result.data[0]
        if private_result.data
        else None
    )

    # Never return the full NIN from this ordinary endpoint.
    nin_result = (
        supabase.table("staff_private_details")
        .select("nin")
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    masked_nin = None

    if nin_result.data:
        nin = nin_result.data[0].get("nin")

        if nin:
            if len(nin) > 4:
                masked_nin = (
                    nin[:2]
                    + "*" * max(len(nin) - 4, 1)
                    + nin[-2:]
                )
            else:
                masked_nin = "*" * len(nin)

    if private_data is not None:
        private_data["nin_masked"] = masked_nin

    return {
        "success": True,
        "data": {
            "profile": profile,
            "staff": staff,
            "private_details": private_data,
            "email": getattr(auth_user, "email", None),
            "email_confirmed": email_confirmed,
            "email_confirmed_at": (
                str(
                    getattr(
                        auth_user,
                        "email_confirmed_at",
                        None,
                    )
                )
                if getattr(
                    auth_user,
                    "email_confirmed_at",
                    None,
                )
                else None
            ),
        },
    }


@router.put("/staff/onboarding/profile")
def submit_staff_onboarding_profile(
    payload: StaffOnboardingProfileRequest,
    user=Depends(get_current_user),
):
    """
    Employee submits compulsory private onboarding information.

    Submission DOES NOT activate the employee.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=403,
            detail=(
                "Email verification is required before "
                "submitting your employee profile."
            ),
        )

    profile_result = (
        supabase.table("profiles")
        .select("id,role,is_active")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    if not profile_result.data:
        raise HTTPException(
            status_code=404,
            detail="Employee profile was not found.",
        )

    profile = profile_result.data[0]

    if profile.get("role") != "staff":
        raise HTTPException(
            status_code=403,
            detail="Staff onboarding access required.",
        )

    staff_result = (
        supabase.table("staff_profiles")
        .select("*")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not staff_result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff record was not found.",
        )

    staff = staff_result.data[0]

    if staff.get("employment_status") in {
        "suspended",
        "terminated",
    }:
        raise HTTPException(
            status_code=403,
            detail="This employee account cannot be onboarded.",
        )

    if staff.get("onboarding_status") == "active":
        raise HTTPException(
            status_code=409,
            detail="Staff onboarding is already complete.",
        )

    # Declaration acceptance is required only at final
    # onboarding submission, not while saving a draft.

    # Validate DOB only when the employee has entered it.
    if payload.date_of_birth:
        try:
            datetime.strptime(
                payload.date_of_birth,
                "%Y-%m-%d",
            )
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Date of birth must use YYYY-MM-DD.",
            )

    nin = (
        payload.nin.strip().upper()
        if payload.nin
        else None
    )

    if nin:
        existing_nin = (
            supabase.table("staff_private_details")
            .select("staff_id")
            .eq("nin", nin)
            .execute()
        ).data or []

        for row in existing_nin:
            if row.get("staff_id") != staff["id"]:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "This National Identification Number "
                        "is already associated with another "
                        "employee record."
                    ),
                )

    # --------------------------------------------------------
    # SAFE PARTIAL DRAFT PERSISTENCE
    # --------------------------------------------------------
    # Each onboarding stage sends the complete frontend form.
    # Fields belonging to later stages may still be blank.
    #
    # Blank draft values must therefore NEVER erase information
    # that was saved during an earlier onboarding stage.

    def clean_optional(value):
        if value is None:
            return None

        if isinstance(value, str):
            value = value.strip()
            return value if value else None

        return value

    private_updates = {}

    candidate_private_values = {
        "legal_first_name":
            clean_optional(payload.legal_first_name),

        "legal_middle_name":
            clean_optional(payload.legal_middle_name),

        "legal_last_name":
            clean_optional(payload.legal_last_name),

        "date_of_birth":
            clean_optional(payload.date_of_birth),

        "nationality":
            clean_optional(payload.nationality),

        "nin": nin,

        "residential_address":
            clean_optional(payload.residential_address),

        "district":
            clean_optional(payload.district),

        "emergency_contact_name":
            clean_optional(
                payload.emergency_contact_name
            ),

        "emergency_contact_relationship":
            clean_optional(
                payload.emergency_contact_relationship
            ),

        "emergency_contact_phone":
            clean_optional(
                payload.emergency_contact_phone
            ),

        "next_of_kin_name":
            clean_optional(payload.next_of_kin_name),

        "next_of_kin_relationship":
            clean_optional(
                payload.next_of_kin_relationship
            ),

        "next_of_kin_phone":
            clean_optional(payload.next_of_kin_phone),

        "alternative_phone":
            clean_optional(payload.alternative_phone),
    }

    # During onboarding, blank fields are ignored instead of
    # replacing previously saved information with NULL/empty.
    for field, value in candidate_private_values.items():
        if value is not None:
            private_updates[field] = value

    existing_private_result = (
        supabase.table("staff_private_details")
        .select("id,staff_id")
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    if existing_private_result.data:
        if private_updates:
            private_updates["updated_at"] = now_iso()

            (
                supabase.table("staff_private_details")
                .update(private_updates)
                .eq("staff_id", staff["id"])
                .execute()
            )
    else:
        if private_updates:
            private_insert = {
                "staff_id": staff["id"],
                **private_updates,
                "updated_at": now_iso(),
            }

            (
                supabase.table("staff_private_details")
                .insert(private_insert)
                .execute()
            )

    # --------------------------------------------------------
    # SAFE PARTIAL PUBLIC PROFILE UPDATE
    # --------------------------------------------------------
    # Draft onboarding stages must not erase previously saved
    # profile values simply because another stage sends blanks.

    profile_updates = {}

    first_name = clean_optional(
        payload.legal_first_name
    )

    middle_name = clean_optional(
        payload.legal_middle_name
    )

    last_name = clean_optional(
        payload.legal_last_name
    )

    primary_phone = clean_optional(
        payload.primary_phone
    )

    whatsapp_number = clean_optional(
        payload.whatsapp_number
    )

    # Only update the public full name when both compulsory
    # legal name components are available in this request.
    if first_name and last_name:
        name_parts = [
            first_name,
            middle_name,
            last_name,
        ]

        profile_updates["full_name"] = " ".join(
            part for part in name_parts if part
        )

    if primary_phone:
        profile_updates["phone"] = primary_phone

    if whatsapp_number:
        profile_updates["whatsapp_number"] = (
            whatsapp_number
        )
    elif primary_phone:
        # Use the primary phone as WhatsApp only when a
        # WhatsApp number has not separately been supplied.
        profile_updates["whatsapp_number"] = (
            primary_phone
        )

    if profile_updates:
        (
            supabase.table("profiles")
            .update(profile_updates)
            .eq("id", user_id)
            .execute()
        )

    # --------------------------------------------------------
    # DECLARATION
    # --------------------------------------------------------
    # Saving a draft is not the same as accepting the legal
    # declaration. Record acceptance only when the employee
    # explicitly submits declaration_accepted=True.

    if payload.declaration_accepted:
        (
            supabase.table("staff_declarations")
            .upsert(
                {
                    "staff_id": staff["id"],
                    "declaration_type":
                        "employee_information_declaration",
                    "version": "1.0",
                    "accepted": True,
                    "accepted_at": now_iso(),
                },
                on_conflict=(
                    "staff_id,"
                    "declaration_type,"
                    "version"
                ),
            )
            .execute()
        )

    previous_status = (
        staff.get("onboarding_status")
        or "profile_incomplete"
    )

    # Saving personal details is NOT final submission.
    # Employee must still upload compulsory media/documents
    # and explicitly submit the completed application.
    next_status = (
        "profile_incomplete"
        if previous_status in {
            "invited",
            "profile_incomplete",
            "rejected",
        }
        else previous_status
    )

    staff_update = (
        supabase.table("staff_profiles")
        .update({
            "onboarding_status": next_status,
            "updated_at": now_iso(),
        })
        .eq("id", staff["id"])
        .execute()
    )

    try:
        (
            supabase.table("staff_onboarding_history")
            .insert({
                "staff_id": staff["id"],
                "actor_user_id": user_id,
                "action": "profile_saved",
                "previous_status": previous_status,
                "new_status": next_status,
                "notes": (
                    "Employee saved onboarding "
                    "profile information."
                ),
            })
            .execute()
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": (
            "Employee profile saved. Complete all "
            "required onboarding items before submission."
        ),
        "data": (
            staff_update.data[0]
            if staff_update.data
            else None
        ),
    }


@router.post("/staff/onboarding/submit")
def submit_staff_onboarding_for_approval(
    user=Depends(get_current_user),
):
    """
    Final employee submission.

    This endpoint performs the compulsory completeness
    checks before management is allowed to review the employee.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=403,
            detail=(
                "Email verification must be completed "
                "before onboarding can be submitted."
            ),
        )

    staff = onboarding_staff_for_user(user_id)

    if staff.get("employment_status") in {
        "suspended",
        "terminated",
    }:
        raise HTTPException(
            status_code=403,
            detail=(
                "This employee account cannot submit onboarding."
            ),
        )

    if staff.get("onboarding_status") == "active":
        raise HTTPException(
            status_code=409,
            detail="Staff onboarding is already complete.",
        )

    if staff.get("onboarding_status") == "pending_approval":
        return {
            "success": True,
            "message": (
                "Your onboarding application is already "
                "awaiting management approval."
            ),
            "data": staff,
        }

    profile_result = (
        supabase.table("profiles")
        .select(
            "full_name,phone,whatsapp_number,avatar_url"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    profile = (
        profile_result.data[0]
        if profile_result.data
        else {}
    )

    private_result = (
        supabase.table("staff_private_details")
        .select("*")
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    private = (
        private_result.data[0]
        if private_result.data
        else {}
    )

    documents_result = (
        supabase.table("staff_documents")
        .select("document_type")
        .eq("staff_id", staff["id"])
        .execute()
    )

    document_types = {
        row.get("document_type")
        for row in (documents_result.data or [])
    }

    required_private_fields = [
        "legal_first_name",
        "legal_last_name",
        "date_of_birth",
        "nationality",
        "nin",
        "residential_address",
        "emergency_contact_name",
        "emergency_contact_relationship",
        "emergency_contact_phone",
        "next_of_kin_name",
        "next_of_kin_relationship",
        "next_of_kin_phone",
    ]

    missing = []

    if not profile.get("avatar_url"):
        missing.append("profile_photo")

    if not profile.get("phone"):
        missing.append("primary_phone")

    for field in required_private_fields:
        if not private.get(field):
            missing.append(field)

    if "national_id_front" not in document_types:
        missing.append("national_id_front")

    if "national_id_back" not in document_types:
        missing.append("national_id_back")

    declaration_result = (
        supabase.table("staff_declarations")
        .select("id,accepted")
        .eq("staff_id", staff["id"])
        .eq(
            "declaration_type",
            "employee_information_declaration",
        )
        .eq("version", "1.0")
        .limit(1)
        .execute()
    )

    declaration_ok = bool(
        declaration_result.data
        and declaration_result.data[0].get("accepted")
    )

    if not declaration_ok:
        missing.append("employee_declaration")

    if missing:
        raise HTTPException(
            status_code=409,
            detail={
                "message": (
                    "Complete all compulsory onboarding "
                    "requirements before submission."
                ),
                "missing": missing,
            },
        )

    previous_status = (
        staff.get("onboarding_status")
        or "profile_incomplete"
    )

    result = (
        supabase.table("staff_profiles")
        .update({
            "onboarding_status": "pending_approval",
            "profile_submitted_at": now_iso(),
            "updated_at": now_iso(),
        })
        .eq("id", staff["id"])
        .execute()
    )

    try:
        (
            supabase.table("staff_onboarding_history")
            .insert({
                "staff_id": staff["id"],
                "actor_user_id": user_id,
                "action": "onboarding_submitted",
                "previous_status": previous_status,
                "new_status": "pending_approval",
                "notes": (
                    "Employee completed all compulsory "
                    "onboarding requirements and submitted "
                    "for management approval."
                ),
            })
            .execute()
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": (
            "Your employee onboarding application has "
            "been submitted to Afro Trust management."
        ),
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }



@router.post("/staff/{staff_id}/approve-onboarding")
def approve_staff_onboarding(
    staff_id: str,
    payload: StaffOnboardingReviewRequest,
    admin=Depends(get_current_super_admin),
):
    """
    Super Admin performs the final employee activation.
    """

    staff = staff_or_404(staff_id)

    if staff.get("onboarding_status") != "pending_approval":
        raise HTTPException(
            status_code=409,
            detail=(
                "Only an employee onboarding application "
                "that is pending management approval can "
                "be activated."
            ),
        )

    private_result = (
        supabase.table("staff_private_details")
        .select("id,nin")
        .eq("staff_id", staff_id)
        .limit(1)
        .execute()
    )

    if not private_result.data:
        raise HTTPException(
            status_code=409,
            detail=(
                "The employee's compulsory private "
                "profile is incomplete."
            ),
        )

    # Required identity documents must be independently
    # verified by management before employee activation.
    document_result = (
        supabase.table("staff_documents")
        .select("document_type,verification_status")
        .eq("staff_id", staff_id)
        .execute()
    )

    document_status = {
        row.get("document_type"):
            row.get("verification_status")
        for row in (document_result.data or [])
    }

    required_verified_documents = {
        "national_id_front",
        "national_id_back",
    }

    unverified_documents = [
        document_type
        for document_type in required_verified_documents
        if document_status.get(document_type) != "verified"
    ]

    if unverified_documents:
        raise HTTPException(
            status_code=409,
            detail={
                "message": (
                    "Required identity documents must be "
                    "verified before staff activation."
                ),
                "documents": sorted(unverified_documents),
            },
        )

    user_id = staff["user_id"]

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=409,
            detail=(
                "This employee's email address has not been "
                "verified. The account cannot be activated."
            ),
        )

    (
        supabase.table("profiles")
        .update({
            "is_active": True,
        })
        .eq("id", user_id)
        .execute()
    )

    result = (
        supabase.table("staff_profiles")
        .update({
            "employment_status": "active",
            "onboarding_status": "active",
            "profile_approved_at": now_iso(),
            "profile_approved_by":
                admin["profile"]["id"],
            "onboarding_completed_at": now_iso(),
            "updated_at": now_iso(),
        })
        .eq("id", staff_id)
        .execute()
    )

    try:
        (
            supabase.table("staff_onboarding_history")
            .insert({
                "staff_id": staff_id,
                "actor_user_id":
                    admin["profile"]["id"],
                "action": "onboarding_approved",
                "previous_status":
                    staff.get("onboarding_status"),
                "new_status": "active",
                "notes": payload.notes,
            })
            .execute()
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": (
            "Staff onboarding approved. "
            "The employee may now access Operations."
        ),
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }


@router.post("/staff/{staff_id}/reject-onboarding")
def reject_staff_onboarding(
    staff_id: str,
    payload: StaffOnboardingReviewRequest,
    admin=Depends(get_current_super_admin),
):
    """
    Reject onboarding without deleting the employee account.
    """

    staff = staff_or_404(staff_id)

    (
        supabase.table("profiles")
        .update({
            "is_active": False,
        })
        .eq("id", staff["user_id"])
        .execute()
    )

    result = (
        supabase.table("staff_profiles")
        .update({
            "employment_status": "inactive",
            "onboarding_status": "rejected",
            "updated_at": now_iso(),
        })
        .eq("id", staff_id)
        .execute()
    )

    try:
        (
            supabase.table("staff_onboarding_history")
            .insert({
                "staff_id": staff_id,
                "actor_user_id":
                    admin["profile"]["id"],
                "action": "onboarding_rejected",
                "previous_status":
                    staff.get("onboarding_status"),
                "new_status": "rejected",
                "notes": payload.notes,
            })
            .execute()
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": (
            "Staff onboarding was rejected. "
            "The employee account remains inactive."
        ),
        "data": (
            result.data[0]
            if result.data
            else None
        ),
    }


# ============================================================
# STAFF ONBOARDING MEDIA
# ============================================================

@router.post(
    "/staff/onboarding/profile-image",
    status_code=201,
)
async def upload_staff_profile_image(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    """
    Upload or replace the employee's profile photograph.

    The bucket remains private. The database stores only
    the private storage path in profiles.avatar_url.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=403,
            detail="Verify your email before uploading a profile photo.",
        )

    staff = onboarding_staff_for_user(user_id)

    if staff.get("employment_status") in {
        "suspended",
        "terminated",
    }:
        raise HTTPException(
            status_code=403,
            detail="This employee account cannot upload files.",
        )

    content_type = file.content_type or ""

    if content_type not in STAFF_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WebP profile images are allowed.",
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded profile image is empty.",
        )

    if len(content) > STAFF_PROFILE_MAX_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Profile image must not exceed 5 MB.",
        )

    extension = safe_storage_extension(
        file.filename,
        content_type,
        STAFF_IMAGE_TYPES,
    )

    storage_path = (
        f"staff/{staff['id']}/profile/"
        f"{uuid4()}{extension}"
    )

    old_result = (
        supabase.table("profiles")
        .select("avatar_url")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    old_path = None

    if old_result.data:
        old_path = old_result.data[0].get(
            "avatar_url"
        )

    try:
        supabase.storage.from_(
            STAFF_PROFILE_BUCKET
        ).upload(
            path=storage_path,
            file=content,
            file_options={
                "content-type": content_type,
                "upsert": "false",
            },
        )

        result = (
            supabase.table("profiles")
            .update({
                "avatar_url": storage_path,
            })
            .eq("id", user_id)
            .execute()
        )

        if not result.data:
            try:
                supabase.storage.from_(
                    STAFF_PROFILE_BUCKET
                ).remove([storage_path])
            except Exception:
                pass

            raise HTTPException(
                status_code=500,
                detail="Profile photo metadata could not be saved.",
            )

        if (
            old_path
            and old_path != storage_path
            and not str(old_path).startswith("http")
        ):
            try:
                supabase.storage.from_(
                    STAFF_PROFILE_BUCKET
                ).remove([old_path])
            except Exception:
                pass

        signed_result = (
            supabase.storage
            .from_(STAFF_PROFILE_BUCKET)
            .create_signed_url(
                storage_path,
                3600,
            )
        )

        return {
            "success": True,
            "message": "Profile photo uploaded.",
            "data": {
                "storage_path": storage_path,
                "signed_url": extract_signed_url(
                    signed_result
                ),
            },
        }

    except HTTPException:
        raise

    except Exception as exc:
        try:
            supabase.storage.from_(
                STAFF_PROFILE_BUCKET
            ).remove([storage_path])
        except Exception:
            pass

        raise HTTPException(
            status_code=400,
            detail=f"Profile photo upload failed: {exc}",
        )


@router.get("/staff/onboarding/profile-image")
def get_staff_profile_image(
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    staff = onboarding_staff_for_user(user_id)

    result = (
        supabase.table("profiles")
        .select("avatar_url")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    storage_path = (
        result.data[0].get("avatar_url")
        if result.data
        else None
    )

    if not storage_path:
        return {
            "success": True,
            "data": None,
        }

    if str(storage_path).startswith("http"):
        return {
            "success": True,
            "data": {
                "storage_path": storage_path,
                "signed_url": storage_path,
            },
        }

    signed_result = (
        supabase.storage
        .from_(STAFF_PROFILE_BUCKET)
        .create_signed_url(
            storage_path,
            3600,
        )
    )

    return {
        "success": True,
        "data": {
            "storage_path": storage_path,
            "signed_url": extract_signed_url(
                signed_result
            ),
        },
    }


@router.post(
    "/staff/onboarding/documents/{document_type}",
    status_code=201,
)
async def upload_staff_document(
    document_type: str,
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    """
    Upload a private employee identity/employment document.
    """

    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)

    if not staff_email_is_confirmed(auth_user):
        raise HTTPException(
            status_code=403,
            detail="Verify your email before uploading documents.",
        )

    staff = onboarding_staff_for_user(user_id)

    if staff.get("employment_status") in {
        "suspended",
        "terminated",
    }:
        raise HTTPException(
            status_code=403,
            detail="This employee account cannot upload documents.",
        )

    document_type = document_type.strip().lower()

    if document_type not in STAFF_ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported staff document type.",
        )

    content_type = file.content_type or ""

    if content_type not in STAFF_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail=(
                "Only JPG, PNG, WebP and PDF documents "
                "are allowed."
            ),
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded document is empty.",
        )

    if len(content) > STAFF_DOCUMENT_MAX_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Document must not exceed 10 MB.",
        )

    extension = safe_storage_extension(
        file.filename,
        content_type,
        STAFF_DOCUMENT_TYPES,
    )

    storage_path = (
        f"staff/{staff['id']}/documents/"
        f"{document_type}/{uuid4()}{extension}"
    )

    try:
        supabase.storage.from_(
            STAFF_DOCUMENT_BUCKET
        ).upload(
            path=storage_path,
            file=content,
            file_options={
                "content-type": content_type,
                "upsert": "false",
            },
        )

        # National ID front/back, passport and driving permit
        # are single-current-document categories during onboarding.
        replaceable_types = {
            "national_id_front",
            "national_id_back",
            "passport",
            "driving_permit",
        }

        old_documents = []

        if document_type in replaceable_types:
            old_result = (
                supabase.table("staff_documents")
                .select("id,storage_path")
                .eq("staff_id", staff["id"])
                .eq("document_type", document_type)
                .execute()
            )

            old_documents = old_result.data or []

        insert_result = (
            supabase.table("staff_documents")
            .insert({
                "staff_id": staff["id"],
                "document_type": document_type,
                "storage_path": storage_path,
                "original_filename": file.filename,
                "mime_type": content_type,
                "file_size": len(content),
                "verification_status": "pending",
            })
            .execute()
        )

        if not insert_result.data:
            try:
                supabase.storage.from_(
                    STAFF_DOCUMENT_BUCKET
                ).remove([storage_path])
            except Exception:
                pass

            raise HTTPException(
                status_code=500,
                detail="Document metadata could not be saved.",
            )

        # Only remove the previous document after the new one
        # and its database record have both succeeded.
        for old in old_documents:
            try:
                supabase.table(
                    "staff_documents"
                ).delete().eq(
                    "id",
                    old["id"],
                ).execute()

                if old.get("storage_path"):
                    supabase.storage.from_(
                        STAFF_DOCUMENT_BUCKET
                    ).remove([
                        old["storage_path"]
                    ])
            except Exception:
                pass

        return {
            "success": True,
            "message": "Private staff document uploaded.",
            "data": insert_result.data[0],
        }

    except HTTPException:
        raise

    except Exception as exc:
        try:
            supabase.storage.from_(
                STAFF_DOCUMENT_BUCKET
            ).remove([storage_path])
        except Exception:
            pass

        raise HTTPException(
            status_code=400,
            detail=f"Document upload failed: {exc}",
        )


@router.get("/staff/onboarding/documents")
def list_own_staff_documents(
    user=Depends(get_current_user),
):
    user_id = str(user.id)
    staff = onboarding_staff_for_user(user_id)

    result = (
        supabase.table("staff_documents")
        .select(
            "id,document_type,original_filename,"
            "mime_type,file_size,verification_status,"
            "rejection_reason,uploaded_at,created_at"
        )
        .eq("staff_id", staff["id"])
        .order("uploaded_at", desc=True)
        .execute()
    )

    return {
        "success": True,
        "data": result.data or [],
    }


@router.get(
    "/staff/onboarding/documents/{document_id}/view"
)
def view_own_staff_document(
    document_id: str,
    user=Depends(get_current_user),
):
    user_id = str(user.id)
    staff = onboarding_staff_for_user(user_id)

    result = (
        supabase.table("staff_documents")
        .select("*")
        .eq("id", document_id)
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff document was not found.",
        )

    document = result.data[0]

    signed_result = (
        supabase.storage
        .from_(STAFF_DOCUMENT_BUCKET)
        .create_signed_url(
            document["storage_path"],
            300,
        )
    )

    return {
        "success": True,
        "data": {
            "document": {
                "id": document["id"],
                "document_type":
                    document["document_type"],
                "original_filename":
                    document.get("original_filename"),
                "mime_type":
                    document.get("mime_type"),
                "verification_status":
                    document.get("verification_status"),
            },
            "signed_url": extract_signed_url(
                signed_result
            ),
            "expires_in": 300,
        },
    }


@router.delete(
    "/staff/onboarding/documents/{document_id}"
)
def delete_own_staff_document(
    document_id: str,
    user=Depends(get_current_user),
):
    user_id = str(user.id)
    staff = onboarding_staff_for_user(user_id)

    if staff.get("onboarding_status") == "active":
        raise HTTPException(
            status_code=409,
            detail=(
                "Active employee identity documents cannot "
                "be deleted through onboarding."
            ),
        )

    result = (
        supabase.table("staff_documents")
        .select("*")
        .eq("id", document_id)
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff document was not found.",
        )

    document = result.data[0]

    supabase.table(
        "staff_documents"
    ).delete().eq(
        "id",
        document_id,
    ).execute()

    try:
        supabase.storage.from_(
            STAFF_DOCUMENT_BUCKET
        ).remove([
            document["storage_path"]
        ])
    except Exception:
        pass

    return {
        "success": True,
        "message": "Staff document deleted.",
    }


@router.get("/staff/onboarding/completeness")
def staff_onboarding_completeness(
    user=Depends(get_current_user),
):
    user_id = str(user.id)

    auth_user = get_staff_auth_user_or_404(user_id)
    staff = onboarding_staff_for_user(user_id)

    profile_result = (
        supabase.table("profiles")
        .select(
            "full_name,phone,whatsapp_number,avatar_url"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    private_result = (
        supabase.table("staff_private_details")
        .select("*")
        .eq("staff_id", staff["id"])
        .limit(1)
        .execute()
    )

    documents_result = (
        supabase.table("staff_documents")
        .select("document_type")
        .eq("staff_id", staff["id"])
        .execute()
    )

    profile = (
        profile_result.data[0]
        if profile_result.data
        else {}
    )

    private = (
        private_result.data[0]
        if private_result.data
        else {}
    )

    document_types = {
        row.get("document_type")
        for row in (documents_result.data or [])
    }

    required_private_fields = [
        "legal_first_name",
        "legal_last_name",
        "date_of_birth",
        "nationality",
        "nin",
        "residential_address",
        "emergency_contact_name",
        "emergency_contact_relationship",
        "emergency_contact_phone",
        "next_of_kin_name",
        "next_of_kin_relationship",
        "next_of_kin_phone",
    ]

    missing_private = [
        field
        for field in required_private_fields
        if not private.get(field)
    ]

    checks = {
        "email_verified":
            staff_email_is_confirmed(auth_user),

        "profile_photo":
            bool(profile.get("avatar_url")),

        "primary_phone":
            bool(profile.get("phone")),

        "private_profile":
            not bool(missing_private),

        "national_id_front":
            "national_id_front" in document_types,

        "national_id_back":
            "national_id_back" in document_types,
    }

    complete = all(checks.values())

    return {
        "success": True,
        "data": {
            "complete": complete,
            "checks": checks,
            "missing_private_fields":
                missing_private,
            "onboarding_status":
                staff.get("onboarding_status"),
        },
    }


# ============================================================
# MANAGEMENT STAFF DOCUMENT REVIEW
# ============================================================

@router.get(
    "/staff/{staff_id}/documents"
)
def management_staff_documents(
    staff_id: str,
    admin=Depends(get_current_super_admin),
):
    staff_or_404(staff_id)

    result = (
        supabase.table("staff_documents")
        .select("*")
        .eq("staff_id", staff_id)
        .order("uploaded_at", desc=True)
        .execute()
    )

    safe_documents = []

    for document in result.data or []:
        item = dict(document)
        item.pop("storage_path", None)
        safe_documents.append(item)

    return {
        "success": True,
        "data": safe_documents,
    }


@router.get(
    "/staff/{staff_id}/documents/{document_id}/view"
)
def management_view_staff_document(
    staff_id: str,
    document_id: str,
    admin=Depends(get_current_super_admin),
):
    staff_or_404(staff_id)

    result = (
        supabase.table("staff_documents")
        .select("*")
        .eq("id", document_id)
        .eq("staff_id", staff_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff document was not found.",
        )

    document = result.data[0]

    signed_result = (
        supabase.storage
        .from_(STAFF_DOCUMENT_BUCKET)
        .create_signed_url(
            document["storage_path"],
            300,
        )
    )

    return {
        "success": True,
        "data": {
            "signed_url":
                extract_signed_url(signed_result),
            "expires_in": 300,
        },
    }


@router.post(
    "/staff/{staff_id}/documents/{document_id}/verify"
)
def verify_staff_document(
    staff_id: str,
    document_id: str,
    admin=Depends(get_current_super_admin),
):
    staff_or_404(staff_id)

    result = (
        supabase.table("staff_documents")
        .update({
            "verification_status": "verified",
            "verified_at": now_iso(),
            "verified_by":
                admin["profile"]["id"],
            "rejection_reason": None,
        })
        .eq("id", document_id)
        .eq("staff_id", staff_id)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff document was not found.",
        )

    return {
        "success": True,
        "message": "Staff document verified.",
        "data": result.data[0],
    }


@router.post(
    "/staff/{staff_id}/documents/{document_id}/reject"
)
def reject_staff_document(
    staff_id: str,
    document_id: str,
    payload: StaffOnboardingReviewRequest,
    admin=Depends(get_current_super_admin),
):
    staff_or_404(staff_id)

    if not payload.notes or not payload.notes.strip():
        raise HTTPException(
            status_code=400,
            detail="A rejection reason is required.",
        )

    result = (
        supabase.table("staff_documents")
        .update({
            "verification_status": "rejected",
            "verified_at": None,
            "verified_by":
                admin["profile"]["id"],
            "rejection_reason":
                payload.notes.strip(),
        })
        .eq("id", document_id)
        .eq("staff_id", staff_id)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Staff document was not found.",
        )

    return {
        "success": True,
        "message": "Staff document rejected.",
        "data": result.data[0],
    }

