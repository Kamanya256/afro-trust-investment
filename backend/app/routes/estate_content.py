import hashlib
import logging
import re
import secrets
from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_current_admin, get_current_super_admin, get_user_profile

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/estate", tags=["Estate Tips & Investments"])

def db(table): return supabase.table(table)
def role(user): return get_user_profile(str(user.id))["role"]
def owner(user):
 if role(user) != "super_admin": raise HTTPException(403,"System owner access required")
def admin(user):
 if role(user) not in ("admin","super_admin"): raise HTTPException(403,"Administrator required")
def slugify(title):
 return re.sub(r"[^a-z0-9]+","-",title.lower()).strip("-")[:90]+"-"+secrets.token_hex(4)
def now(): return datetime.now(timezone.utc).isoformat()
def one(table, key, value):
 result=db(table).select("*").eq(key,str(value)).limit(1).execute().data
 if not result: raise HTTPException(404,"Not found")
 return result[0]
def fail(exc):
 if isinstance(exc,HTTPException): raise exc
 logger.exception("Estate module database failure")
 raise HTTPException(503,"Content service unavailable. Verify migration 024 is applied.") from exc

class ArticleInput(BaseModel):
 title:str=Field(min_length=5,max_length=180)
 summary:str=Field(default="",max_length=600)
 body:str=Field(min_length=30,max_length=50000)
 kind:str="tip"
 category:str=Field(default="General",max_length=100)
 image_url:str|None=None
 provider_id:UUID|None=None

class ReviewInput(BaseModel):
 status:str
 reason:str|None=None

@router.get("/articles")
def public_articles(kind:str|None=None, limit:int=Query(20,ge=1,le=60),offset:int=Query(0,ge=0)):
 try:
  q=db("estate_articles").select("id,title,slug,summary,kind,category,image_url,author_id,provider_id,published_at").eq("status","published").order("published_at",desc=True)
  if kind: q=q.eq("kind",kind)
  return {"success":True,"data":q.range(offset,offset+limit-1).execute().data or []}
 except Exception as exc: fail(exc)

@router.get("/articles/{slug}")
def article_detail(slug:str):
 try:
  row=one("estate_articles","slug",slug)
  if row["status"]!="published": raise HTTPException(404,"Not found")
  return {"success":True,"data":row}
 except Exception as exc: fail(exc)

@router.get("/publisher-access")
def publisher_access(user=Depends(get_current_user)):
 profile=get_user_profile(str(user.id))
 allowed=profile.get("is_active") is True and (profile.get("role") in ("broker","property_owner","admin","super_admin") or bool(db("provider_profiles").select("id").eq("user_id",str(user.id)).eq("verification_status","verified").eq("is_active",True).limit(1).execute().data))
 return {"data":{"allowed":allowed}}

@router.get("/my-articles")
def my_articles(user=Depends(get_current_user)):
 try: return {"success":True,"data":db("estate_articles").select("*").eq("author_id",str(user.id)).order("created_at",desc=True).execute().data or []}
 except Exception as exc: fail(exc)

@router.post("/articles")
def create_article(payload:ArticleInput,user=Depends(get_current_user)):
 try:
  if not publisher_access(user)["data"]["allowed"]: raise HTTPException(403,"Approved publisher required")
  user_role=role(user)
  if payload.kind not in ("tip","industry_update","newsletter"): raise HTTPException(422,"Invalid article type")
  if payload.kind != "tip" and user_role != "super_admin": raise HTTPException(403,"Official industry updates and newsletters are owner-only")
  if payload.provider_id:
   provider=one("provider_profiles","id",payload.provider_id)
   if provider.get("user_id")!=str(user.id) and user_role!="super_admin": raise HTTPException(403,"Business ownership required")
   if provider.get("verification_status")!="verified" or provider.get("is_active") is not True: raise HTTPException(403,"Business must be verified and active")
  elif user_role not in ("broker","property_owner","admin","super_admin"):
   raise HTTPException(403,"Use your verified business profile to publish")
  row={**payload.model_dump(exclude={"provider_id"}),"author_id":str(user.id),"provider_id":str(payload.provider_id) if payload.provider_id else None,"slug":slugify(payload.title),"status":"draft"}
  return {"success":True,"data":db("estate_articles").insert(row).execute().data[0]}
 except Exception as exc: fail(exc)

