-- Step 209-210: additive migration; run once in Supabase SQL editor.
create extension if not exists pgcrypto;
create table if not exists public.estate_articles (
 id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id),
 provider_id uuid references public.provider_profiles(id),
 kind text not null default 'tip' check (kind in ('tip','industry_update','newsletter')),
 title text not null check (char_length(title) between 5 and 180),
 slug text not null unique, summary text not null default '', body text not null,
 category text not null default 'General', image_url text,
 status text not null default 'draft' check(status in ('draft','pending_review','published','rejected','archived')),
 rejection_reason text, published_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists estate_articles_public_idx on public.estate_articles(kind,published_at desc) where status='published';
create index if not exists estate_articles_author_idx on public.estate_articles(author_id,created_at desc);
create table if not exists public.estate_article_reviews (
 id uuid primary key default gen_random_uuid(), article_id uuid not null references public.estate_articles(id),
 moderator_id uuid not null references public.profiles(id), old_status text not null,
 new_status text not null, reason text, created_at timestamptz not null default now()
);
create table if not exists public.estate_newsletter_subscribers (
 id uuid primary key default gen_random_uuid(), email text not null unique,
 token_hash text not null, confirmed_at timestamptz, unsubscribed_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.afro_investment_opportunities (
 id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id),
 title text not null, slug text not null unique, sector text not null, location text not null default '',
 summary text not null default '', description text not null, image_url text,
 investment_model text not null default 'Enquiry', stage text not null default 'Exploration',
 status text not null default 'draft' check(status in ('draft','published','closed')),
 published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists afro_investments_public_idx on public.afro_investment_opportunities(published_at desc) where status='published';
create table if not exists public.afro_investment_enquiries (
 id uuid primary key default gen_random_uuid(), opportunity_id uuid not null references public.afro_investment_opportunities(id),
 user_id uuid references public.profiles(id), full_name text not null, email text not null,
 message text not null, created_at timestamptz not null default now()
);
-- Backend uses service-role client; deny direct anonymous/authenticated table access.
alter table public.estate_articles enable row level security;
alter table public.estate_article_reviews enable row level security;
alter table public.estate_newsletter_subscribers enable row level security;
alter table public.afro_investment_opportunities enable row level security;
alter table public.afro_investment_enquiries enable row level security;
revoke all on public.estate_articles, public.estate_article_reviews, public.estate_newsletter_subscribers, public.afro_investment_opportunities, public.afro_investment_enquiries from anon, authenticated;
