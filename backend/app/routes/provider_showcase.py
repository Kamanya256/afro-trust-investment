import logging
from uuid import UUID,uuid4
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user

log=logging.getLogger(__name__)
router=APIRouter(prefix="/api/provider-showcase",tags=["Provider Showcase"])
BUCKET="provider-portfolios"

class ItemIn(BaseModel):
    item_type: str
    title: str=Field(min_length=3,max_length=160)
    description: str=Field(default="",max_length=10000)
    category: str=Field(default="",max_length=120)
    project_status: str|None=None
    location_label: str=Field(default="",max_length=200)
    is_published: bool=False

def my_provider(user):
    try:
        r=supabase.table("provider_profiles").select("id,verification_status,is_active").eq("user_id",str(user.id)).limit(1).execute()
        if not r.data: raise HTTPException(404,"Register a provider profile first")
        return r.data[0]
    except HTTPException: raise
    except Exception:
        log.exception("Provider lookup failed")
        raise HTTPException(500,"Unable to check provider profile")

def own_item(item_id,provider_id):
    r=supabase.table("provider_showcase_items").select("*").eq("id",str(item_id)).eq("provider_id",provider_id).limit(1).execute()
    if not r.data: raise HTTPException(404,"Portfolio entry not found")
    return r.data[0]

def validate(payload,provider):
    if payload.item_type not in ('service','project'): raise HTTPException(422,"Invalid item type")
    if payload.project_status not in (None,'ongoing','completed'): raise HTTPException(422,"Invalid project status")
    if payload.item_type=='service' and payload.project_status: raise HTTPException(422,"Project status applies to projects only")
    if payload.is_published and (provider['verification_status']!='verified' or not provider['is_active']):
        raise HTTPException(403,"Only active verified providers can publish")
    return payload.model_dump()

@router.get('/mine')
def mine(user=Depends(get_current_user)):
    provider=my_provider(user)
    items=supabase.table('provider_showcase_items').select('*').eq('provider_id',provider['id']).order('created_at',desc=True).execute().data or []
    return {'data':items,'provider':provider}

@router.post('/items',status_code=201)
def create(payload:ItemIn,user=Depends(get_current_user)):
    provider=my_provider(user)
    data=validate(payload,provider)
    data['provider_id']=provider['id']
    return {'data':supabase.table('provider_showcase_items').insert(data).execute().data[0]}

@router.patch('/items/{item_id}')
def update(item_id:UUID,payload:ItemIn,user=Depends(get_current_user)):
    provider=my_provider(user)
    own_item(item_id,provider['id'])
    data=validate(payload,provider)
    return {'data':supabase.table('provider_showcase_items').update(data).eq('id',str(item_id)).eq('provider_id',provider['id']).execute().data[0]}

@router.delete('/items/{item_id}')
def delete(item_id:UUID,user=Depends(get_current_user)):
    provider=my_provider(user)
    own_item(item_id,provider['id'])
    images=supabase.table('provider_showcase_images').select('storage_path').eq('item_id',str(item_id)).execute().data or []
    # Delete storage first; failed deletion leaves the database record for retry.
    if images:
        supabase.storage.from_(BUCKET).remove([i['storage_path'] for i in images])
    supabase.table('provider_showcase_items').delete().eq('id',str(item_id)).eq('provider_id',provider['id']).execute()
    return {'success':True}

@router.get('/items/{item_id}/images')
def images(item_id:UUID,user=Depends(get_current_user)):
    provider=my_provider(user)
    own_item(item_id,provider['id'])
    rows=supabase.table('provider_showcase_images').select('*').eq('item_id',str(item_id)).order('sort_order').execute().data or []
    for row in rows:
        row['image_url']=supabase.storage.from_(BUCKET).create_signed_url(row['storage_path'],3600).get('signedURL','')
    return {'data':rows}