@router.put("/articles/{article_id}")
def edit_article(article_id:UUID,payload:ArticleInput,user=Depends(get_current_user)):
 try:
  if not publisher_access(user)["data"]["allowed"]: raise HTTPException(403,"Approved publisher required")
  existing=one("estate_articles","id",article_id)
  if existing["author_id"]!=str(user.id): raise HTTPException(403,"Only author may edit")
  if existing["status"] not in ("draft","rejected"): raise HTTPException(409,"Only drafts or rejected articles may be edited")
  if payload.kind!=existing["kind"] or str(payload.provider_id or "")!=str(existing.get("provider_id") or ""): raise HTTPException(422,"Cannot change article ownership or type")
  data=payload.model_dump(exclude={"provider_id","kind"}); data["updated_at"]=now()
  return {"success":True,"data":db("estate_articles").update(data).eq("id",str(article_id)).execute().data[0]}
 except Exception as exc: fail(exc)

@router.post("/articles/{article_id}/submit")
def submit_article(article_id:UUID,user=Depends(get_current_user)):
 try:
  if not publisher_access(user)["data"]["allowed"]: raise HTTPException(403,"Approved publisher required")
  row=one("estate_articles","id",article_id)
  if row["author_id"]!=str(user.id): raise HTTPException(403,"Only author may submit")
  if row["status"] not in ("draft","rejected"): raise HTTPException(409,"Article cannot be submitted")
  db("estate_articles").update({"status":"pending_review","rejection_reason":None,"updated_at":now()}).eq("id",str(article_id)).execute()
  return {"success":True}
 except Exception as exc: fail(exc)

@router.get("/review-queue")
def review_queue(user=Depends(get_current_user)):
 try:
  admin(user)
  return {"success":True,"data":db("estate_articles").select("*").eq("status","pending_review").order("created_at").limit(100).execute().data or []}
 except Exception as exc: fail(exc)

@router.post("/articles/{article_id}/review")
def review_article(article_id:UUID,payload:ReviewInput,user=Depends(get_current_user)):
 try:
  admin(user)
  if payload.status not in ("published","rejected"): raise HTTPException(422,"Invalid decision")
  if payload.status=="rejected" and not (payload.reason or "").strip(): raise HTTPException(422,"Rejection reason required")
  row=one("estate_articles","id",article_id)
  if row["status"]!="pending_review": raise HTTPException(409,"Not awaiting review")
  if row["kind"]!="tip" and role(user)!="super_admin": raise HTTPException(403,"Owner must approve official publications")
  if row["author_id"]==str(user.id): raise HTTPException(403,"Cannot approve your own submission")
  if row.get("provider_id"):
   provider=one("provider_profiles","id",row["provider_id"])
   if provider.get("verification_status")!="verified" or provider.get("is_active") is not True: raise HTTPException(409,"Provider not verified and active")
  # AFRO_ATOMIC_EDITORIAL_REVIEW_PHASE6B
  # Article status and review history are committed atomically.
  result = supabase.rpc(
   "afro_review_estate_article",
   {
    "p_article_id": str(article_id),
    "p_moderator_id": str(user.id),
    "p_decision": payload.status,
    "p_reason": payload.reason,
   }
  ).execute()
  if not result.data or result.data.get("success") is not True:
   raise HTTPException(503, "Editorial transaction could not be confirmed")
  return {"success":True,"data":result.data}
 except Exception as exc: fail(exc)

