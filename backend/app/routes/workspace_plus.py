from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile
from app.routes.business_engagement import actor, target
from app.routes.properties import property_details
from app.routes.favorites import save_favorite, remove_favorite
from app.routes.broker import public_broker_profile
from app.routes.public_providers import public_provider_detail
from app.routes.public_marketplace_products import list_public_marketplace_products
from app.routes.estate_content import article_detail, investment_detail
router=APIRouter(prefix="/api/workspace-plus",tags=["Workspace plus"])
Kind=Literal["property","product","broker","supplier","professional","article","investment"]
def resolve(kind, key):
    if kind in ("article","investment"):
        row=(article_detail(key) if kind=="article" else investment_detail(key))["data"]
    else:
        try: ident=UUID(key)
        except ValueError: raise HTTPException(422,"Invalid identifier")
        if kind=="property": row=property_details(ident)["data"]
        elif kind=="broker": row=public_broker_profile(ident)["data"]
        elif kind=="product":
            rows=list_public_marketplace_products(provider_id=None,offer_id=ident,search="",category_id=None,district_id=None,page=1,page_size=1)["data"]
            if not rows: raise HTTPException(404,"Product unavailable")
            row=rows[0]
        else:
            row=public_provider_detail(ident)["data"]
            group="supplier" if kind=="supplier" else "professional"
            if not any((a.get("provider_activity_categories") or {}).get("activity_group")==group for a in row.get("activities",[])): raise HTTPException(404,"Business unavailable")
    prefix={"property":"/properties/","product":"/marketplace/products/","broker":"/brokers/","supplier":"/marketplace/suppliers/","professional":"/professionals/","article":"/estate-tips/","investment":"/investments/"}[kind]
    return {"title":row.get("title") or row.get("product_name") or row.get("business_name") or row.get("display_name") or row.get("public_name") or "Saved item","path":prefix+key}
class Saved(BaseModel):
    kind:Kind
    key:str=Field(min_length=1,max_length=200,pattern=r"^[a-zA-Z0-9_-]+$")
    saved:bool
@router.put("/saved")
def save(body:Saved,user=Depends(get_current_user)):
    uid=actor(user); kind=body.kind; key=body.key
    if kind not in ("article","investment"):
        try: key=str(UUID(key))
        except ValueError: raise HTTPException(422,"Invalid identifier")
    if kind=="property":
        if body.saved: save_favorite(key,user)
        else: remove_favorite(key,user)
    elif body.saved:
        resolve(kind,key)
        supabase.table("at_saved_content").upsert({"user_id":uid,"kind":kind,"target_key":key},on_conflict="user_id,kind,target_key").execute()
    else: supabase.table("at_saved_content").delete().eq("user_id",uid).eq("kind",kind).eq("target_key",key).execute()
    return {"saved":body.saved}
@router.get("/saved")
def saved(user=Depends(get_current_user),offset:int=Query(0,ge=0),limit:int=Query(20,ge=1,le=30)):
    uid=actor(user)
    rows=supabase.table("at_saved_content").select("kind,target_key,created_at").eq("user_id",uid).order("created_at",desc=True).range(offset,offset+limit-1).execute().data or []
    for row in rows:
        try: row.update(resolve(row["kind"],row["target_key"]))
        except HTTPException as exc:
            if exc.status_code!=404: raise
            row.update(title="Unavailable item",path=None)
    return {"data":rows,"has_more":len(rows)==limit}
class Credential(BaseModel):
    title:str=Field(min_length=2,max_length=150)
    issuer:str=Field(min_length=2,max_length=150)
    year:int=Field(ge=1900,le=2100)
@router.get("/credentials")
def credentials(user=Depends(get_current_user)):
    uid=actor(user)
    return {"data":supabase.table("at_professional_credentials").select("*").eq("user_id",uid).order("created_at",desc=True).limit(100).execute().data or []}
@router.post("/credentials")
def add_credential(body:Credential,user=Depends(get_current_user)):
    uid=actor(user)
    profiles=supabase.table("provider_profiles").select("id").eq("user_id",uid).limit(1).execute().data or []
    if not profiles: raise HTTPException(403,"Provider registration required")
    return {"data":supabase.table("at_professional_credentials").insert({**body.model_dump(),"user_id":uid,"provider_id":profiles[0]["id"]}).execute().data}
@router.delete("/credentials/{ident}")
def remove_credential(ident:UUID,user=Depends(get_current_user)):
    return {"data":supabase.table("at_professional_credentials").delete().eq("id",str(ident)).eq("user_id",actor(user)).execute().data}
def admin(user):
    uid=actor(user)
    if get_user_profile(uid)["role"] not in ("admin","super_admin"): raise HTTPException(403,"Administrator required")
    return uid
@router.get("/credential-review")
def review_queue(user=Depends(get_current_user)):
    admin(user)
    return {"data":supabase.table("at_professional_credentials").select("*").eq("status","pending").order("created_at").limit(100).execute().data or []}
class Review(BaseModel):
    status:Literal["approved","rejected"]
@router.patch("/credential-review/{ident}")
def review(ident:UUID,body:Review,user=Depends(get_current_user)):
    uid=admin(user)
    rows=supabase.table("at_professional_credentials").update({"status":body.status,"reviewed_by":uid}).eq("id",str(ident)).eq("status","pending").execute().data or []
    if not rows: raise HTTPException(409,"Credential no longer pending")
    return {"data":rows}
@router.get("/public/credentials/{ident}")
def public_credentials(ident:UUID):
    public_provider_detail(ident)
    return {"data":supabase.table("at_professional_credentials").select("id,title,issuer,year").eq("provider_id",str(ident)).eq("status","approved").limit(100).execute().data or []}
@router.get("/public/followers/{kind}/{ident}")
def followers(kind:Literal["broker","provider"],ident:UUID):
    target(kind,str(ident))
    result=supabase.table("at_business_follows").select("target_id",count="exact").eq("kind",kind).eq("target_id",str(ident)).limit(1).execute()
    return {"count":result.count or 0}
