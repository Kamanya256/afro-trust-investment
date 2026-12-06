from typing import Literal
from decimal import Decimal
from uuid import UUID
from datetime import datetime,timezone
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user,get_current_super_admin
router=APIRouter(prefix='/api/billing',tags=['Billing'])
class Price(BaseModel):
    amount: Decimal=Field(ge=0,le=999999999999,decimal_places=2)
    currency: str=Field(pattern='^[A-Z]{3}$')
    enabled: bool=False
class Issue(BaseModel):
    user_id: UUID
    code: str=Field(min_length=1,max_length=50)
    reference: str=Field(min_length=1,max_length=120)
class Payment(BaseModel):
    reference: str=Field(min_length=1,max_length=120)
@router.get('/prices')
def prices(user=Depends(get_current_user)):
    return supabase.table('at_billing_prices').select('*').order('code').execute().data
@router.get('/mine')
def mine(user=Depends(get_current_user),offset:int=0):
    if offset<0: raise HTTPException(400,'Invalid offset')
    return supabase.table('at_billing_invoices').select('id,code,amount,currency,reference,created_at,paid_at').eq('user_id',str(user.id)).order('created_at',desc=True).range(offset,offset+49).execute().data
@router.get('/admin')
def admin(user=Depends(get_current_super_admin),offset:int=0):
    if offset<0: raise HTTPException(400,'Invalid offset')
    return supabase.table('at_billing_invoices').select('*').order('created_at',desc=True).range(offset,offset+49).execute().data
@router.put('/prices/{code}')
def price(code:str,p:Price,user=Depends(get_current_super_admin)):
    if p.enabled and p.amount<=0: raise HTTPException(400,'Positive price required')
    return supabase.table('at_billing_prices').update({'amount':str(p.amount),'currency':p.currency,'enabled':p.enabled}).eq('code',code).execute().data
@router.post('/issue')
def issue(p:Issue,user=Depends(get_current_super_admin)):
    if not p.reference.strip(): raise HTTPException(400,'Agreement reference required')
    try: return {'id':supabase.rpc('at_issue_billing_invoice',{'p_actor':str(user['profile']['id']),'p_user':str(p.user_id),'p_code':p.code,'p_reference':p.reference.strip()}).execute().data}
    except Exception: raise HTTPException(409,'Invoice could not be issued. Check price, account and unique reference.')
@router.post('/paid/{ident}')
def paid(ident:UUID,p:Payment,user=Depends(get_current_super_admin)):
    if not p.reference.strip(): raise HTTPException(400,'Payment reference required')
    try: rows=supabase.table('at_billing_invoices').update({'paid_at':datetime.now(timezone.utc).isoformat(),'paid_by':str(user['profile']['id']),'payment_reference':p.reference.strip()}).eq('id',str(ident)).is_('paid_at','null').execute().data
    except Exception: raise HTTPException(409,'Payment reference already used or update failed')
    if not rows: raise HTTPException(409,'Invoice missing or already paid')
    return {'success':True}