class InvestmentInput(BaseModel):
 title:str=Field(min_length=5,max_length=180)
 sector:str=Field(min_length=2,max_length=100)
 location:str=Field(default="",max_length=200)
 summary:str=Field(default="",max_length=600)
 description:str=Field(min_length=30,max_length=50000)
 image_url:str|None=None
 investment_model:str=Field(default="Enquiry",max_length=100)
 stage:str=Field(default="Exploration",max_length=100)

@router.get("/investments")
def investments(limit:int=Query(20,ge=1,le=60),offset:int=Query(0,ge=0)):
 try: return {"success":True,"data":db("afro_investment_opportunities").select("id,title,slug,sector,location,summary,image_url,investment_model,stage,published_at").eq("status","published").order("published_at",desc=True).range(offset,offset+limit-1).execute().data or []}
 except Exception as exc: fail(exc)

@router.get("/investments/{slug}")
def investment_detail(slug:str):
 try:
  row=one("afro_investment_opportunities","slug",slug)
  if row["status"]!="published": raise HTTPException(404,"Not found")
  return {"success":True,"data":row}
 except Exception as exc: fail(exc)

@router.get("/owner/investments")
def owner_investments(user=Depends(get_current_user)):
 try:
  owner(user)
  return {"success":True,"data":db("afro_investment_opportunities").select("*").order("created_at",desc=True).execute().data or []}
 except Exception as exc: fail(exc)

@router.post("/owner/investments")
def create_investment(payload:InvestmentInput,user=Depends(get_current_user)):
 try:
  owner(user)
  row={**payload.model_dump(),"slug":slugify(payload.title),"author_id":str(user.id),"status":"draft"}
  return {"success":True,"data":db("afro_investment_opportunities").insert(row).execute().data[0]}
 except Exception as exc: fail(exc)

@router.put("/owner/investments/{item_id}")
def update_investment(item_id:UUID,payload:InvestmentInput,user=Depends(get_current_user)):
 try:
  owner(user)
  one("afro_investment_opportunities","id",item_id)
  return {"success":True,"data":db("afro_investment_opportunities").update({**payload.model_dump(),"updated_at":now()}).eq("id",str(item_id)).execute().data[0]}
 except Exception as exc: fail(exc)

@router.post("/owner/investments/{item_id}/status")
def investment_status(item_id:UUID,payload:ReviewInput,user=Depends(get_current_user)):
 try:
  owner(user)
  if payload.status not in ("draft","published","closed"): raise HTTPException(422,"Invalid status")
  one("afro_investment_opportunities","id",item_id)
  db("afro_investment_opportunities").update({"status":payload.status,"published_at":now() if payload.status=="published" else None,"updated_at":now()}).eq("id",str(item_id)).execute()
  return {"success":True}
 except Exception as exc: fail(exc)

class EnquiryInput(BaseModel):
 full_name:str=Field(min_length=2,max_length=120)
 email:str=Field(min_length=5,max_length=254)
 message:str=Field(min_length=15,max_length=4000)

@router.post("/investments/{item_id}/enquiries")
def investment_enquiry(item_id:UUID,payload:EnquiryInput,user=Depends(get_current_user)):
 try:
  item=one("afro_investment_opportunities","id",item_id)
  if item["status"]!="published": raise HTTPException(404,"Not found")
  row={**payload.model_dump(),"opportunity_id":str(item_id),"user_id":str(user.id)}
  db("afro_investment_enquiries").insert(row).execute()
  return {"success":True,"message":"Enquiry received"}
 except Exception as exc: fail(exc)

@router.get("/owner/enquiries")
def owner_enquiries(user=Depends(get_current_user)):
 try:
  owner(user)
  return {"success":True,"data":db("afro_investment_enquiries").select("*").order("created_at",desc=True).limit(200).execute().data or []}
 except Exception as exc: fail(exc)

class SubscribeInput(BaseModel):
 email:str=Field(min_length=5,max_length=254)

@router.post("/newsletter/subscribe")
def subscribe(payload:SubscribeInput):
 try:
  email=payload.email.strip().lower()
  if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email): raise HTTPException(422,"Invalid email")
  # Double opt-in: return no subscription status to prevent address enumeration.
  # Delivery integration required before activation; do not silently subscribe.
  raise HTTPException(503,"Newsletter email confirmation is not configured yet")
 except Exception as exc: fail(exc)

