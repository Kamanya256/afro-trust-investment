BEGIN;
CREATE OR REPLACE FUNCTION public.at_pm_generate_rent(p_owner uuid,p_month date) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE n integer; m date := date_trunc('month',p_month)::date;
BEGIN
 IF p_month IS NULL THEN RAISE EXCEPTION 'Month required'; END IF;
 INSERT INTO public.at_pm_rent(owner_id,lease_id,due_on,amount)
 SELECT l.owner_id,l.id,d.due,l.monthly_rent FROM public.at_pm_leases l
 CROSS JOIN LATERAL (SELECT m + least(extract(day from l.starts_on)::int-1, ((m+interval '1 month')::date-m)-1) AS due) d
 WHERE l.owner_id=p_owner AND d.due BETWEEN l.starts_on AND l.ends_on
 AND NOT EXISTS (SELECT 1 FROM public.at_pm_rent r WHERE r.lease_id=l.id AND r.due_on>=m AND r.due_on<(m+interval '1 month')::date)
 ON CONFLICT(lease_id,due_on) DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.at_pm_statement(p_owner uuid,p_from date,p_to date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
WITH charges AS (SELECT u.currency,sum(r.amount) AS billed FROM public.at_pm_rent r JOIN public.at_pm_leases l ON l.id=r.lease_id JOIN public.at_pm_units u ON u.id=l.unit_id WHERE r.owner_id=p_owner AND r.due_on BETWEEN p_from AND p_to GROUP BY u.currency),
 receipts AS (SELECT u.currency,sum(p.amount) AS received FROM public.at_pm_payments p JOIN public.at_pm_rent r ON r.id=p.rent_id JOIN public.at_pm_leases l ON l.id=r.lease_id JOIN public.at_pm_units u ON u.id=l.unit_id WHERE p.owner_id=p_owner AND p.received_on BETWEEN p_from AND p_to GROUP BY u.currency),
 balances AS (SELECT u.currency,sum(r.amount-coalesce((SELECT sum(p.amount) FROM public.at_pm_payments p WHERE p.rent_id=r.id AND p.received_on<=p_to),0)) AS outstanding FROM public.at_pm_rent r JOIN public.at_pm_leases l ON l.id=r.lease_id JOIN public.at_pm_units u ON u.id=l.unit_id WHERE r.owner_id=p_owner AND r.due_on<=p_to GROUP BY u.currency),
 currencies AS (SELECT DISTINCT currency FROM public.at_pm_units WHERE owner_id=p_owner)
 SELECT coalesce(jsonb_agg(jsonb_build_object('currency',c.currency,'billed',coalesce(billed,0),'received',coalesce(received,0),'outstanding_as_of_end',coalesce(outstanding,0)) ORDER BY c.currency),'[]'::jsonb) FROM currencies c LEFT JOIN charges USING(currency) LEFT JOIN receipts USING(currency) LEFT JOIN balances USING(currency);
$$;
REVOKE EXECUTE ON FUNCTION public.at_pm_generate_rent(uuid,date),public.at_pm_statement(uuid,date,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.at_pm_generate_rent(uuid,date),public.at_pm_statement(uuid,date,date) TO service_role;
COMMIT;
