from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from app.middleware.auth import get_current_user, get_current_super_admin
from app.config.supabase import supabase
import logging
router=APIRouter(prefix='/api/global-sourcing',tags=['Global sourcing'])
def run(q):
    try: return q.execute().data or []
    except Exception:
        logging.getLogger(__name__).exception('Sourcing database failure')
        raise HTTPException(503,'Sourcing database unavailable; verify migration 046.')
class Supplier(BaseModel):
    name:str=Field(min_length=2,max_length=180)
    country:str=Field(min_length=2,max_length=100)
    sector:str=Field(min_length=2,max_length=100)
    website:str=Field(default='',max_length=500)
    description:str=Field(max_length=4000)
    verified:bool=False
    @field_validator('website')
    @classmethod
    def safe_url(cls,v):
        from urllib.parse import urlsplit
        if v and (urlsplit(v).scheme not in ('https','http') or not urlsplit(v).hostname): raise ValueError('Use an HTTP(S) website')
        return v
class Request(BaseModel):
    product:str=Field(min_length=3,max_length=180)
    quantity:str=Field(min_length=1,max_length=100)
    destination:str=Field(min_length=2,max_length=150)
    specifications:str=Field(min_length=10,max_length=5000)
    @field_validator('*',mode='before')
    @classmethod
    def trim(cls,v): return v.strip() if isinstance(v,str) else v
class Status(BaseModel):
    status:Literal['new','reviewing','quoted','closed']
class Verification(BaseModel):
    verified:bool
@router.get('/suppliers')
def suppliers(country:str=Query('',max_length=100),sector:str=Query('',max_length=100),offset:int=Query(0,ge=0)):
    q=supabase.table('at_global_suppliers').select('id,name,country,sector,website,description').eq('verified',True)
    if country: q=q.eq('country',country)
    if sector: q=q.eq('sector',sector)
    return run(q.order('name').order('id').range(offset,offset+49))
@router.get('/requests')
def mine(user=Depends(get_current_user),offset:int=Query(0,ge=0)):
    return run(supabase.table('at_sourcing_requests').select('*').eq('user_id',str(user.id)).order('created_at',desc=True).order('id').range(offset,offset+49))
@router.post('/requests')
def create(body:Request,user=Depends(get_current_user)):
    return run(supabase.table('at_sourcing_requests').insert({**body.model_dump(),'user_id':str(user.id)}))
@router.get('/admin/requests')
def admin_requests(offset:int=Query(0,ge=0),auth=Depends(get_current_super_admin)):
    return run(supabase.table('at_sourcing_requests').select('*').order('created_at',desc=True).order('id').range(offset,offset+49))
@router.patch('/admin/requests/{ident}')
def status(ident:UUID,body:Status,auth=Depends(get_current_super_admin)):
    rows=run(supabase.table('at_sourcing_requests').update(body.model_dump()).eq('id',str(ident)))
    if not rows: raise HTTPException(404,'Request not found')
    return rows
@router.get('/admin/suppliers')
def admin_suppliers(offset:int=Query(0,ge=0),auth=Depends(get_current_super_admin)):
    return run(supabase.table('at_global_suppliers').select('*').order('name').order('id').range(offset,offset+49))
@router.post('/admin/suppliers')
def add_supplier(body:Supplier,auth=Depends(get_current_super_admin)):
    return run(supabase.table('at_global_suppliers').insert({**body.model_dump(),'verified':False}))
@router.patch('/admin/suppliers/{ident}')
def verify(ident:UUID,body:Verification,auth=Depends(get_current_super_admin)):
    rows=run(supabase.table('at_global_suppliers').update(body.model_dump()).eq('id',str(ident)))
    if not rows: raise HTTPException(404,'Supplier not found')
    return rows
