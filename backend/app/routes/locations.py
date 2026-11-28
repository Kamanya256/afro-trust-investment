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
        raise HTTPException(status_code=500, detail="Unable to complete the request.")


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
        raise HTTPException(status_code=500, detail="Unable to complete the request.")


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
        raise HTTPException(status_code=500, detail="Unable to complete the request.")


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
        raise HTTPException(status_code=500, detail="Unable to complete the request.")


# AFRO_EAC_HIERARCHY_V1
# Additional routes only: legacy /countries, /districts, /cities, /areas stay intact.

@router.get("/administrative-units")
def eac_administrative_units(
    country_id: int = Query(..., ge=1),
    parent_id: int | None = Query(None, ge=1),
    unit_type: str | None = Query(None, min_length=1, max_length=60),
    include_legacy: bool = Query(True),
    limit: int = Query(200, ge=1, le=1000),
    offset: int = Query(0, ge=0),
):
    """List roots or children of an administrative unit, with pagination."""
    try:
        if parent_id is not None:
            parent = (supabase.table("administrative_units")
                      .select("id,country_id")
                      .eq("id", parent_id).limit(1).execute().data or [])
            if not parent or parent[0]["country_id"] != country_id:
                raise HTTPException(status_code=404, detail="Parent not found in country")
        q = (supabase.table("administrative_units")
             .select("id,country_id,parent_id,district_id,name,unit_type,official_code,classification_status,is_active,latitude,longitude")
             .eq("country_id", country_id).eq("is_active", True))
        q = q.is_("parent_id", "null") if parent_id is None else q.eq("parent_id", parent_id)
        if unit_type:
            q = q.eq("unit_type", unit_type)
        if not include_legacy:
            q = q.neq("classification_status", "legacy_locality")
        data = q.order("name").range(offset, offset + limit - 1).execute().data or []
        return {"success": True, "data": data, "limit": limit, "offset": offset}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Location lookup unavailable")


@router.get("/administrative-search")
def eac_administrative_search(
    q: str = Query(..., min_length=2, max_length=100),
    country_id: int | None = Query(None, ge=1),
    limit: int = Query(30, ge=1, le=100),
):
    """Search existing locations; legacy locality records remain searchable."""
    try:
        # Escape LIKE wildcards to avoid unexpected broad matching.
        term = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        if len(term) < 2:
            raise HTTPException(status_code=422, detail="Enter at least two characters")
        query = (supabase.table("administrative_units")
                 .select("id,country_id,parent_id,district_id,name,unit_type,classification_status,latitude,longitude")
                 .eq("is_active", True).ilike("name", f"%{term}%"))
        if country_id is not None:
            query = query.eq("country_id", country_id)
        data = query.order("name").limit(limit).execute().data or []
        return {"success": True, "data": data}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Location search unavailable")


@router.get("/administrative-path/{unit_id}")
def eac_administrative_path(unit_id: int):
    """Return a unit and its ancestors, from country root down."""
    try:
        visited = set()
        path = []
        current = unit_id
        country_id = None
        for _ in range(20):
            if current in visited:
                raise HTTPException(status_code=409, detail="Cycle in administrative hierarchy")
            visited.add(current)
            rows = (supabase.table("administrative_units")
                    .select("id,country_id,parent_id,name,unit_type,classification_status")
                    .eq("id", current).limit(1).execute().data or [])
            if not rows:
                raise HTTPException(status_code=404, detail="Administrative unit not found")
            row = rows[0]
            if country_id is not None and row["country_id"] != country_id:
                raise HTTPException(status_code=409, detail="Cross-country hierarchy")
            country_id = row["country_id"]
            path.append(row)
            if row["parent_id"] is None:
                return {"success": True, "country_id": country_id, "data": list(reversed(path))}
            current = row["parent_id"]
        raise HTTPException(status_code=409, detail="Hierarchy exceeds maximum depth")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Location path unavailable")


# EAC administrative hierarchy configuration (additive, read-only).
@router.get("/hierarchy-levels")
def hierarchy_levels(country_id: int = Query(..., ge=1)):
    try:
        response = (
            supabase.table("country_administrative_levels")
            .select("id,country_id,level_order,level_code,level_name,is_required,is_active")
            .eq("country_id", country_id)
            .eq("is_active", True)
            .order("level_order")
            .limit(100)
            .execute()
        )
        return {"success": True, "data": response.data or []}
    except Exception:
        raise HTTPException(status_code=503, detail="Location hierarchy configuration unavailable")
