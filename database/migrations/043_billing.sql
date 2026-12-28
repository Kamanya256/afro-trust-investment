BEGIN;
CREATE TABLE IF NOT EXISTS public.at_billing_prices (
 code text PRIMARY KEY CHECK(code IN ('professional_monthly','professional_annual','business_monthly','business_annual','enterprise_monthly','enterprise_annual','featured_product','featured_property','featured_service')),
 amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(amount>=0), currency text NOT NULL DEFAULT 'UGX' CHECK(currency ~ '^[A-Z]{3}$'), enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.at_billing_prices(code) SELECT unnest(ARRAY['professional_monthly','professional_annual','business_monthly','business_annual','enterprise_monthly','enterprise_annual','featured_product','featured_property','featured_service']) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.at_billing_invoices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), code text NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), reference text NOT NULL, created_by uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz, payment_reference text, paid_by uuid REFERENCES public.profiles(id), UNIQUE(code,reference), CHECK((paid_at IS NULL AND payment_reference IS NULL AND paid_by IS NULL) OR (paid_at IS NOT NULL AND payment_reference IS NOT NULL AND paid_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS at_billing_payment_unique ON public.at_billing_invoices(payment_reference) WHERE payment_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS at_billing_user_idx ON public.at_billing_invoices(user_id,created_at DESC);
ALTER TABLE public.at_billing_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.at_billing_invoices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_billing_prices,public.at_billing_invoices FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.at_billing_prices TO service_role;
GRANT SELECT,INSERT,UPDATE ON public.at_billing_invoices TO service_role;
CREATE OR REPLACE FUNCTION public.at_issue_billing_invoice(p_actor uuid,p_user uuid,p_code text,p_reference text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v public.at_billing_prices%ROWTYPE; result uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='super_admin' AND is_active) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO v FROM public.at_billing_prices WHERE code=p_code AND enabled AND amount>0 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Price disabled'; END IF;
 INSERT INTO public.at_billing_invoices(user_id,code,amount,currency,reference,created_by) VALUES(p_user,p_code,v.amount,v.currency,p_reference,p_actor) RETURNING id INTO result;
 RETURN result;
END; $$;
REVOKE EXECUTE ON FUNCTION public.at_issue_billing_invoice(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.at_issue_billing_invoice(uuid,uuid,text,text) TO service_role;
COMMIT;