@router.post('/items/{item_id}/images',status_code=201)
async def upload(item_id:UUID,file:UploadFile=File(...),user=Depends(get_current_user)):
    provider=my_provider(user)
    own_item(item_id,provider['id'])
    types={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}
    if file.content_type not in types: raise HTTPException(415,'Use JPEG, PNG or WebP')
    data=await file.read(8*1024*1024+1)
    if not data or len(data)>8*1024*1024: raise HTTPException(413,'Image must be 8 MB or smaller')
    magic=(data[:3]==b'\xff\xd8\xff' if file.content_type=='image/jpeg' else data[:8]==b'\x89PNG\r\n\x1a\n' if file.content_type=='image/png' else data[:4]==b'RIFF' and data[8:12]==b'WEBP')
    if not magic: raise HTTPException(415,'File contents do not match image type')
    count=supabase.table('provider_showcase_images').select('id',count='exact').eq('item_id',str(item_id)).execute().count or 0
    if count>=20: raise HTTPException(422,'Maximum 20 images per portfolio item')
    path=f"{provider['id']}/{item_id}/{uuid4().hex}{types[file.content_type]}"
    try:
        supabase.storage.from_(BUCKET).upload(path,data,{'content-type':file.content_type})
        row=supabase.table('provider_showcase_images').insert({'item_id':str(item_id),'storage_path':path,'image_url':'','sort_order':count}).execute().data[0]
        return {'data':row}
    except Exception:
        try: supabase.storage.from_(BUCKET).remove([path])
        except Exception: pass
        log.exception('Portfolio image upload failed')
        raise HTTPException(500,'Image upload failed')

@router.delete('/images/{image_id}')
def delete_image(image_id:UUID,user=Depends(get_current_user)):
    provider=my_provider(user)
    r=supabase.table('provider_showcase_images').select('id,item_id,storage_path').eq('id',str(image_id)).limit(1).execute().data
    if not r: raise HTTPException(404,'Image not found')
    own_item(r[0]['item_id'],provider['id'])
    supabase.storage.from_(BUCKET).remove([r[0]['storage_path']])
    supabase.table('provider_showcase_images').delete().eq('id',str(image_id)).execute()
    return {'success':True}


@router.get("/public/{provider_id}/quotable-services")
def public_quotable_services(provider_id: UUID):
    provider = (
        supabase.table("provider_profiles")
        .select("id,display_name,business_name")
        .eq("id", str(provider_id))
        .eq("verification_status", "verified")
        .eq("is_active", True)
        .limit(1)
        .execute()
        .data or []
    )

    if not provider:
        raise HTTPException(404, "Verified provider not found")

    services = (
        supabase.table("professional_services")
        .select("*")
        .eq("provider_id", str(provider_id))
        .eq("is_active", True)
        .eq("approval_status", "approved")
        .limit(100)
        .execute()
        .data or []
    )

    return {
        "provider": provider[0],
        "data": [
            {
                "id": service["id"],
                "title": (
                    service.get("title")
                    or service.get("name")
                    or service.get("service_name")
                    or "Professional service"
                ),
                "description": service.get("description") or "",
            }
            for service in services
        ],
    }


@router.get('/public/{provider_id}')
def public(provider_id:UUID):
    p=supabase.table('provider_profiles').select('id,display_name,business_name,bio,logo_url,cover_image_url,verification_status,is_active').eq('id',str(provider_id)).eq('verification_status','verified').eq('is_active',True).limit(1).execute().data
    if not p: raise HTTPException(404,'Provider not found')
    items=supabase.table('provider_showcase_items').select('*').eq('provider_id',str(provider_id)).eq('is_published',True).order('created_at',desc=True).execute().data or []
    for item in items:
        imgs=supabase.table('provider_showcase_images').select('id,storage_path,caption').eq('item_id',item['id']).order('sort_order').execute().data or []
        item['images']=[{'id':i['id'],'caption':i['caption'],'url':supabase.storage.from_(BUCKET).create_signed_url(i['storage_path'],3600).get('signedURL','')} for i in imgs]
    return {'provider':p[0],'data':items}
