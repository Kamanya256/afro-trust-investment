-- Apply once in Supabase SQL editor. Existing provider tables are NOT changed.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS public.smartconnect_category_relationships (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source_category_id bigint NOT NULL REFERENCES public.provider_activity_categories(id) ON DELETE CASCADE,
 target_category_id bigint NOT NULL REFERENCES public.provider_activity_categories(id) ON DELETE CASCADE,
 relationship_type text NOT NULL DEFAULT 'complementary',
 relevance_weight numeric(4,3) NOT NULL DEFAULT 0.7 CHECK (relevance_weight BETWEEN 0 AND 1),
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(source_category_id,target_category_id,relationship_type)
);
CREATE INDEX IF NOT EXISTS smartconnect_rel_source_idx ON public.smartconnect_category_relationships(source_category_id) WHERE is_active;
CREATE TABLE IF NOT EXISTS public.smartconnect_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 title varchar(180) NOT NULL,
 description text NOT NULL,
 district_id bigint,
 status varchar(32) NOT NULL DEFAULT 'planning',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS smartconnect_project_owner_idx ON public.smartconnect_projects(owner_user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.smartconnect_project_requirements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES public.smartconnect_projects(id) ON DELETE CASCADE,
 stage varchar(60) NOT NULL,
 requirement varchar(200) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS smartconnect_req_project_idx ON public.smartconnect_project_requirements(project_id);
CREATE TABLE IF NOT EXISTS public.smartconnect_feedback (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 provider_id uuid NOT NULL REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
 query varchar(300) NOT NULL,
 useful boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS smartconnect_feedback_provider_idx ON public.smartconnect_feedback(provider_id,created_at DESC);
ALTER TABLE public.smartconnect_category_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smartconnect_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smartconnect_project_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smartconnect_feedback ENABLE ROW LEVEL SECURITY;
-- Backend service-role client accesses these tables; deny direct client access by default.
-- Relationship seeds are deliberately separate from schema; review category names first.