# Phase 221: article engagement, separate from transaction reviews.
class ArticleFeedback(BaseModel):
 comment:str=Field(min_length=2,max_length=2000)
 rating:int=Field(ge=1,le=5)

@router.get('/articles/{article_id}/feedback')
def article_feedback(article_id:UUID):
 article=one('estate_articles','id',article_id)
 if article['status']!='published': raise HTTPException(404,'Article not found')
 q=db('estate_article_feedback').select('id,comment,rating,created_at',count='exact').eq('article_id',str(article_id)).eq('status','approved').order('created_at',desc=True).limit(100).execute()
 return {'data':{'comments':q.data or [],'count':q.count or 0}}

@router.post('/articles/{article_id}/feedback')
def save_article_feedback(article_id:UUID,payload:ArticleFeedback,user=Depends(get_current_user)):
 profile=get_user_profile(str(user.id))
 if not profile.get('is_active'): raise HTTPException(403,'Active account required')
 article=one('estate_articles','id',article_id)
 if article['status']!='published': raise HTTPException(404,'Article not found')
 if article['author_id']==str(user.id): raise HTTPException(403,'Authors cannot rate their own articles')
 if len(payload.comment.strip())<2: raise HTTPException(422,'Comment required')
 db('estate_article_feedback').upsert({'article_id':str(article_id),'user_id':str(user.id),'comment':payload.comment.strip(),'rating':payload.rating,'status':'pending','updated_at':now()},on_conflict='article_id,user_id').execute()
 return {'data':{'message':'Feedback submitted for moderation'}}

@router.get('/feedback/moderation')
def feedback_queue(user=Depends(get_current_user)):
 admin(user)
 return {'data':db('estate_article_feedback').select('id,article_id,comment,rating,status,created_at').eq('status','pending').limit(100).execute().data or []}

@router.post('/feedback/{feedback_id}/moderate')
def moderate_feedback(feedback_id:UUID,payload:ReviewInput,user=Depends(get_current_user)):
 admin(user)
 if payload.status not in ('approved','rejected','hidden'): raise HTTPException(422,'Invalid status')
 result=db('estate_article_feedback').update({'status':payload.status,'moderated_by':str(user.id),'moderated_at':now()}).eq('id',str(feedback_id)).execute()
 if not result.data: raise HTTPException(404,'Feedback not found')
 return {'data':{'success':True}}


# Phase 224: public publishing media, restricted to eligible publishers.
from fastapi import File, UploadFile
from PIL import Image, ImageOps
from uuid import uuid4
import io

@router.post("/media/images")
async def upload_publishing_image(file: UploadFile = File(...), user=Depends(get_current_user)):
 if not publisher_access(user)["data"]["allowed"]:
  raise HTTPException(403,"Approved publisher required")
 raw = await file.read(5*1024*1024+1)
 if not raw or len(raw)>5*1024*1024:
  raise HTTPException(422,"Image must be under 5 MB")
 try:
  with Image.open(io.BytesIO(raw)) as image:
   if image.format not in ("JPEG","PNG","WEBP") or image.width*image.height>25000000:
    raise ValueError("Unsupported image")
   image = ImageOps.exif_transpose(image).convert("RGB")
   image.thumbnail((2400,2400))
   buffer=io.BytesIO()
   image.save(buffer,format="JPEG",quality=88)
 except Exception:
  raise HTTPException(422,"Choose a valid JPG, PNG or WebP image")
 path=f"{user.id}/{uuid4()}.jpg"
 try:
  bucket=supabase.storage.from_("estate-publishing-images")
  bucket.upload(path=path,file=buffer.getvalue(),file_options={"content-type":"image/jpeg","upsert":"false"})
  return {"data":{"url":bucket.get_public_url(path)}}
 except Exception as exc: fail(exc)
