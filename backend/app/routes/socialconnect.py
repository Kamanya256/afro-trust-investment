"""Afro Trust SocialConnect foundation. Backend service role required."""
from urllib.parse import urlparse, parse_qs
from uuid import UUID
import re
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_user, get_user_profile

router = APIRouter(prefix='/api/socialconnect', tags=['SocialConnect'])
PLATFORMS = {'youtube': {'youtube.com','www.youtube.com','m.youtube.com','youtu.be'},
 'facebook': {'facebook.com','www.facebook.com','m.facebook.com'},
 'instagram': {'instagram.com','www.instagram.com'},
 'tiktok': {'tiktok.com','www.tiktok.com'},
 'linkedin': {'linkedin.com','www.linkedin.com'},
 'x': {'x.com','www.x.com','twitter.com','www.twitter.com'}}

def identity(user):
    get_user_profile(str(user.id))
    return str(user.id)

def safe_url(value, platform):
    try:
        p = urlparse(value.strip())
        host = (p.hostname or '').lower()
        if p.scheme != 'https' or host not in PLATFORMS[platform] or p.username or p.password or p.port:
            raise ValueError()
        return p.geturl()
    except (ValueError, KeyError):
        raise HTTPException(422, 'Unsupported or unsafe social URL')

def youtube_id(url):
    p = urlparse(safe_url(url, 'youtube'))
    host = (p.hostname or '').lower()
    if host == 'youtu.be':
        candidate = p.path.strip('/').split('/')[0]
    elif p.path == '/watch':
        candidate = parse_qs(p.query).get('v', [''])[0]
    else:
        match = re.fullmatch(r'/(?:shorts|embed|live)/([A-Za-z0-9_-]{11})/?', p.path)
        candidate = match.group(1) if match else ''
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', candidate):
        raise HTTPException(422, 'Provide a valid YouTube video URL')
    return candidate

def owned(user_id, target_type, target_id):
    # Deliberately narrow: broker and property ownership are confirmed from known schema.
    if target_type == 'broker':
        q = supabase.table('brokers').select('id').eq('id',target_id).eq('user_id',user_id).limit(1).execute()
    elif target_type == 'property':
        q = supabase.table('properties').select('id,broker_id').eq('id',target_id).limit(1).execute()
        if not q.data: return False
        broker_id = q.data[0].get('broker_id')
        if not broker_id: return False
        q = supabase.table('brokers').select('id').eq('id',broker_id).eq('user_id',user_id).limit(1).execute()
    elif target_type == 'provider':
        q = supabase.table('provider_profiles').select('id').eq('id',target_id).eq('user_id',user_id).limit(1).execute()
    elif target_type == 'portfolio':
        q = supabase.table('provider_showcase_items').select('provider_id').eq('id',target_id).limit(1).execute()
        if not q.data: return False
        return owned(user_id,'provider',q.data[0]['provider_id'])
    else:
        # Supplier ownership needs confirmation against live schema; fail closed.
        return False
    return bool(q.data)

class AccountIn(BaseModel):
    platform: str
    profile_url: str = Field(max_length=1000)
    handle: str = Field(default='',max_length=120)
    is_public: bool = False

class VideoIn(BaseModel):
    video_url: str = Field(max_length=1000)
    title: str = Field(default='',max_length=200)
    description: str = Field(default='',max_length=2000)
    account_id: UUID | None = None

class LinkIn(BaseModel):
    target_type: str
    target_id: UUID

class Decision(BaseModel):
    action: str

@router.get('/accounts')
def my_accounts(user=Depends(get_current_user)):
    return {'data': supabase.table('socialconnect_accounts').select('id,platform,handle,profile_url,status,auto_sync,created_at,is_public').eq('user_id',identity(user)).order('created_at',desc=True).execute().data or []}

