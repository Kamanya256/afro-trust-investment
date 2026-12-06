from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from app.config.supabase import supabase
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])
FIELDS = "id,category,event_type,title,message,entity_type,entity_id,action_url,priority,created_at,read_at,archived_at"

def owned(user):
    return supabase.table("at_notifications")

def now():
    return datetime.now(timezone.utc).isoformat()

@router.get("")
def listing(archived: bool = False, category: str | None = None, offset: int = Query(0, ge=0), limit: int = Query(30, ge=1, le=100), user=Depends(get_current_user)):
    q = owned(user).select(FIELDS).eq("user_id", str(user.id))
    q = q.not_.is_("archived_at", "null") if archived else q.is_("archived_at", "null")
    if category:
        q = q.eq("category", category)
    rows = q.order("created_at", desc=True).order("id", desc=True).range(offset, offset+limit-1).execute().data or []
    return {"data": rows}

@router.get("/unread-count")
def unread(user=Depends(get_current_user)):
    result = owned(user).select("id", count="exact", head=True).eq("user_id", str(user.id)).is_("read_at", "null").is_("archived_at", "null").execute()
    return {"count": result.count or 0}

@router.post("/read-all")
def read_all(user=Depends(get_current_user)):
    owned(user).update({"read_at": now()}).eq("user_id", str(user.id)).is_("read_at", "null").is_("archived_at", "null").execute()
    return {"success": True}

@router.patch("/{ident}/read")
def read(ident: UUID, user=Depends(get_current_user)):
    rows = owned(user).update({"read_at": now()}).eq("user_id", str(user.id)).eq("id", str(ident)).execute().data
    if not rows:
        raise HTTPException(404, "Notification not found")
    return {"success": True}

@router.patch("/{ident}/archive")
def archive(ident: UUID, restore: bool = False, user=Depends(get_current_user)):
    rows = owned(user).update({"archived_at": None if restore else now()}).eq("user_id", str(user.id)).eq("id", str(ident)).execute().data
    if not rows:
        raise HTTPException(404, "Notification not found")
    return {"success": True}
