import re, secrets, logging
from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, HttpUrl
from app.config.supabase import supabase
from app.middleware.auth import get_current_super_admin
router=APIRouter(prefix="/api/investment-research",tags=["Investment research"])
log=logging.getLogger(__name__)
class Source(BaseModel):
 title:str=Field(min_length=1,max_length=200)
 url:HttpUrl
class Research(BaseModel):
 title:str=Field(min_length=5,max_length=180)
 sector:str=Field(min_length=2,max_length=100)
 country:str=Field(min_length=2,max_length=100)
 summary:str=Field(min_length=20,max_length=1000)
 body:str=Field(min_length=100,max_length=100000)
 sources:list[Source]=Field(default_factory=list,max_length=30)
 image_url:HttpUrl|Literal[""]=""
 match_query:str=Field(default="",max_length=100)
class Publication(BaseModel):
 status:Literal["draft","published"]
def table(): return supabase.table("at_investment_research")
def execute(q):
 try: return q.execute().data or []
 except Exception:
  log.exception("Research database request failed")
  raise HTTPException(503,"Research service unavailable")
@router.get("")
def public_list(limit:int=Query(30,ge=1,le=60),offset:int=Query(0,ge=0),q:str=Query("",max_length=120),sector:str=Query("",max_length=100)):
 query=table().select("id,slug,title,sector,country,summary,image_url,published_at").eq("status","published")
 if sector: query=query.eq("sector",sector)
 # Remove PostgREST filter grammar characters before constructing OR expression.
 term=re.sub(r"[^\w\s-]"," ",q).strip()
 if term: query=query.or_(",".join(f"{field}.ilike.*{term}*" for field in ("title","summary","sector","country")))
 return execute(query.order("published_at",desc=True).order("id").range(offset,offset+limit-1))
@router.get("/admin")
def admin_list(auth=Depends(get_current_super_admin)):
 return execute(table().select("*").order("created_at",desc=True).limit(100))
@router.post("/admin")
def create(payload:Research,auth=Depends(get_current_super_admin)):
 slug=re.sub(r"[^a-z0-9]+","-",payload.title.lower()).strip("-")[:90]+"-"+secrets.token_hex(4)
 return execute(table().insert({**payload.model_dump(mode="json"),"slug":slug,"author_id":str(auth["profile"]["id"])}))[0]
@router.put("/admin/{ident}")
def edit(ident:UUID,payload:Research,auth=Depends(get_current_super_admin)):
 rows=execute(table().update(payload.model_dump(mode="json")).eq("id",str(ident)).eq("status","draft"))
 if not rows: raise HTTPException(409,"Unpublish the article before editing")
 return rows[0]
@router.post("/admin/{ident}/status")
def publish(ident:UUID,payload:Publication,auth=Depends(get_current_super_admin)):
 rows=execute(table().select("sources,status").eq("id",str(ident)).limit(1))
 if not rows: raise HTTPException(404,"Article not found")
 if payload.status=="published" and not rows[0]["sources"]: raise HTTPException(422,"Add original sources before publication")
 result=execute(table().update({"status":payload.status,"published_at":datetime.now(timezone.utc).isoformat() if payload.status=="published" else None}).eq("id",str(ident)).eq("status",rows[0]["status"]))
 if not result: raise HTTPException(409,"Publication changed; reload")
 return result[0]
@router.get("/{slug}")
def detail(slug:str):
 rows=execute(table().select("slug,title,sector,country,summary,body,sources,image_url,match_query,published_at").eq("slug",slug).eq("status","published").limit(1))
 if not rows: raise HTTPException(404,"Article not found")
 return rows[0]
