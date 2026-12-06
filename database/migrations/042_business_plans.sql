BEGIN;
CREATE TABLE IF NOT EXISTS public.at_business_plan_interest (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 plan text NOT NULL CHECK(plan IN ('free','professional','business','enterprise')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.at_business_plan_interest ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_business_plan_interest FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.at_business_plan_interest TO service_role;
COMMIT;
