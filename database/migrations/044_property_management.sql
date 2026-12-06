BEGIN;
CREATE TABLE public.at_pm_units (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id), property_name text NOT NULL, unit_name text NOT NULL, currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), created_at timestamptz DEFAULT now(), UNIQUE(owner_id,id), UNIQUE(owner_id,property_name,unit_name));
CREATE TABLE public.at_pm_leases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, unit_id uuid NOT NULL, tenant_name text NOT NULL, tenant_contact text, starts_on date NOT NULL, ends_on date NOT NULL CHECK(ends_on>=starts_on), monthly_rent numeric(14,2) NOT NULL CHECK(monthly_rent>0), deposit numeric(14,2) NOT NULL DEFAULT 0 CHECK(deposit>=0), UNIQUE(owner_id,id), FOREIGN KEY(owner_id,unit_id) REFERENCES public.at_pm_units(owner_id,id));
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
ALTER TABLE public.at_pm_leases ADD CONSTRAINT at_pm_no_overlap EXCLUDE USING gist (unit_id WITH =, daterange(starts_on,ends_on,'[]') WITH &&);
CREATE TABLE public.at_pm_rent (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, lease_id uuid NOT NULL, due_on date NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0), UNIQUE(owner_id,id), UNIQUE(lease_id,due_on), FOREIGN KEY(owner_id,lease_id) REFERENCES public.at_pm_leases(owner_id,id));
CREATE TABLE public.at_pm_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, rent_id uuid NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0), reference text NOT NULL, received_on date NOT NULL, UNIQUE(owner_id,reference), FOREIGN KEY(owner_id,rent_id) REFERENCES public.at_pm_rent(owner_id,id));
CREATE TABLE public.at_pm_maintenance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, unit_id uuid NOT NULL, description text NOT NULL, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','completed')), expense numeric(14,2) NOT NULL DEFAULT 0 CHECK(expense>=0), created_at timestamptz DEFAULT now(), FOREIGN KEY(owner_id,unit_id) REFERENCES public.at_pm_units(owner_id,id));
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['at_pm_units','at_pm_leases','at_pm_rent','at_pm_payments','at_pm_maintenance'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t); EXECUTE format('GRANT SELECT,INSERT ON public.%I TO service_role',t); EXECUTE format('CREATE INDEX ON public.%I(owner_id)',t); END LOOP; END $$;
GRANT UPDATE(status,expense) ON public.at_pm_maintenance TO service_role;
CREATE FUNCTION public.at_pm_record_payment(p_owner uuid,p_rent uuid,p_amount numeric,p_reference text,p_date date) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v numeric; r uuid; BEGIN
SELECT amount INTO v FROM public.at_pm_rent WHERE id=p_rent AND owner_id=p_owner FOR UPDATE;
IF NOT FOUND OR p_amount<=0 OR p_amount>v-COALESCE((SELECT sum(amount) FROM public.at_pm_payments WHERE rent_id=p_rent),0) THEN RAISE EXCEPTION 'Invalid payment'; END IF;
INSERT INTO public.at_pm_payments(owner_id,rent_id,amount,reference,received_on) VALUES(p_owner,p_rent,p_amount,p_reference,p_date) RETURNING id INTO r; RETURN r; END $$;
GRANT UPDATE ON public.at_pm_rent TO service_role;
REVOKE EXECUTE ON FUNCTION public.at_pm_record_payment(uuid,uuid,numeric,text,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.at_pm_record_payment(uuid,uuid,numeric,text,date) TO service_role;
COMMIT;
