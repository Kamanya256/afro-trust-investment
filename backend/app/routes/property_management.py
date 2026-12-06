from datetime import date
from decimal import Decimal
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user
router=APIRouter(prefix='/api/property-management',tags=['Property management'])
class Unit(BaseModel):
    property_name:str=Field(min_length=1,max_length=160)
    unit_name:str=Field(min_length=1,max_length=100)
    currency:str=Field(pattern='^[A-Z]{3}$')
class Lease(BaseModel):
    unit_id:UUID
    tenant_name:str=Field(min_length=1,max_length=160)
    tenant_contact:str=Field(default='',max_length=150)
    starts_on:date
    ends_on:date
    monthly_rent:Decimal=Field(gt=0,max_digits=14,decimal_places=2)
    deposit:Decimal=Field(default=0,ge=0,max_digits=14,decimal_places=2)
class Rent(BaseModel):
    lease_id:UUID
    due_on:date
class Payment(BaseModel):
    rent_id:UUID
    amount:Decimal=Field(gt=0,max_digits=14,decimal_places=2)
    reference:str=Field(min_length=1,max_length=120)
    received_on:date
class Maintenance(BaseModel):
    unit_id:UUID
    description:str=Field(min_length=1,max_length=2000)
class Update(BaseModel):
    status:Literal['open','in_progress','completed']
    expense:Decimal=Field(ge=0,max_digits=14,decimal_places=2)
def insert(table,p,user):
    try: return supabase.table('at_pm_'+table).insert(dict(p,owner_id=str(user.id))).execute().data
    except Exception: raise HTTPException(409,'Record could not be saved. Check ownership, dates and duplicate references.')
class GenerateRent(BaseModel):
    month:date
@router.post('/generate-month')
def generate_month(p:GenerateRent,user=Depends(get_current_user)):
    return {'created':supabase.rpc('at_pm_generate_rent',{'p_owner':str(user.id),'p_month':p.month.isoformat()}).execute().data}
@router.get('/statement')
def statement(start:date,end:date,user=Depends(get_current_user)):
    if end<start: raise HTTPException(400,'Invalid reporting period')
    return supabase.rpc('at_pm_statement',{'p_owner':str(user.id),'p_from':start.isoformat(),'p_to':end.isoformat()}).execute().data
class CashEvent(BaseModel):
    lease_id:UUID
    kind:Literal['deposit_received','deposit_refunded','operating_expense','management_fee']
    amount:Decimal=Field(gt=0,max_digits=14,decimal_places=2)
    occurred_on:date
    reference:str=Field(min_length=1,max_length=120)
    notes:str=Field(default='',max_length=1000)
@router.get('/cash-events')
def cash_events(offset:int=0,user=Depends(get_current_user)):
    if offset<0: raise HTTPException(400,'Invalid offset')
    return supabase.table('at_pm_cash_events').select('*').eq('owner_id',str(user.id)).order('occurred_on',desc=True).order('id').range(offset,offset+99).execute().data
@router.post('/cash-events')
def cash_record(p:CashEvent,user=Depends(get_current_user)):
    try:
        return supabase.rpc('at_pm_cash_record',{'p_owner':str(user.id),'p_lease':str(p.lease_id),'p_kind':p.kind,'p_amount':str(p.amount),'p_date':p.occurred_on.isoformat(),'p_reference':p.reference,'p_notes':p.notes}).execute().data
    except Exception: raise HTTPException(409,'Check lease, deposit balance and unique reference')
@router.get('/lease-expiry')
def lease_expiry(user=Depends(get_current_user)):
    from datetime import timedelta
    today=date.today()
    return supabase.table('at_pm_leases').select('id,tenant_name,unit_id,ends_on').eq('owner_id',str(user.id)).gte('ends_on',today.isoformat()).lte('ends_on',(today+timedelta(days=30)).isoformat()).order('ends_on').limit(100).execute().data

@router.get('/{kind}')
def listing(kind:Literal['units','leases','rent','payments','maintenance'],offset:int=0,user=Depends(get_current_user)):
    if offset<0: raise HTTPException(400,'Invalid offset')
    return supabase.table('at_pm_'+kind).select('*').eq('owner_id',str(user.id)).order('id').range(offset,offset+99).execute().data
@router.post('/units')
def unit(p:Unit,user=Depends(get_current_user)): return insert('units',p.model_dump(mode='json'),user)
@router.post('/leases')
def lease(p:Lease,user=Depends(get_current_user)):
    if p.ends_on<p.starts_on: raise HTTPException(400,'Invalid lease dates')
    return insert('leases',p.model_dump(mode='json'),user)
@router.post('/rent')
def rent(p:Rent,user=Depends(get_current_user)):
    rows=supabase.table('at_pm_leases').select('*').eq('owner_id',str(user.id)).eq('id',str(p.lease_id)).execute().data
    if not rows: raise HTTPException(404,'Lease not found')
    l=rows[0]
    if not l['starts_on']<=p.due_on.isoformat()<=l['ends_on']: raise HTTPException(400,'Due date outside lease')
    return insert('rent',dict(p.model_dump(mode='json'),amount=str(l['monthly_rent'])),user)
@router.post('/payments')
def payment(p:Payment,user=Depends(get_current_user)):
    try: return supabase.rpc('at_pm_record_payment',{'p_owner':str(user.id),'p_rent':str(p.rent_id),'p_amount':str(p.amount),'p_reference':p.reference.strip(),'p_date':p.received_on.isoformat()}).execute().data
    except Exception: raise HTTPException(409,'Payment exceeds balance, duplicate reference or invalid rent record')
@router.post('/maintenance')
def maintenance(p:Maintenance,user=Depends(get_current_user)): return insert('maintenance',p.model_dump(mode='json'),user)
@router.patch('/maintenance/{ident}')
def update(ident:UUID,p:Update,user=Depends(get_current_user)):
    rows=supabase.table('at_pm_maintenance').update(p.model_dump(mode='json')).eq('owner_id',str(user.id)).eq('id',str(ident)).execute().data
    if not rows: raise HTTPException(404,'Maintenance record not found')
    return rows
