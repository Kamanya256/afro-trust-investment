from typing import Literal
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_current_super_admin
router = APIRouter(prefix="/api/business-plans", tags=["Business plans"])
class Interest(BaseModel):
    plan: Literal["free", "professional", "business", "enterprise"]
@router.get("/me")
def mine(user=Depends(get_current_user)):
    rows=supabase.table("at_business_plan_interest").select("plan,updated_at").eq("user_id",str(user.id)).limit(1).execute().data or []
    return {"data":rows[0] if rows else None}
@router.put("/me")
def save(payload:Interest,user=Depends(get_current_user)):
    supabase.table("at_business_plan_interest").upsert({"user_id":str(user.id),"plan":payload.plan,"updated_at":datetime.now(timezone.utc).isoformat()},on_conflict="user_id").execute()
    return {"success":True}
@router.get("/interest")
def interest(auth=Depends(get_current_super_admin)):
    counts={}
    for plan in ("free","professional","business","enterprise"):
        result=supabase.table("at_business_plan_interest").select("user_id",count="exact",head=True).eq("plan",plan).execute()
        counts[plan]=result.count or 0
    return {"data":counts}
