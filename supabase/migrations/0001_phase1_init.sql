-- ============================================================
-- Phase 1 — Restaurant Digital Entry & QR System
-- Schema, triggers and row-level security for multi-tenant isolation.
-- Run this in the Supabase SQL Editor (or via supabase db push).
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Profiles (linked to auth users, role based)
-- ------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'restaurant_owner'
    check (role in ('super_admin', 'restaurant_owner', 'staff')),
  restaurant_id uuid,
  created_at timestamptz not null default now()
);

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin'
  );
$$;

-- ------------------------------------------------------------
-- Restaurants (tenants)
-- ------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  name text not null,
  description text not null default '',
  logo_url text,
  cover_url text,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  website_url text not null default '',
  opening_hours jsonb not null default '{}'::jsonb,
  social_links jsonb not null default '{}'::jsonb,
  branding jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger restaurants_updated_at
before update on public.restaurants
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Restaurant tables (optional table-specific QR codes)
-- ------------------------------------------------------------
create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  label text not null,
  code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, label)
);

create index restaurant_tables_restaurant_id_idx on public.restaurant_tables (restaurant_id);

-- ------------------------------------------------------------
-- Anonymous visit events (QR scans and campaign tracking)
-- ------------------------------------------------------------
create table public.visit_events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  table_id uuid references public.restaurant_tables (id) on delete set null,
  source text not null default 'qr',
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  referrer text,
  visited_at timestamptz not null default now()
);

create index visit_events_restaurant_visited_idx on public.visit_events (restaurant_id, visited_at desc);

-- ------------------------------------------------------------
-- New user signup: create profile + their restaurant
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_slug text;
  final_slug text;
  new_restaurant_id uuid;
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'restaurant_owner');

  base_slug := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'restaurant_name', 'restaurant'),
    '[^a-z0-9]+', '-', 'g'
  ));
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then
    base_slug := 'restaurant';
  end if;

  final_slug := base_slug;
  while exists (select 1 from public.restaurants where slug = final_slug) loop
    final_slug := base_slug || '-' || substr(md5(random()::text), 1, 4);
  end loop;

  insert into public.restaurants (owner_id, slug, name)
  values (new.id, final_slug, coalesce(new.raw_user_meta_data ->> 'restaurant_name', 'My Restaurant'))
  returning id into new_restaurant_id;

  update public.profiles set restaurant_id = new_restaurant_id where id = new.id;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Prevent privilege escalation through profile edits
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'role changes are not permitted';
  end if;
  if new.id is distinct from old.id then
    raise exception 'profile id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger guard_profile_update
before update on public.profiles
for each row execute function public.guard_profile_update();

-- ------------------------------------------------------------
-- Row level security
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.visit_events enable row level security;

-- Profiles
create policy "profiles: read own or super admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_super_admin());

create policy "profiles: update own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Restaurants: readable by everyone (public landing pages),
-- writable only by their owner or a super admin.
create policy "restaurants: public read"
  on public.restaurants for select
  using (true);

create policy "restaurants: owner insert"
  on public.restaurants for insert
  with check (auth.uid() = owner_id or public.is_super_admin());

create policy "restaurants: owner update"
  on public.restaurants for update
  using (auth.uid() = owner_id or public.is_super_admin())
  with check (auth.uid() = owner_id or public.is_super_admin());

create policy "restaurants: super admin delete"
  on public.restaurants for delete
  using (public.is_super_admin());

-- Tables: readable by everyone (QR resolution),
-- managed only by the owning restaurant's staff.
create policy "tables: public read"
  on public.restaurant_tables for select
  using (true);

create policy "tables: owner manage"
  on public.restaurant_tables for all
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  )
  with check (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  );

-- Visit events: anonymous inserts (scan tracking),
-- readable only by the owning restaurant or super admin.
create policy "visit_events: anonymous insert"
  on public.visit_events for insert
  with check (true);

create policy "visit_events: owner read"
  on public.visit_events for select
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  );
