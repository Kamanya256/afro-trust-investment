# Afro Trust SmartConnect — integrated foundation

## Scope implemented
- Search verified/active providers with approved activities using the existing Supabase tables.
- Category relationship graph and deterministic matching with explanation labels.
- Public `/smartconnect` React route and responsive styling.
- Authenticated project creation, project list, requirements API and feedback endpoint.
- House-construction project-team stage templates.
- Existing supplier registration, marketplace and business documents remain unchanged.

## Setup
1. BACK UP your database. Review `sql/002_smartconnect.sql` in the Supabase SQL Editor before executing it. It assumes existing `provider_activity_categories.id` is bigint and `provider_profiles.id` is uuid; confirm those types first. Do not run if mismatched.
2. Create category relationships through the SQL editor after reviewing the existing category IDs. Example:
   `INSERT INTO public.smartconnect_category_relationships(source_category_id,target_category_id,relationship_type,relevance_weight) VALUES (<plumbing_materials_id>,<plumber_id>,'installation',1.0) ON CONFLICT DO NOTHING;`
3. Restart FastAPI and Vite; navigate to `/smartconnect`.
4. Check `/api/health`, `/api/smartconnect/categories`, `/api/smartconnect/project-template` and a search query.

## Important limitations
This is an integrated functional **foundation**, NOT the entire production-ready platform. Provider ranking currently uses relevance and location only; reviews, qualifications, availability, supplier product matching, quotations, messaging, automated project-team invitations, B2B ordering, notifications, semantic AI and admin UI are **not implemented**. These need further work with the existing business workflows. Results are limited to the first 500 verified providers / 1500 approved activities; large-scale search requires indexed SQL/RPC queries and pagination. No automated production deployment or live Supabase tests have been performed.

## Security
Project and requirement API endpoints require a bearer token and verify ownership. No customer contact information is shared through public search. Database tables have RLS enabled with no direct-client policies; the existing backend service-role key must remain server-side.

## Tests
`python -m compileall backend/app` and `cd frontend && npm install && npm run build`.
