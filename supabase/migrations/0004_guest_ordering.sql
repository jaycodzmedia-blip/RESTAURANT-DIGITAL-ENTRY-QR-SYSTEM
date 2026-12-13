-- ============================================================
-- Guest-first ordering, rewards and loyalty
-- Run after 0003_menu_items.sql.
-- ============================================================

-- ------------------------------------------------------------
-- Profiles may now also be customer accounts
-- ------------------------------------------------------------
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'restaurant_owner', 'staff', 'customer'));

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
  if new.raw_user_meta_data ->> 'account_type' = 'customer' then
    insert into public.profiles (id, full_name, role)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'customer');
    return new;
  end if;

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

-- ------------------------------------------------------------
-- Customers: optional auth link, loyalty balance
-- ------------------------------------------------------------
alter table public.customers alter column email drop not null;
alter table public.customers add column auth_user_id uuid unique references auth.users (id) on delete set null;
alter table public.customers add column loyalty_points integer not null default 0;
alter table public.customers add column referral_code text unique;
alter table public.customers add column referred_by uuid references public.customers (id) on delete set null;

-- ------------------------------------------------------------
-- Restaurant settings: loyalty + ordering
-- ------------------------------------------------------------
create table public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants (id) on delete cascade,
  points_per_currency numeric(6,2) not null default 1 check (points_per_currency >= 0),
  signup_bonus_points integer not null default 50 check (signup_bonus_points >= 0),
  service_charge_percent numeric(5,2) not null default 0 check (service_charge_percent >= 0),
  prep_time_minutes integer not null default 20 check (prep_time_minutes > 0),
  updated_at timestamptz not null default now()
);

insert into public.restaurant_settings (restaurant_id)
select id from public.restaurants
on conflict (restaurant_id) do nothing;

create or replace function public.ensure_restaurant_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.restaurant_settings (restaurant_id) values (new.id)
  on conflict (restaurant_id) do nothing;
  return new;
end;
$$;

create trigger ensure_restaurant_settings
after insert on public.restaurants
for each row execute function public.ensure_restaurant_settings();

-- ------------------------------------------------------------
-- Orders and order items
-- ------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_number text not null unique,
  customer_id uuid references public.customers (id) on delete set null,
  table_id uuid references public.restaurant_tables (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'momo', 'card')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  subtotal numeric(10,2) not null check (subtotal >= 0),
  service_charge numeric(10,2) not null default 0 check (service_charge >= 0),
  total numeric(10,2) not null check (total >= 0),
  notes text,
  estimated_ready_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);
create index orders_customer_idx on public.orders (customer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  customizations text[] not null default '{}',
  special_instructions text,
  line_total numeric(10,2) not null check (line_total >= 0)
);

create index order_items_order_idx on public.order_items (order_id);

create trigger orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Loyalty ledger
-- ------------------------------------------------------------
create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  points_delta integer not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index loyalty_transactions_customer_idx on public.loyalty_transactions (customer_id, created_at desc);

-- ------------------------------------------------------------
-- Reward claims: one per order, secured by single-use token
-- ------------------------------------------------------------
create table public.reward_claims (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  token text not null unique,
  reward_points integer not null check (reward_points >= 0),
  status text not null default 'pending' check (status in ('pending', 'claimed', 'expired')),
  customer_id uuid references public.customers (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz
);

create index reward_claims_restaurant_idx on public.reward_claims (restaurant_id, status);

-- ------------------------------------------------------------
-- Row level security
-- ------------------------------------------------------------
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.loyalty_transactions enable row level security;
alter table public.reward_claims enable row level security;
alter table public.restaurant_settings enable row level security;

create policy "orders: anonymous insert"
  on public.orders for insert with check (true);

create policy "orders: owner read"
  on public.orders for select
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
  );

create policy "orders: customer read own"
  on public.orders for select
  using (
    customer_id in (select id from public.customers where auth_user_id = auth.uid())
  );

create policy "orders: owner update"
  on public.orders for update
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

create policy "order_items: insert via order"
  on public.order_items for insert with check (true);

create policy "order_items: read"
  on public.order_items for select
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          exists (
            select 1 from public.restaurants r
            where r.id = o.restaurant_id
              and (r.owner_id = auth.uid() or public.is_super_admin())
          )
          or o.customer_id in (select id from public.customers where auth_user_id = auth.uid())
        )
    )
  );

