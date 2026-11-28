from fastapi import APIRouter, HTTPException, Depends

from app.config.supabase import supabase
from app.middleware.auth import get_current_admin


router = APIRouter(
    prefix="/api/supabase",
    tags=["Supabase"]
)


@router.get("/connection")
def test_supabase_connection(admin=Depends(get_current_admin)):
    try:
        response = (
            supabase
            .table("property_categories")
            .select("id, name")
            .limit(1)
            .execute()
        )

        return {
            "success": True,
            "message": (
                "Afro Trust Investments successfully connected "
                "to Supabase using Python."
            ),
            "records_found": len(response.data)
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail={
                "success": False,
                "message": "Supabase connection failed."
            }
        )
