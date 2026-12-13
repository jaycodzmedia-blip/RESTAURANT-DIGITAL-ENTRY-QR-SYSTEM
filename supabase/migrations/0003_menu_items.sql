-- ============================================================
-- Phase 3 (pulled forward) — Digital menu items
-- Real, database-backed food catalogue per restaurant.
-- Run in the Supabase SQL Editor after 0002_phase2_welcome_offers.sql.
-- ============================================================

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category text not null default 'Mains',
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  currency text not null default 'GHS',
  image_url text,
  ingredients text[] not null default '{}',
  allergens text[] not null default '{}',
  dietary_labels text[] not null default '{}',
  is_available boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index menu_items_restaurant_idx on public.menu_items (restaurant_id, category, sort_order);
create index menu_items_restaurant_featured_idx on public.menu_items (restaurant_id) where is_featured;

create trigger menu_items_updated_at
before update on public.menu_items
for each row execute function public.set_updated_at();

alter table public.menu_items enable row level security;

create policy "menu_items: public read"
  on public.menu_items for select
  using (true);

create policy "menu_items: owner manage"
  on public.menu_items for all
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
