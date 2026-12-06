from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.middleware.auth import get_current_user,get_current_super_admin
import logging
log=logging.getLogger(__name__)
def execute(q):
 try: return q.execute().data or []
 except Exception:
  log.exception("Investor relations database request failed")
  raise HTTPException(503,"Investor database unavailable. Administrator: verify migration 045G and backend logs.")
from app.config.supabase import supabase
router=APIRouter(prefix='/api/investor-relations',tags=['Investor relations'])
def t(name): return supabase.table('at_investor_'+name)
class Preferences(BaseModel):
 interests:str=Field(max_length=2000)
 country:str=Field(max_length=100)
class Message(BaseModel):
 subject:str=Field(min_length=5,max_length=180)
 message:str=Field(min_length=20,max_length=5000)
class Status(BaseModel):
 status:Literal['new','reviewing','closed']
@router.get('/preferences')
def read_preferences(user=Depends(get_current_user)):
 return next(iter(execute(t('preferences').select('interests,country').eq('user_id',str(user.id)))),{})
@router.get('/saved')
def read_saved(user=Depends(get_current_user)):
 return execute(t('saved').select('research_id,at_investment_research!inner(slug,title,sector)').eq('user_id',str(user.id)).eq('at_investment_research.status','published').limit(100))
@router.get('/messages')
def read_messages(user=Depends(get_current_user)):
 return execute(t('messages').select('id,subject,message,status,created_at').eq('user_id',str(user.id)).order('created_at',desc=True).limit(100))
@router.get('/me')
def mine(user=Depends(get_current_user)):
 return {'preferences':read_preferences(user),'saved':read_saved(user),'messages':read_messages(user)}
@router.put('/preferences')
def prefs(body:Preferences,user=Depends(get_current_user)):
 return execute(t('preferences').upsert({**body.model_dump(),'user_id':str(user.id),'updated_at':datetime.now(timezone.utc).isoformat()}))
@router.post('/saved/{slug}')
def save(slug:str,user=Depends(get_current_user)):
 rows=execute(supabase.table('at_investment_research').select('id').eq('slug',slug).eq('status','published').limit(1))
 if not rows: raise HTTPException(404,'Published research not found')
 return execute(t('saved').upsert({'user_id':str(user.id),'research_id':rows[0]['id']},on_conflict='user_id,research_id',ignore_duplicates=True))
@router.delete('/saved/{ident}')
def remove(ident:UUID,user=Depends(get_current_user)):
 return execute(t('saved').delete().eq('user_id',str(user.id)).eq('research_id',str(ident)))
@router.post('/messages')
def send(body:Message,user=Depends(get_current_user)):
 if len(body.subject.strip())<5 or len(body.message.strip())<20: raise HTTPException(422,'Enter a meaningful enquiry')
 return execute(t('messages').insert({**body.model_dump(),'user_id':str(user.id)}))
@router.get('/admin')
def admin(offset:int=Query(0,ge=0),auth=Depends(get_current_super_admin)):
 return execute(t('messages').select('*').order('created_at',desc=True).order('id').range(offset,offset+49))
@router.patch('/admin/{ident}')
def update(ident:UUID,body:Status,auth=Depends(get_current_super_admin)):
 rows=execute(t('messages').update(body.model_dump()).eq('id',str(ident)))
 if not rows: raise HTTPException(404,'Enquiry not found')
 return rows
