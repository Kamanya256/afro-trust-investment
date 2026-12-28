BEGIN;
CREATE TABLE IF NOT EXISTS public.at_investment_research (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE NOT NULL, title text NOT NULL, sector text NOT NULL, country text NOT NULL, summary text NOT NULL, body text NOT NULL, sources jsonb NOT NULL DEFAULT '[]', image_url text NOT NULL DEFAULT '', match_query text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')), author_id uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz);
ALTER TABLE public.at_investment_research ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_investment_research FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.at_investment_research TO service_role;
CREATE INDEX IF NOT EXISTS at_research_public_idx ON public.at_investment_research(status,published_at DESC);
COMMIT;