@router.post('/accounts',status_code=201)
def add_account(payload:AccountIn,user=Depends(get_current_user)):
    if payload.platform not in PLATFORMS: raise HTTPException(422,'Unsupported platform')
    url = safe_url(payload.profile_url,payload.platform)
    result = supabase.table('socialconnect_accounts').insert({'user_id':identity(user),'platform':payload.platform,'profile_url':url,'handle':payload.handle.strip(),'is_public':payload.is_public}).execute()
    return {'data':result.data[0]}

@router.delete('/accounts/{account_id}')
def delete_account(account_id:UUID,user=Depends(get_current_user)):
    supabase.table('socialconnect_accounts').delete().eq('id',str(account_id)).eq('user_id',identity(user)).execute()
    return {'success':True}

@router.get('/videos')
def my_videos(user=Depends(get_current_user)):
    return {'data':supabase.table('socialconnect_videos').select('*').eq('user_id',identity(user)).order('created_at',desc=True).limit(100).execute().data or []}

@router.post('/videos',status_code=201)
def add_video(payload:VideoIn,user=Depends(get_current_user)):
    video_id = youtube_id(payload.video_url)
    if payload.account_id:
        a = supabase.table('socialconnect_accounts').select('id,platform').eq('id',str(payload.account_id)).eq('user_id',identity(user)).limit(1).execute().data
        if not a or a[0]['platform']!='youtube': raise HTTPException(403,'Account not owned or not YouTube')
    row={'user_id':identity(user),'account_id':str(payload.account_id) if payload.account_id else None,'platform':'youtube','external_id':video_id,'video_url':f'https://www.youtube.com/watch?v={video_id}','title':payload.title.strip(),'description':payload.description.strip(),'moderation_status':'pending'}
    result=supabase.table('socialconnect_videos').upsert(row,on_conflict='user_id,platform,external_id').execute()
    return {'data':result.data[0]}

@router.post('/videos/{video_id}/links',status_code=201)
def link_video(video_id:UUID,payload:LinkIn,user=Depends(get_current_user)):
    v=supabase.table('socialconnect_videos').select('id').eq('id',str(video_id)).eq('user_id',identity(user)).limit(1).execute().data
    if not v: raise HTTPException(404,'Video not found')
    if payload.target_type not in ('broker','property','provider','portfolio','supplier_product') or not owned(identity(user),payload.target_type,str(payload.target_id)):
        raise HTTPException(403,'Target not owned or integration unavailable')
    result=supabase.table('socialconnect_video_links').upsert({'video_id':str(video_id),'target_type':payload.target_type,'target_id':str(payload.target_id)},on_conflict='video_id,target_type,target_id').execute()
    return {'data':result.data[0]}

@router.get('/public/videos')
def public_videos(target_type:str|None=None,target_id:UUID|None=None,limit:int=Query(default=24,ge=1,le=100)):
    if (target_type is None) != (target_id is None): raise HTTPException(422,'Specify both target_type and target_id')
    if target_type:
        if target_type not in ('broker','property','provider','portfolio','supplier_product'): raise HTTPException(422,'Invalid target')
        links=supabase.table('socialconnect_video_links').select('video_id').eq('target_type',target_type).eq('target_id',str(target_id)).limit(200).execute().data or []
        ids=[x['video_id'] for x in links]
        if not ids: return {'data':[]}
        q=supabase.table('socialconnect_videos').select('id,platform,external_id,video_url,title,description,created_at').eq('moderation_status','approved').in_('id',ids)
    else:
        q=supabase.table('socialconnect_videos').select('id,platform,external_id,video_url,title,description,created_at').eq('moderation_status','approved')
    return {'data':q.order('created_at',desc=True).limit(limit).execute().data or []}

@router.get('/admin/pending')
def pending(user=Depends(get_current_user)):
    role=supabase.table('profiles').select('role').eq('id',identity(user)).limit(1).execute().data
    if not role or role[0]['role'] not in ('admin','super_admin'): raise HTTPException(403,'Admin required')
    return {'data':supabase.table('socialconnect_videos').select('*').eq('moderation_status','pending').order('created_at',desc=True).limit(100).execute().data or []}

