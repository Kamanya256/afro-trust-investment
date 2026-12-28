from datetime import datetime, timezone
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from postgrest.exceptions import APIError
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.routes.broker import public_broker_profile
from app.routes.public_providers import public_provider_detail
router = APIRouter(prefix="/api/business-engagement", tags=["Business engagement"])
Kind = Literal["broker", "provider"]
def actor(user):
    uid = str(user.id)
    get_user_profile(uid)
    return uid
def target(kind, ident):
    if kind == "broker":
        public_broker_profile(UUID(ident)); table = "brokers"
    else:
        public_provider_detail(UUID(ident)); table = "provider_profiles"
    rows = supabase.table(table).select("user_id").eq("id", ident).limit(1).execute().data
    if not rows or not rows[0].get("user_id"): raise HTTPException(404, "Business unavailable")
    return rows[0]["user_id"]
class Follow(BaseModel):
    kind: Kind
    target_id: UUID
    following: bool
@router.get("/following")
def following(user=Depends(get_current_user)):
    rows = supabase.table("at_business_follows").select("kind,target_id,created_at").eq("user_id",actor(user)).order("created_at",desc=True).limit(200).execute().data or []
    for row in rows:
        try:
            ident = UUID(row["target_id"])
            if row["kind"] == "provider":
                data = public_provider_detail(ident)["data"]
                row["name"] = data.get("display_name") or "Business"
                supplier = any((a.get("provider_activity_categories") or {}).get("activity_group") == "supplier" for a in data.get("activities", []))
                row["path"] = ("/marketplace/suppliers/" if supplier else "/professionals/") + str(ident)
            else:
                public_broker_profile(ident)
                row["path"] = "/brokers/" + str(ident)
                row["name"] = "Property broker"
        except HTTPException:
            row["name"] = "Unavailable business"
    return {"data": rows}
@router.put("/following")
def follow(body:Follow,user=Depends(get_current_user)):
    uid=actor(user); ident=str(body.target_id)
    if body.following:
        if target(body.kind,ident)==uid: raise HTTPException(422,"Cannot follow your own business")
        supabase.table("at_business_follows").upsert({"user_id":uid,"kind":body.kind,"target_id":ident},on_conflict="user_id,kind,target_id").execute()
    else:
        supabase.table("at_business_follows").delete().eq("user_id",uid).eq("kind",body.kind).eq("target_id",ident).execute()
    return {"following":body.following}
class Appointment(BaseModel):
    target_id: UUID
    starts_at: datetime
    message: str = Field(min_length=3,max_length=1000)
    mode: Literal["physical","phone","online"]
    duration_minutes: int = Field(default=60,ge=15,le=240)
@router.post("/appointments")
def create(body:Appointment,user=Depends(get_current_user)):
    uid=actor(user); ident=str(body.target_id); owner=target("provider",ident)
    if owner==uid: raise HTTPException(422,"Cannot request your own business")
    if body.starts_at.tzinfo is None or body.starts_at <= datetime.now(timezone.utc): raise HTTPException(422,"Choose a future time with timezone")
    return {"data":supabase.table("at_business_appointments").insert({"requester_id":uid,"provider_id":ident,"owner_id":owner,"starts_at":body.starts_at.isoformat(),"message":body.message,"mode":body.mode,"duration_minutes":body.duration_minutes}).execute().data}
@router.get("/appointments")
def appointments(user=Depends(get_current_user)):
    uid=actor(user)
    return {"data":supabase.table("at_business_appointments").select("*").or_(f"requester_id.eq.{uid},owner_id.eq.{uid}").order("created_at",desc=True).limit(200).execute().data,"viewer_id":uid}
class Decision(BaseModel):
    action: Literal["accepted","declined","cancelled"]
@router.patch("/appointments/{ident}")
def decide(ident:UUID,body:Decision,user=Depends(get_current_user)):
    uid=actor(user); rows=supabase.table("at_business_appointments").select("*").eq("id",str(ident)).limit(1).execute().data
    if not rows: raise HTTPException(404,"Appointment not found")
    row=rows[0]; field="requester_id" if body.action=="cancelled" else "owner_id"
    if row[field]!=uid: raise HTTPException(403,"Not authorized")
    if row["status"] not in (["pending","accepted"] if body.action=="cancelled" else ["pending"]): raise HTTPException(409,"Appointment already processed")
    if body.action=="accepted" and datetime.fromisoformat(row["starts_at"].replace("Z","+00:00"))<=datetime.now(timezone.utc): raise HTTPException(409,"Appointment time has passed")
    try:
        result=supabase.table("at_business_appointments").update({"status":body.action}).eq("id",str(ident)).eq(field,uid).eq("status",row["status"]).execute().data
    except APIError as exc:
        if exc.code in ("23P01","23505"): raise HTTPException(409,"Appointment overlaps an accepted meeting")
        raise
    if not result: raise HTTPException(409,"Appointment changed; refresh")
    return {"data":result}

@router.get("/notifications")
def notifications(user=Depends(get_current_user)):
    uid=actor(user)
    return {"data":supabase.table("at_engagement_notifications").select("id,appointment_id,message,created_at,read_at").eq("user_id",uid).order("created_at",desc=True).limit(200).execute().data or []}
@router.patch("/notifications/{ident}")
def read_notification(ident:UUID,user=Depends(get_current_user)):
    uid=actor(user)
    return {"data":supabase.table("at_engagement_notifications").update({"read_at":datetime.now(timezone.utc).isoformat()}).eq("id",str(ident)).eq("user_id",uid).execute().data}
class Reschedule(BaseModel):
    starts_at: datetime
@router.patch("/appointments/{ident}/reschedule")
def reschedule(ident:UUID,body:Reschedule,user=Depends(get_current_user)):
    uid=actor(user)
    if body.starts_at.tzinfo is None or body.starts_at <= datetime.now(timezone.utc): raise HTTPException(422,"Choose a future time")
    rows=supabase.table("at_business_appointments").select("*").eq("id",str(ident)).eq("requester_id",uid).limit(1).execute().data or []
    if not rows: raise HTTPException(404,"Appointment not found")
    row=rows[0]
    if row["status"] not in ("pending","accepted"): raise HTTPException(409,"Appointment closed")
    result=supabase.table("at_business_appointments").update({"starts_at":body.starts_at.isoformat(),"status":"pending"}).eq("id",str(ident)).eq("requester_id",uid).eq("status",row["status"]).eq("starts_at",row["starts_at"]).execute().data
    if not result: raise HTTPException(409,"Appointment changed; refresh")
    return {"data":result}
