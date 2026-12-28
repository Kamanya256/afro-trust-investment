-- Run after migrations 013, 016, 019 and 020. Existing product catalogue remains untouched.
create table if not exists public.provider_showcase_items (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.provider_profiles(id) on delete cascade,
 item_type text not null check (item_type in ('service','project')),
 title text not null check (char_length(trim(title)) between 3 and 160),
 description text not null default '',
 category text not null default '',
 project_status text check (project_status in ('ongoing','completed') or project_status is null),
 location_label text not null default '',
 is_published boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_showcase_provider on public.provider_showcase_items(provider_id,created_at desc);
create index if not exists idx_showcase_public on public.provider_showcase_items(is_published,item_type,created_at desc);
create table if not exists public.provider_showcase_images (
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references public.provider_showcase_items(id) on delete cascade,
 storage_path text not null,
 image_url text not null,
 caption text not null default '',
 sort_order int not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists idx_showcase_images on public.provider_showcase_images(item_id,sort_order);
-- Defense in depth: no direct anonymous or authenticated client table access.
alter table public.provider_showcase_items enable row level security;
alter table public.provider_showcase_images enable row level security;
revoke all on public.provider_showcase_items from anon,authenticated;
revoke all on public.provider_showcase_images from anon,authenticated;
-- Backend uses service-role key and enforces ownership; create private bucket for images.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('provider-portfolios','provider-portfolios',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
