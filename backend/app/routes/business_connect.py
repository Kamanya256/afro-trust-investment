from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from app.config.supabase import supabase
from app.middleware.staff_permissions import require_permission
router=APIRouter(prefix="/api/business-connect",tags=["Business Connect"])
access=require_permission("business_connect.register")
class Draft(BaseModel):
    business_name: str = Field(min_length=2,max_length=200)
    kind: Literal["supplier","professional","manufacturer","retailer","other"]
    representative: str = Field(default="",max_length=150)
    phone: str = Field(default="",max_length=30)
    email: str = Field(default="",max_length=254)
    location: str = Field(default="",max_length=500)
    description: str = Field(default="",max_length=3000)
    catalogue_notes: str = Field(default="",max_length=5000)
    latitude: float | None = Field(default=None,ge=-90,le=90)
    longitude: float | None = Field(default=None,ge=-180,le=180)
    capture_authorized: bool
    @model_validator(mode="after")
    def validate_draft(self):
        if not self.capture_authorized or len(self.business_name.strip())<2:
            raise ValueError("Business name and permission to collect information are required.")
        if (self.latitude is None)!=(self.longitude is None):
            raise ValueError("Both coordinates are required together.")
        return self

def scope(q,ctx):
    return q if ctx["profile"]["role"] in {"admin","super_admin"} else q.eq("agent_id",ctx["profile"]["id"])
@router.get("/drafts")
def list_drafts(ctx=Depends(access)):
    return {"data":scope(supabase.table("field_business_drafts").select("id,agent_id,details,created_at,updated_at"),ctx).order("updated_at",desc=True).limit(100).execute().data or []}
@router.post("/drafts",status_code=201)
def create_draft(payload:Draft,ctx=Depends(access)):
    return {"data":supabase.table("field_business_drafts").insert({"agent_id":ctx["profile"]["id"],"details":payload.model_dump()}).execute().data}
@router.put("/drafts/{draft_id}")
def update_draft(draft_id:UUID,payload:Draft,ctx=Depends(access)):
    rows=scope(supabase.table("field_business_drafts").update({"details":payload.model_dump(),"updated_at":datetime.now(timezone.utc).isoformat()}).eq("id",str(draft_id)),ctx).execute().data
    if not rows: raise HTTPException(404,"Draft not found")
    return {"data":rows}
