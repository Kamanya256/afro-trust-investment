from app.config.supabase import supabase

SERVICE_GROUPS = {'construction','home_improvement','professional','property','transport_equipment'}

def approved_activities(provider_id):
    rows = supabase.table('provider_activities').select('activity_category_id,provider_activity_categories!inner(id,name,activity_group,is_active)').eq('provider_id',provider_id).eq('status','approved').eq('provider_activity_categories.is_active',True).execute().data or []
    return [r['provider_activity_categories'] for r in rows]
