begin;
create table if not exists public.field_business_drafts (
 id uuid primary key default gen_random_uuid(),
 agent_id uuid not null references public.profiles(id),
 details jsonb not null check (jsonb_typeof(details)='object'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists field_business_agent_idx on public.field_business_drafts(agent_id,updated_at desc);
alter table public.field_business_drafts enable row level security;
revoke all on public.field_business_drafts from public,anon,authenticated;
grant select,insert,update on public.field_business_drafts to service_role;
commit;
