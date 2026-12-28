"""Public discovery and authenticated project planning, Supabase-backed."""
import logging
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.services.smartconnect import detect_intent, rank_provider, PROJECT_STAGES

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/smartconnect", tags=["SmartConnect"])

class ProjectCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(min_length=10, max_length=3000)
    district_id: int | None = Field(default=None, ge=1)

class RequirementCreate(BaseModel):
    stage: str = Field(min_length=2, max_length=60)
    requirement: str = Field(min_length=2, max_length=200)

class FeedbackCreate(BaseModel):
    provider_id: str = Field(min_length=1, max_length=100)
    query: str = Field(min_length=2, max_length=300)
    useful: bool

@router.get("/categories")
def categories():
    try:
        result = supabase.table("provider_activity_categories").select("id,name,slug,activity_group").eq("is_active", True).order("name").limit(500).execute()
        return {"items": result.data or []}
    except Exception:
        logger.exception("SmartConnect category lookup failed")
        raise HTTPException(503, "Category search unavailable")

@router.get("/search")
def search(q: str = Query(min_length=2, max_length=200), district_id: int | None = Query(default=None, ge=1), limit: int = Query(default=20, ge=1, le=40)):
    try:
        categories_result = supabase.table("provider_activity_categories").select("id,name,slug").eq("is_active", True).limit(500).execute()
        categories = categories_result.data or []
        query_words = set(q.lower().split())
        matching = [c for c in categories if any(word in (c.get("name", "") + " " + c.get("slug", "")).lower() for word in query_words)]
        matched_ids = {c["id"] for c in matching}
        # Relation graph is configured in the SmartConnect migration.
        relations = []
        if matched_ids:
            relations = (supabase.table("smartconnect_category_relationships").select("source_category_id,target_category_id,relevance_weight,relationship_type").in_("source_category_id", list(matched_ids)).eq("is_active", True).limit(200).execute().data or [])
        weights = {str(cid): 1.0 for cid in matched_ids}
        for relation in relations:
            key = str(relation["target_category_id"])
            weights[key] = max(weights.get(key, 0), float(relation["relevance_weight"]))
        relevant_ids = [int(k) for k in weights]

        category_lookup = {c["id"]: c for c in categories}

        related_categories = []

        for relation in relations:
            target_id = relation["target_category_id"]
            category = category_lookup.get(target_id)

            if category and target_id not in matched_ids:
                related_categories.append({
                    "id": category["id"],
                    "name": category["name"],
                    "slug": category["slug"],
                    "relationship_type": relation["relationship_type"],
                    "relevance_weight": float(
                        relation["relevance_weight"]
                    )
                })

        related_categories.sort(
            key=lambda item: -item["relevance_weight"]
        )

        if not relevant_ids:
            return {"query": q, "intent": detect_intent(q), "categories": [], "providers": [], "suggested_stages": PROJECT_STAGES if detect_intent(q) == "project" else {}}
        activity_rows = (supabase.table("provider_activities").select("provider_id,activity_category_id,is_primary,description,status").in_("activity_category_id", relevant_ids).eq("status", "approved").limit(1500).execute().data or [])
        provider_ids = list({row["provider_id"] for row in activity_rows})[:500]
        if not provider_ids:
            return {"query": q, "intent": detect_intent(q), "categories": matching, "related_categories": related_categories, "providers": [], "suggested_stages": PROJECT_STAGES if detect_intent(q) == "project" else {}}
        profile_query = supabase.table("provider_profiles").select("id,display_name,business_name,bio,profile_photo_url,logo_url,district_id,city_id,is_featured").in_("id", provider_ids).eq("verification_status", "verified").eq("is_active", True)
        if district_id is not None:
            profile_query = profile_query.eq("district_id", district_id)
        profiles = profile_query.limit(500).execute().data or []
        names = {c["id"]: c["name"] for c in categories}
        activity_map = {}
        for a in activity_rows:
            activity_map.setdefault(a["provider_id"], []).append({"category_id": a["activity_category_id"], "category_name": names.get(a["activity_category_id"], ""), "description": a.get("description"), "is_primary": a.get("is_primary")})
        ranked = [rank_provider({**p, "activities": activity_map.get(p["id"], [])}, q, weights, district_id) for p in profiles]
        ranked.sort(key=lambda p: (-p["match_score"], str(p["id"])))
        return {"query": q, "intent": detect_intent(q), "categories": matching, "related_categories": related_categories, "providers": ranked[:limit], "suggested_stages": PROJECT_STAGES if detect_intent(q) == "project" else {}}
    except HTTPException:
        raise
    except Exception:
        logger.exception("SmartConnect search failed")
        raise HTTPException(503, "SmartConnect search is temporarily unavailable. Apply the database migration if not yet installed.")

@router.get("/project-template")
def project_template():
    return {"stages": PROJECT_STAGES}

@router.post("/projects", status_code=201)
def create_project(payload: ProjectCreate, user=Depends(get_current_user)):
    get_user_profile(str(user.id))
    try:
        data = {"owner_user_id": str(user.id), "title": payload.title, "description": payload.description, "district_id": payload.district_id, "status": "planning"}
        result = supabase.table("smartconnect_projects").insert(data).execute()
        return {"project": result.data[0]}
    except Exception:
        logger.exception("Project creation failed")
        raise HTTPException(503, "Unable to create project")

@router.get("/projects")
def my_projects(user=Depends(get_current_user)):
    try:
        rows = supabase.table("smartconnect_projects").select("*").eq("owner_user_id", str(user.id)).order("created_at", desc=True).limit(100).execute()
        return {"items": rows.data or []}
    except Exception:
        logger.exception("Project listing failed")
        raise HTTPException(503, "Unable to load projects")

@router.post("/projects/{project_id}/requirements", status_code=201)
def add_requirement(project_id: str, payload: RequirementCreate, user=Depends(get_current_user)):
    try:
        owner = supabase.table("smartconnect_projects").select("id").eq("id", project_id).eq("owner_user_id", str(user.id)).limit(1).execute()
        if not owner.data:
            raise HTTPException(404, "Project not found")
        row = supabase.table("smartconnect_project_requirements").insert({"project_id": project_id, "stage": payload.stage, "requirement": payload.requirement}).execute()
        return {"requirement": row.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Requirement creation failed")
        raise HTTPException(503, "Unable to add requirement")

@router.get("/projects/{project_id}")
def project_detail(project_id: str, user=Depends(get_current_user)):
    try:
        rows = supabase.table("smartconnect_projects").select("*").eq("id", project_id).eq("owner_user_id", str(user.id)).limit(1).execute()
        if not rows.data:
            raise HTTPException(404, "Project not found")
        requirements = supabase.table("smartconnect_project_requirements").select("*").eq("project_id", project_id).order("created_at").execute()
        return {"project": rows.data[0], "requirements": requirements.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Project lookup failed")
        raise HTTPException(503, "Unable to load project")

@router.post("/feedback", status_code=201)
def feedback(payload: FeedbackCreate, user=Depends(get_current_user)):
    try:
        supabase.table("smartconnect_feedback").insert({"user_id": str(user.id), **payload.model_dump()}).execute()
        return {"success": True}
    except Exception:
        logger.exception("Feedback failed")
        raise HTTPException(503, "Unable to save feedback")
