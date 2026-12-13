-- ============================================================
-- Phase 2 — Welcome Offer & Customer Information Capture
-- Customers, offers, rewards, consent, duplicate-safe claiming.
-- Run in the Supabase SQL Editor after 0001_phase1_init.sql.
-- ============================================================

-- ------------------------------------------------------------
-- Customers (per-restaurant, consent-aware)
-- ------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text not null,
  birthday date not null,
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  terms_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index customers_restaurant_email_idx on public.customers (restaurant_id, lower(email));
create index customers_restaurant_phone_idx on public.customers (restaurant_id, phone);
create index customers_restaurant_created_idx on public.customers (restaurant_id, created_at desc);

create trigger customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Offers (configurable welcome offers)
-- ------------------------------------------------------------
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  title text not null,
  description text not null default '',
  reward_type text not null default 'free_appetizer'
    check (reward_type in ('free_appetizer', 'percent_discount', 'fixed_discount', 'custom')),
  reward_value numeric not null default 0,
  reward_label text not null default '',
  validity_days integer not null default 30 check (validity_days > 0),
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redemption_count integer not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index offers_restaurant_active_idx on public.offers (restaurant_id, is_active);

-- ------------------------------------------------------------
-- Customer rewards (single-use, expiring, verifiable)
-- ------------------------------------------------------------
create table public.customer_rewards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  offer_id uuid not null references public.offers (id) on delete cascade,
  code text not null unique,
  status text not null default 'active' check (status in ('active', 'redeemed', 'expired')),
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by text
);

create index customer_rewards_customer_idx on public.customer_rewards (customer_id);
create index customer_rewards_offer_idx on public.customer_rewards (offer_id);

-- ------------------------------------------------------------
-- Row level security
-- ------------------------------------------------------------
alter table public.customers enable row level security;
alter table public.offers enable row level security;
alter table public.customer_rewards enable row level security;

-- Customers: customers never touch this table directly (claims go through
-- the security-definer RPC below). Only the owning restaurant reads/updates.
create policy "customers: owner read"
  on public.customers for select
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  );

create policy "customers: owner update"
  on public.customers for update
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

-- Offers: public read (needed to show the welcome offer on the landing page),
-- managed only by the owning restaurant.
create policy "offers: public read"
  on public.offers for select
  using (true);

create policy "offers: owner manage"
  on public.offers for all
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

-- Rewards: owner read only. Inserts happen exclusively through the RPC.
create policy "customer_rewards: owner read"
  on public.customer_rewards for select
  using (
    exists (
      select 1 from public.customers c
      join public.restaurants r on r.id = c.restaurant_id
      where c.id = customer_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  );

-- ------------------------------------------------------------
-- Claim RPC: validates input, detects duplicates, assigns reward.
-- Exposed to anonymous visitors; runs with elevated rights but
-- writes only what a claim needs. Raises exceptions with
-- user-friendly messages the frontend displays verbatim.
-- ------------------------------------------------------------
create or replace function public.claim_welcome_offer(
  p_restaurant_id uuid,
  p_offer_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_birthday date,
  p_marketing_consent boolean
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.offers;
  v_customer public.customers;
  v_existing_reward public.customer_rewards;
  v_reward public.customer_rewards;
  v_code text;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_phone, ''));
begin
  if p_full_name is null or length(trim(p_full_name)) < 2 then
    raise exception 'Please enter your full name.';
  end if;
  if v_phone !~ '^[+0-9][0-9 ()-]{7,19}$'
    or char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 9 and 15 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if p_birthday is null or p_birthday > (current_date - interval '13 years')::date or p_birthday < (current_date - interval '120 years')::date then
    raise exception 'Please enter a valid birthday.';
  end if;

  select * into v_offer from public.offers
    where id = p_offer_id
      and restaurant_id = p_restaurant_id
      and is_active
      and starts_at <= now()
      and (expires_at is null or expires_at > now())
    for update;
  if not found then
    raise exception 'This offer is no longer available.';
  end if;
  if v_offer.max_redemptions is not null and v_offer.redemption_count >= v_offer.max_redemptions then
    raise exception 'This offer has reached its redemption limit.';
  end if;

  select * into v_customer from public.customers
    where restaurant_id = p_restaurant_id
      and (lower(email) = v_email or phone = v_phone)
    order by (lower(email) = v_email) desc, created_at
    limit 1
    for update;

  if found then
    select * into v_existing_reward from public.customer_rewards
      where customer_id = v_customer.id
        and offer_id = p_offer_id
        and status = 'active'
      limit 1;
    if found then
      return json_build_object(
        'already_claimed', true,
        'reward_code', v_existing_reward.code,
        'reward_title', coalesce(nullif(v_offer.reward_label, ''), v_offer.title),
        'expires_at', v_existing_reward.expires_at
      );
    end if;

    update public.customers set
      full_name = trim(p_full_name),
      phone = v_phone,
      birthday = p_birthday,
      marketing_consent = v_customer.marketing_consent or p_marketing_consent,
      marketing_consent_at = case
        when p_marketing_consent and not v_customer.marketing_consent then now()
        else v_customer.marketing_consent_at end,
      updated_at = now()
    where id = v_customer.id
    returning * into v_customer;
  else
    insert into public.customers (
      restaurant_id, full_name, phone, email, birthday,
      marketing_consent, marketing_consent_at, terms_accepted_at
    ) values (
      p_restaurant_id, trim(p_full_name), v_phone, v_email, p_birthday,
      p_marketing_consent, case when p_marketing_consent then now() end, now()
    ) returning * into v_customer;
  end if;

  loop
    v_code := 'R-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.customer_rewards where code = v_code);
  end loop;

  insert into public.customer_rewards (customer_id, offer_id, code, expires_at)
  values (v_customer.id, p_offer_id, v_code, now() + make_interval(days => v_offer.validity_days))
  returning * into v_reward;

  update public.offers
    set redemption_count = redemption_count + 1
    where id = p_offer_id;

  return json_build_object(
    'already_claimed', false,
    'reward_code', v_reward.code,
    'reward_title', coalesce(nullif(v_offer.reward_label, ''), v_offer.title),
    'expires_at', v_reward.expires_at
  );
end;
$$;
