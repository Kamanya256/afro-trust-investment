BEGIN;
CREATE OR REPLACE FUNCTION public.at_has_approved_activity(p_user_id uuid, p_activity_group text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.profiles u
 JOIN public.provider_profiles pp ON pp.user_id = u.id
 JOIN public.provider_activities pa ON pa.provider_id = pp.id
 JOIN public.provider_activity_categories pac ON pac.id = pa.activity_category_id
 WHERE u.id = p_user_id AND u.is_active IS TRUE
 AND pp.is_active IS TRUE AND pp.verification_status = 'verified'
 AND pa.status = 'approved' AND pac.is_active IS TRUE
 AND pac.activity_group = p_activity_group
 );
$$;
REVOKE EXECUTE ON FUNCTION public.at_has_approved_activity(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.at_has_approved_activity(uuid,text) TO service_role;
COMMIT;
