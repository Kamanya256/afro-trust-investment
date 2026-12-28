BEGIN;
CREATE TABLE IF NOT EXISTS public.at_pm_cash_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, lease_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('deposit_received','deposit_refunded','operating_expense','management_fee')),
 amount numeric(14,2) NOT NULL CHECK(amount>0), occurred_on date NOT NULL,
 reference text NOT NULL CHECK(length(btrim(reference))>0), notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,reference),
 FOREIGN KEY(owner_id,lease_id) REFERENCES public.at_pm_leases(owner_id,id));
ALTER TABLE public.at_pm_cash_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_pm_cash_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.at_pm_cash_events TO service_role;
CREATE INDEX IF NOT EXISTS at_pm_cash_owner_date ON public.at_pm_cash_events(owner_id,occurred_on);
CREATE OR REPLACE FUNCTION public.at_pm_cash_record(p_owner uuid,p_lease uuid,p_kind text,p_amount numeric,p_date date,p_reference text,p_notes text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE agreed numeric; held numeric; received numeric; result uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_lease::text,0));
 SELECT deposit INTO agreed FROM public.at_pm_leases WHERE id=p_lease AND owner_id=p_owner;
 IF NOT FOUND OR p_amount IS NULL OR p_amount<=0 THEN RAISE EXCEPTION 'Invalid record'; END IF;
 SELECT coalesce(sum(amount) FILTER(WHERE kind='deposit_received'),0),coalesce(sum(CASE WHEN kind='deposit_received' THEN amount WHEN kind='deposit_refunded' THEN -amount ELSE 0 END),0) INTO received,held FROM public.at_pm_cash_events WHERE lease_id=p_lease AND owner_id=p_owner;
 IF p_kind='deposit_received' AND received+p_amount>agreed OR p_kind='deposit_refunded' AND p_amount>held THEN RAISE EXCEPTION 'Deposit limit exceeded'; END IF;
 INSERT INTO public.at_pm_cash_events(owner_id,lease_id,kind,amount,occurred_on,reference,notes) VALUES(p_owner,p_lease,p_kind,p_amount,p_date,btrim(p_reference),p_notes) RETURNING id INTO result;
 RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.at_pm_cash_record(uuid,uuid,text,numeric,date,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.at_pm_cash_record(uuid,uuid,text,numeric,date,text,text) TO service_role;
COMMIT;
