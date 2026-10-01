from fastapi import APIRouter, HTTPException, Query

from app.config.supabase import supabase


router = APIRouter(
    prefix="/api/locations",
    tags=["Locations"],
)


@router.get("/countries")
def countries():
    try:
        result = (
            supabase.table("countries")
            .select("id,name")
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/districts")
def districts(
    country_id: int = Query(..., ge=1),
):
    try:
        result = (
            supabase.table("districts")
            .select("id,country_id,name")
            .eq("country_id", country_id)
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/cities")
def cities(
    district_id: int = Query(..., ge=1),
):
    try:
        result = (
            supabase.table("cities")
            .select("id,district_id,name")
            .eq("district_id", district_id)
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/areas")
def areas(
    city_id: int = Query(..., ge=1),
):
    try:
        result = (
            supabase.table("areas")
            .select("id,city_id,name,latitude,longitude")
            .eq("city_id", city_id)
            .order("name")
            .execute()
        )

        return {
            "success": True,
            "data": result.data or [],
        }

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
