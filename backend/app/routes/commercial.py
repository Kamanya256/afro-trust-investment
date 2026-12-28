from decimal import Decimal
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.config.supabase import supabase
from app.middleware.auth import get_current_super_admin
router = APIRouter(prefix="/api/commercial", tags=["Commercial operations"])
class Settings(BaseModel):
    commission_percent: Decimal = Field(ge=0, le=100, max_digits=5, decimal_places=2)
@router.get("/summary")
def summary(auth=Depends(get_current_super_admin)):
    return supabase.rpc("at_commercial_summary", {}).execute().data
@router.put("/settings")
def settings(payload: Settings, auth=Depends(get_current_super_admin)):
    supabase.table("at_commercial_settings").update({"commission_percent": str(payload.commission_percent), "updated_at": datetime.now(timezone.utc).isoformat()}).eq("id", 1).execute()
    return {"success": True}