@router.post('/admin/videos/{video_id}/moderate')
def moderate(video_id:UUID,payload:Decision,user=Depends(get_current_user)):
    role=supabase.table('profiles').select('role').eq('id',identity(user)).limit(1).execute().data
    if not role or role[0]['role'] not in ('admin','super_admin'): raise HTTPException(403,'Admin required')
    if payload.action not in ('approved','rejected','pending'): raise HTTPException(422,'Invalid decision')
    result=supabase.table('socialconnect_videos').update({'moderation_status':payload.action}).eq('id',str(video_id)).execute().data
    if not result: raise HTTPException(404,'Video not found')
    supabase.table('socialconnect_moderation_log').insert({'video_id':str(video_id),'moderator_id':identity(user),'action':payload.action}).execute()
    return {'data':result[0]}

@router.patch('/accounts/{account_id}')
def update_account(account_id:UUID,payload:AccountIn,user=Depends(get_current_user)):
    uid=identity(user)
    url=safe_url(payload.profile_url,payload.platform)
    rows=supabase.table('socialconnect_accounts').select('platform,profile_url,status').eq('id',str(account_id)).eq('user_id',uid).execute().data or []
    if not rows: raise HTTPException(404,'Account not found')
    old=rows[0]
    if old['platform']!=payload.platform: raise HTTPException(422,'Platform cannot be changed; add another account instead')
    changes={'profile_url':url,'handle':payload.handle.strip(),'is_public':payload.is_public}
    if old['profile_url']!=url: changes.update(status='unverified',auto_sync=False)
    result=supabase.table('socialconnect_accounts').update(changes).eq('id',str(account_id)).eq('user_id',uid).execute().data
    return {'data':result[0]}

@router.delete('/videos/{video_id}')
def remove_video(video_id:UUID,user=Depends(get_current_user)):
    supabase.table('socialconnect_videos').delete().eq('id',str(video_id)).eq('user_id',identity(user)).execute()
    return {'success':True}

@router.get('/public/profile/{kind}/{target_id}')
def public_social_profile(kind:str,target_id:UUID):
    if kind not in ('broker','provider'): raise HTTPException(404,'Profile unavailable')
    q=supabase.table('brokers' if kind=='broker' else 'provider_profiles').select('user_id').eq('id',str(target_id)).eq('verification_status','verified')
    if kind=='provider': q=q.eq('is_active',True)
    rows=q.limit(1).execute().data or []
    if not rows: raise HTTPException(404,'Profile unavailable')
    uid=rows[0]['user_id']
    try: get_user_profile(uid)
    except HTTPException: raise HTTPException(404,'Profile unavailable')
    accounts=supabase.table('socialconnect_accounts').select('platform,handle,profile_url,status').eq('user_id',uid).eq('is_public',True).neq('status','disabled').limit(100).execute().data or []
    links=supabase.table('socialconnect_video_links').select('video_id').eq('target_type',kind).eq('target_id',str(target_id)).limit(200).execute().data or []
    ids=[x['video_id'] for x in links]
    videos=supabase.table('socialconnect_videos').select('id,external_id,title').eq('user_id',uid).eq('moderation_status','approved').in_('id',ids).limit(24).execute().data if ids else []
    return {'accounts':accounts,'videos':videos}

@router.get('/my-targets')
def my_targets(user=Depends(get_current_user)):
    uid=identity(user)
    targets=[]
    for kind,table,field in [('broker','brokers','public_name'),('provider','provider_profiles','display_name')]:
        for row in supabase.table(table).select('id,'+field).eq('user_id',uid).execute().data or []:
            targets.append({'kind':kind,'id':row['id'],'name':row.get(field) or kind.title()})
    return {'data':targets}
