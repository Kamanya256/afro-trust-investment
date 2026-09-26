from fastapi import APIRouter,HTTPException
from app.config.supabase import supabase
from app.models.auth import RegisterRequest,LoginRequest
router=APIRouter(prefix='/api/auth',tags=['Authentication'])
def require_client():
    if supabase is None: raise HTTPException(503,'Supabase is not configured. Add credentials to backend/.env.')
@router.post('/register',status_code=201)
def register(payload:RegisterRequest):
    require_client()
    try:
        result=supabase.auth.admin.create_user({'email':payload.email,'password':payload.password,'email_confirm':True,'user_metadata':{'full_name':payload.full_name,'phone':payload.phone,'whatsapp_number':payload.whatsapp_number or payload.phone,'role':payload.role}})
        return {'success':True,'message':'Account created successfully.','data':{'user_id':str(result.user.id),'email':result.user.email,'role':payload.role}}
    except Exception as exc: raise HTTPException(400,str(exc))
@router.post('/login')
def login(payload:LoginRequest):
    require_client()
    try:
        result=supabase.auth.sign_in_with_password({'email':payload.email,'password':payload.password})
        return {'success':True,'access_token':result.session.access_token,'refresh_token':result.session.refresh_token,'user':{'id':str(result.user.id),'email':result.user.email}}
    except Exception as exc: raise HTTPException(401,str(exc))