create policy "loyalty_transactions: read"
  on public.loyalty_transactions for select
  using (
    exists (
      select 1 from public.customers c
      join public.restaurants r on r.id = c.restaurant_id
      where c.id = customer_id
        and (r.owner_id = auth.uid() or public.is_super_admin() or c.auth_user_id = auth.uid())
    )
  );

create policy "reward_claims: owner read"
  on public.reward_claims for select
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id
        and (r.owner_id = auth.uid() or public.is_super_admin())
    )
    or customer_id in (select id from public.customers where auth_user_id = auth.uid())
  );

create policy "restaurant_settings: public read"
  on public.restaurant_settings for select using (true);

create policy "restaurant_settings: owner update"
  on public.restaurant_settings for update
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

-- Customers: a registered customer may read their own row
create policy "customers: registered customer read own"
  on public.customers for select
  using (auth_user_id = auth.uid());

-- ------------------------------------------------------------
-- RPCs
-- ------------------------------------------------------------
-- Place a guest order. Prices and availability are taken from the
-- database, never from the client.
create or replace function public.place_guest_order(
  p_restaurant_id uuid,
  p_table_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb,
  p_payment_method text,
  p_notes text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.restaurant_settings;
  v_order public.orders;
  v_item jsonb;
  v_menu_item public.menu_items;
  v_subtotal numeric(10,2) := 0;
  v_service numeric(10,2);
  v_total numeric(10,2);
  v_points integer;
  v_token text;
  v_order_number text;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2 then
    raise exception 'Please enter your name.';
  end if;
  if trim(coalesce(p_customer_phone, '')) !~ '^[+0-9][0-9 ()-]{7,19}$'
    or char_length(regexp_replace(p_customer_phone, '[^0-9]', '', 'g')) not between 9 and 15 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if p_payment_method not in ('cash', 'momo', 'card') then
    raise exception 'Invalid payment method.';
  end if;

  select * into v_settings from public.restaurant_settings where restaurant_id = p_restaurant_id;
  if not found then
    insert into public.restaurant_settings (restaurant_id) values (p_restaurant_id)
    returning * into v_settings;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if v_item ->> 'menu_item_id' is null then
      raise exception 'Invalid cart item.';
    end if;
    select * into v_menu_item from public.menu_items
      where id = (v_item ->> 'menu_item_id')::uuid
        and restaurant_id = p_restaurant_id;
    if not found then
      raise exception 'One of the items is no longer on the menu.';
    end if;
    if not v_menu_item.is_available then
      raise exception 'Sorry, % is sold out.', v_menu_item.name;
    end if;
    if coalesce((v_item ->> 'quantity')::int, 0) < 1 or (v_item ->> 'quantity')::int > 50 then
      raise exception 'Invalid quantity for %.', v_menu_item.name;
    end if;
    v_subtotal := v_subtotal + v_menu_item.price * (v_item ->> 'quantity')::int;
  end loop;

  v_service := round(v_subtotal * coalesce(v_settings.service_charge_percent, 0) / 100, 2);
  v_total := v_subtotal + v_service;
  v_points := floor(v_total * coalesce(v_settings.points_per_currency, 0))::int;

  loop
    v_order_number := 'ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.orders where order_number = v_order_number);
  end loop;

  insert into public.orders (
    restaurant_id, order_number, table_id, customer_name, customer_phone,
    payment_method, subtotal, service_charge, total, notes, estimated_ready_at
  ) values (
    p_restaurant_id, v_order_number, p_table_id, trim(p_customer_name), trim(p_customer_phone),
    p_payment_method, v_subtotal, v_service, v_total, nullif(trim(coalesce(p_notes, '')), ''),
    now() + make_interval(mins => v_settings.prep_time_minutes)
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_menu_item from public.menu_items
      where id = (v_item ->> 'menu_item_id')::uuid and restaurant_id = p_restaurant_id;
    insert into public.order_items (
      order_id, menu_item_id, name, unit_price, quantity, customizations, special_instructions, line_total
    ) values (
      v_order.id,
      v_menu_item.id,
      v_menu_item.name,
      v_menu_item.price,
      (v_item ->> 'quantity')::int,
      coalesce(array(select jsonb_array_elements_text(v_item -> 'customizations')), '{}'),
      nullif(trim(coalesce(v_item ->> 'special_instructions', '')), ''),
      v_menu_item.price * (v_item ->> 'quantity')::int
    );
  end loop;

  if v_points > 0 then
    loop
      v_token := 'RWC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
      exit when not exists (select 1 from public.reward_claims where token = v_token);
    end loop;
    insert into public.reward_claims (restaurant_id, order_id, token, reward_points, expires_at)
    values (p_restaurant_id, v_order.id, v_token, v_points, now() + interval '14 days');
  end if;

  return json_build_object(
    'order_number', v_order.order_number,
    'total', v_total,
    'points_earned', v_points,
    'reward_token', v_token,
    'estimated_ready_at', v_order.estimated_ready_at
  );
end;
$$;

-- Read a reward claim by token (no private data exposed)
create or replace function public.get_reward_claim(p_token text)
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object(
    'status', rc.status,
    'reward_points', rc.reward_points,
    'expires_at', rc.expires_at,
    'restaurant_name', r.name,
    'restaurant_slug', r.slug,
    'order_number', o.order_number,
    'order_total', o.total
  )
  from public.reward_claims rc
  join public.restaurants r on r.id = rc.restaurant_id
  join public.orders o on o.id = rc.order_id
  where rc.token = p_token;
$$;

-- Claim a reward as a guest registration (no auth account required yet)
create or replace function public.register_customer_claim(
  p_token text,
  p_full_name text,
  p_phone text,
  p_birthday date,
  p_email text,
  p_marketing_consent boolean
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.reward_claims;
  v_customer public.customers;
begin
  if p_full_name is null or length(trim(p_full_name)) < 2 then
    raise exception 'Please enter your full name.';
  end if;
  if trim(coalesce(p_phone, '')) !~ '^[+0-9][0-9 ()-]{7,19}$'
    or char_length(regexp_replace(p_phone, '[^0-9]', '', 'g')) not between 9 and 15 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if p_birthday is null or p_birthday > (current_date - interval '13 years')::date then
    raise exception 'Please enter a valid birthday.';
  end if;

  select * into v_claim from public.reward_claims where token = p_token for update;
  if not found then
    raise exception 'This reward link is invalid.';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'This reward has already been claimed.';
  end if;
  if v_claim.expires_at < now() then
    update public.reward_claims set status = 'expired' where id = v_claim.id;
    raise exception 'This reward link has expired.';
  end if;

  select * into v_customer from public.customers
    where restaurant_id = v_claim.restaurant_id and phone = trim(p_phone)
    limit 1 for update;

  if found then
    update public.customers set
      full_name = trim(p_full_name),
      birthday = p_birthday,
      email = coalesce(nullif(trim(coalesce(p_email, '')), ''), v_customer.email),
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
      v_claim.restaurant_id, trim(p_full_name), trim(p_phone),
      nullif(trim(coalesce(p_email, '')), ''), p_birthday,
      p_marketing_consent, case when p_marketing_consent then now() end, now()
    ) returning * into v_customer;
  end if;

  update public.reward_claims
    set status = 'claimed', customer_id = v_customer.id, claimed_at = now()
    where id = v_claim.id;

  update public.orders set customer_id = v_customer.id where id = v_claim.order_id;

  if v_claim.reward_points > 0 then
    update public.customers set loyalty_points = loyalty_points + v_claim.reward_points
      where id = v_customer.id;
    insert into public.loyalty_transactions (customer_id, order_id, points_delta, reason)
    values (v_customer.id, v_claim.order_id, v_claim.reward_points,
      'Reward for order ' || (select order_number from public.orders where id = v_claim.order_id));
  end if;

  return json_build_object(
    'customer_id', v_customer.id,
    'points_added', v_claim.reward_points,
    'total_points', v_customer.loyalty_points + v_claim.reward_points
  );
end;
$$;

-- Claim a reward with an existing authenticated customer account
create or replace function public.claim_reward_with_account(p_token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.reward_claims;
  v_customer public.customers;
  v_order public.orders;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to claim this reward.';
  end if;

  select * into v_claim from public.reward_claims where token = p_token for update;
  if not found then
    raise exception 'This reward link is invalid.';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'This reward has already been claimed.';
  end if;
  if v_claim.expires_at < now() then
    update public.reward_claims set status = 'expired' where id = v_claim.id;
    raise exception 'This reward link has expired.';
  end if;

  select * into v_order from public.orders where id = v_claim.order_id;

  select * into v_customer from public.customers
    where restaurant_id = v_claim.restaurant_id and auth_user_id = auth.uid()
    limit 1 for update;

  if not found then
    select * into v_customer from public.customers
      where restaurant_id = v_claim.restaurant_id and phone = v_order.customer_phone
      limit 1 for update;
    if found then
      update public.customers set auth_user_id = auth.uid(), updated_at = now()
        where id = v_customer.id returning * into v_customer;
    end if;
  end if;

  if not found then
    insert into public.customers (
      restaurant_id, full_name, phone, birthday, email, auth_user_id, terms_accepted_at
    ) values (
      v_claim.restaurant_id,
      coalesce(nullif(trim(coalesce(current_setting('request.jwt.claims', true)::json -> 'user_metadata' ->> 'full_name', '')), ''), 'Customer'),
      v_order.customer_phone,
      coalesce(try_cast_date(current_setting('request.jwt.claims', true)::json -> 'user_metadata' ->> 'birthday'), date '2000-01-01'),
      nullif(trim(coalesce(current_setting('request.jwt.claims', true)::json -> 'user_metadata' ->> 'email', '')), ''),
      auth.uid(),
      now()
    ) returning * into v_customer;
  end if;

  update public.reward_claims
    set status = 'claimed', customer_id = v_customer.id, claimed_at = now()
    where id = v_claim.id;

  update public.orders set customer_id = v_customer.id where id = v_claim.order_id;

  if v_claim.reward_points > 0 then
    update public.customers set loyalty_points = loyalty_points + v_claim.reward_points
      where id = v_customer.id;
    insert into public.loyalty_transactions (customer_id, order_id, points_delta, reason)
    values (v_customer.id, v_claim.order_id, v_claim.reward_points,
      'Reward for order ' || v_order.order_number);
  end if;

  return json_build_object(
    'customer_id', v_customer.id,
    'points_added', v_claim.reward_points,
    'total_points', v_customer.loyalty_points + v_claim.reward_points
  );
end;
$$;

grant execute on function public.place_guest_order(uuid, uuid, text, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.get_reward_claim(text) to anon, authenticated;
grant execute on function public.register_customer_claim(text, text, text, date, text, boolean) to anon, authenticated;
grant execute on function public.claim_reward_with_account(text) to authenticated;

-- Referral code for a signed-in customer (idempotent)
create or replace function public.ensure_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;
  select * into v_customer from public.customers
    where auth_user_id = auth.uid() limit 1 for update;
  if not found then
    raise exception 'No customer profile found.';
  end if;
  if v_customer.referral_code is not null then
    return v_customer.referral_code;
  end if;
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.customers where referral_code = v_code);
  end loop;
  update public.customers set referral_code = v_code where id = v_customer.id;
  return v_code;
end;
$$;

grant execute on function public.ensure_referral_code() to authenticated;

-- Guest order tracking: only when the order number AND phone match
create or replace function public.get_order_by_number(p_order_number text, p_phone text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_items json;
begin
  select * into v_order from public.orders
    where order_number = upper(trim(p_order_number)) and customer_phone = trim(p_phone);
  if not found then
    raise exception 'Order not found. Check the order number and phone number.';
  end if;
  select coalesce(
    json_agg(json_build_object(
      'name', oi.name, 'quantity', oi.quantity, 'line_total', oi.line_total,
      'special_instructions', oi.special_instructions
    ) order by oi.name),
    '[]'::json
  ) into v_items
  from public.order_items oi where oi.order_id = v_order.id;
  return json_build_object(
    'order_number', v_order.order_number,
    'status', v_order.status,
    'payment_status', v_order.payment_status,
    'payment_method', v_order.payment_method,
    'subtotal', v_order.subtotal,
    'service_charge', v_order.service_charge,
    'total', v_order.total,
    'estimated_ready_at', v_order.estimated_ready_at,
    'customer_name', v_order.customer_name,
    'items', v_items,
    'restaurant_name', (select name from public.restaurants where id = v_order.restaurant_id)
  );
end;
$$;

grant execute on function public.get_order_by_number(text, text) to anon, authenticated;

-- Helper used by claim_reward_with_account for safe birthday parsing
create or replace function public.try_cast_date(p_value text)
returns date
language sql
immutable
as $$
  select case when p_value ~ '^\d{4}-\d{2}-\d{2}$' then p_value::date else null end;
$$;
