from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, HttpUrl
from app.config.supabase import supabase
from app.routes.business_engagement import actor, target
from app.middleware.auth import get_current_user, get_user_profile
router=APIRouter(prefix="/api/release-centre",tags=["Business centre"])
Kind=Literal["provider","broker"]
def owned(uid,kind,ident):
    table="provider_profiles" if kind=="provider" else "brokers"
    if not supabase.table(table).select("id").eq("id",str(ident)).eq("user_id",uid).limit(1).execute().data: raise HTTPException(403,"Business ownership required")
class Identity(BaseModel):
    tagline:str=Field(default="",max_length=160)
    description:str=Field(default="",max_length=2000)
    logo:HttpUrl|None=None
    cover:HttpUrl|None=None
    website:HttpUrl|None=None
@router.get("/businesses")
def businesses(user=Depends(get_current_user)):
    uid=actor(user); rows=[]
    for kind,table in [("provider","provider_profiles"),("broker","brokers")]:
        for row in supabase.table(table).select("id").eq("user_id",uid).limit(100).execute().data or []:
            rows.append({"kind":kind,"id":row["id"]})
    return {"data":rows}
@router.get("/identity/{kind}/{ident}")
def identity(kind:Kind,ident:UUID,user=Depends(get_current_user)):
    owned(actor(user),kind,ident)
    return {"data":get_identity(kind,ident)}
def get_identity(kind,ident):
    rows=supabase.table("at_business_identity").select("tagline,description,logo,cover,website").eq("kind",kind).eq("target_id",str(ident)).limit(1).execute().data or []
    return rows[0] if rows else {}
@router.put("/identity/{kind}/{ident}")
def save_identity(kind:Kind,ident:UUID,body:Identity,user=Depends(get_current_user)):
    uid=actor(user);owned(uid,kind,ident)
    return {"data":supabase.table("at_business_identity").upsert({**body.model_dump(mode="json"),"kind":kind,"target_id":str(ident),"user_id":uid},on_conflict="kind,target_id").execute().data}
@router.get("/public/identity/{kind}/{ident}")
def public_identity(kind:Kind,ident:UUID):
    target(kind,str(ident));return {"data":get_identity(kind,ident)}
class Hours(BaseModel):
    weekday:int=Field(ge=0,le=6)
    opens:int=Field(ge=0,le=1439)
    closes:int=Field(ge=1,le=1440)
@router.get("/hours")
def hours(user=Depends(get_current_user)):
    return {"data":supabase.table("at_business_hours").select("weekday,opens,closes").eq("user_id",actor(user)).order("weekday").execute().data or []}
@router.put("/hours")
def set_hours(body:Hours,user=Depends(get_current_user)):
    uid=actor(user)
    if not businesses(user)["data"]:raise HTTPException(403,"Business account required")
    if body.opens>=body.closes:raise HTTPException(422,"Closing must follow opening")
    return {"data":supabase.table("at_business_hours").upsert({**body.model_dump(),"user_id":uid},on_conflict="user_id,weekday").execute().data}
@router.delete("/hours/{weekday}")
def delete_hours(weekday:int,user=Depends(get_current_user)):
    return {"data":supabase.table("at_business_hours").delete().eq("user_id",actor(user)).eq("weekday",weekday).execute().data}
@router.get("/public/hours/{ident}")
def public_hours(ident:UUID):
    uid=target("provider",str(ident));return {"data":supabase.table("at_business_hours").select("weekday,opens,closes").eq("user_id",uid).order("weekday").execute().data or [],"timezone":"Africa/Kampala"}
@router.get("/metrics")
def metrics(user=Depends(get_current_user)):
    uid=actor(user);profile=get_user_profile(uid);admin=profile["role"] in ("admin","super_admin")
    counts={}
    for label,table,field in [("Saved content","at_saved_content","user_id"),("Qualifications","at_professional_credentials","user_id"),("Incoming appointments","at_business_appointments","owner_id"),("Following","at_business_follows","user_id")]:
        q=supabase.table(table).select("*",count="exact",head=True)
        if not admin:q=q.eq(field,uid)
        counts[label]=q.execute().count or 0
    return {"data":counts,"scope":"platform" if admin else "account"}
