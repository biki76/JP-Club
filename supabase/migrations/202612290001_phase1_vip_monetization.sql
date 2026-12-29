-- Phase 1: Server-Authoritative VIP Monetization, Entitlements, Quotas, Devices, Payments, Admin Audit & AI Caps
-- All prices and daily limits live in editable config tables (zero code changes required to adjust).

-- 1. Editable Plans & Payment Config (Half of reference site prices by default)
create table if not exists public.vip_plans_config (
  plan_id text primary key,
  label_en text not null,
  label_bn text not null,
  duration_days integer not null check (duration_days > 0),
  price_bdt integer not null check (price_bdt >= 0),
  price_usd numeric(8,2) not null check (price_usd >= 0),
  badge_en text default '',
  badge_bn text default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.vip_plans_config (plan_id, label_en, label_bn, duration_days, price_bdt, price_usd, badge_en, badge_bn, is_active, sort_order)
values
  ('vip_3m', 'VIP · 3 Months', 'VIP · ৩ মাস', 90, 380, 3.00, 'Starter', 'শুরু', true, 1),
  ('vip_6m', 'VIP · 6 Months', 'VIP · ৬ মাস', 180, 630, 5.00, 'Save 17%', '১৭% সাশ্রয়', true, 2),
  ('vip_1y', 'VIP · 1 Year', 'VIP · ১ বছর', 365, 1000, 8.00, 'Best Value', 'সেরা মান', true, 3)
on conflict (plan_id) do nothing;

-- 2. Editable Limits & Payment Settings Config (Single config table)
create table if not exists public.vip_limits_config (
  config_key text primary key,
  free_value numeric not null,
  vip_value numeric not null, -- -1 means unlimited (subject to fair-use cap)
  unit text not null default 'count_per_day',
  meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.vip_limits_config (config_key, free_value, vip_value, unit, meta)
values
  ('translate_daily', 50, -1, 'requests_per_day', '{"fair_use_vip": 1000}'::jsonb),
  ('translate_chars', 2000, 5000, 'chars_per_request', '{}'::jsonb),
  ('copy_lesson_chars', 20, 50, 'chars_per_copy', '{}'::jsonb),
  ('inline_lookup_chars', 10, 50, 'chars_per_lookup', '{}'::jsonb),
  ('lesson_vocab_srs_daily', 10, -1, 'new_words_per_day', '{"free_unlimited_lessons": [1,2,3]}'::jsonb),
  ('minna_course_srs_daily', 10, 200, 'new_items_per_day', '{}'::jsonb),
  ('kanji_srs_daily', 20, -1, 'new_kanji_per_day', '{}'::jsonb),
  ('tango_words_daily', 10, -1, 'new_words_per_day', '{"free_unlimited_chapters": [1]}'::jsonb),
  ('tango_drills_daily', 10, -1, 'drills_per_day', '{"free_unlimited_chapters": [1]}'::jsonb),
  ('my_reading_photos_daily', 0, 30, 'photos_per_day', '{}'::jsonb),
  ('ai_tutor_daily', 0, 100, 'turns_per_day', '{}'::jsonb),
  ('ai_pronunciation_daily', 0, 150, 'checks_per_day', '{}'::jsonb),
  ('ai_monthly_cost_cap_usd', 25, 25, 'usd_per_month_global', '{}'::jsonb),
  ('max_devices', 2, 2, 'devices_per_account', '{}'::jsonb),
  ('vip_offline_pack_ttl_days', 0, 14, 'days', '{}'::jsonb),
  ('payment_channels', 1, 1, 'config', '{"bkash_number": "SET_IN_SUPABASE_CONFIG", "nagad_number": "SET_IN_SUPABASE_CONFIG", "paypal_enabled": false, "approval_target_mins": "5-30", "approval_max_hours": 24}'::jsonb)
on conflict (config_key) do nothing;

-- 3. Server-Authoritative User Entitlements
create table if not exists public.user_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'vip')),
  starts_at timestamptz,
  expires_at timestamptz,
  is_admin boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 4. Registered Devices (Max 2 per account)
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  device_label text not null default 'Browser',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, device_id)
);

-- 5. Daily Usage Counters (Server-Enforced Quotas)
create table if not exists public.daily_usage_counters (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null,
  usage_date date not null default (now() at time zone 'Asia/Dhaka')::date,
  used_count integer not null default 0 check (used_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, feature_key, usage_date)
);

-- 6. Payment Submissions (Unique tx_id prevents replay)
create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.vip_plans_config(plan_id),
  method text not null check (method in ('bkash', 'nagad', 'paypal')),
  amount_bdt integer not null check (amount_bdt >= 0),
  amount_usd numeric(8,2) not null default 0,
  tx_id text not null,
  sender_number text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'checking', 'active', 'rejected')),
  admin_note text not null default '',
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payment_submissions_tx_id_check check (tx_id = upper(btrim(tx_id)) and length(tx_id) >= 4),
  constraint payment_submissions_tx_id_unique unique (tx_id)
);
create unique index if not exists idx_payment_submissions_tx_id_norm on public.payment_submissions (upper(btrim(tx_id)));

create index if not exists idx_payment_submissions_user_created on public.payment_submissions (user_id, created_at desc);
create index if not exists idx_payment_submissions_status on public.payment_submissions (status, created_at desc);

-- 7. Admin Audit Log
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id),
  action text not null,
  target_user_id uuid references auth.users(id),
  payment_id uuid references public.payment_submissions(id),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. AI Usage Ledger (Per-user rate limits + Global monthly cost cap)
create table if not exists public.ai_usage_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  tokens_in integer not null default 0,
  tokens_out integer not null default 0,
  estimated_cost_usd numeric(10,6) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_ledger_month on public.ai_usage_ledger (created_at desc);

-- 9. Private VIP Content Index (Protected by RLS; never in public GitHub Pages repo)
create table if not exists public.vip_content_items (
  slug text primary key,
  category text not null,
  jlpt_level text not null default 'N5',
  min_tier text not null default 'vip' check (min_tier in ('free', 'vip')),
  storage_path text,
  payload jsonb,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Helper & Atomic RPC Functions (SECURITY DEFINER, strict server enforcement)
-- ============================================================================

create or replace function public.is_active_vip(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_entitlements ue
    where ue.user_id = p_user_id
      and ue.tier = 'vip'
      and ue.expires_at is not null
      and ue.expires_at > now()
  );
$$;

create or replace function public.is_admin_user(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_entitlements ue
    where ue.user_id = p_user_id
      and ue.is_admin = true
  );
$$;

create or replace function public.consume_daily_quota(
  p_user_id uuid,
  p_feature_key text,
  p_amount integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_vip boolean;
  v_limit numeric;
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_used integer;
begin
  if p_amount < 1 then
    raise exception 'p_amount must be >= 1';
  end if;

  v_is_vip := public.is_active_vip(p_user_id);

  select case when v_is_vip then vip_value else free_value end
    into v_limit
  from public.vip_limits_config
  where config_key = p_feature_key;

  if v_limit is null then
    return jsonb_build_object('allowed', false, 'error', 'unknown_feature_key');
  end if;

  -- -1 means unlimited
  if v_limit < 0 then
    insert into public.daily_usage_counters (user_id, feature_key, usage_date, used_count, updated_at)
    values (p_user_id, p_feature_key, v_today, p_amount, now())
    on conflict (user_id, feature_key, usage_date)
    do update set used_count = public.daily_usage_counters.used_count + excluded.used_count, updated_at = now()
    returning used_count into v_used;

    return jsonb_build_object(
      'allowed', true,
      'is_vip', v_is_vip,
      'used', v_used,
      'limit', -1,
      'remaining', -1
    );
  end if;

  -- 0 means locked for this tier
  if v_limit = 0 then
    return jsonb_build_object(
      'allowed', false,
      'is_vip', v_is_vip,
      'used', 0,
      'limit', 0,
      'remaining', 0,
      'reason', 'vip_required'
    );
  end if;

  insert into public.daily_usage_counters (user_id, feature_key, usage_date, used_count, updated_at)
  values (p_user_id, p_feature_key, v_today, 0, now())
  on conflict (user_id, feature_key, usage_date) do nothing;

  select used_count into v_used
  from public.daily_usage_counters
  where user_id = p_user_id and feature_key = p_feature_key and usage_date = v_today
  for update;

  if v_used + p_amount > v_limit then
    return jsonb_build_object(
      'allowed', false,
      'is_vip', v_is_vip,
      'used', v_used,
      'limit', v_limit,
      'remaining', greatest(0, v_limit - v_used),
      'reason', 'daily_limit_reached'
    );
  end if;

  update public.daily_usage_counters
  set used_count = used_count + p_amount, updated_at = now()
  where user_id = p_user_id and feature_key = p_feature_key and usage_date = v_today
  returning used_count into v_used;

  return jsonb_build_object(
    'allowed', true,
    'is_vip', v_is_vip,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(0, v_limit - v_used)
  );
end;
$$;

create or replace function public.register_user_device(
  p_user_id uuid,
  p_device_id text,
  p_device_label text default 'Browser'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max integer := 2;
  v_count integer;
  v_exists boolean;
begin
  select coalesce(free_value::integer, 2) into v_max
  from public.vip_limits_config
  where config_key = 'max_devices';

  select exists(
    select 1 from public.user_devices where user_id = p_user_id and device_id = p_device_id
  ) into v_exists;

  if v_exists then
    update public.user_devices
    set last_seen_at = now(), device_label = coalesce(nullif(p_device_label, ''), device_label)
    where user_id = p_user_id and device_id = p_device_id;
    return jsonb_build_object('ok', true, 'registered', true);
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':devices', 0));
  select count(*) into v_count from public.user_devices where user_id = p_user_id;
  if v_count >= v_max then
    return jsonb_build_object('ok', false, 'error', 'device_limit_reached', 'max_devices', v_max, 'current_devices', v_count);
  end if;

  insert into public.user_devices (user_id, device_id, device_label)
  values (p_user_id, p_device_id, coalesce(nullif(p_device_label, ''), 'Browser'));

  return jsonb_build_object('ok', true, 'registered', true);
end;
$$;

-- Atomic payment approval: stacks duration onto remaining VIP time if already active
create or replace function public.approve_payment_and_grant_vip(
  p_payment_id uuid,
  p_admin_user_id uuid,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.payment_submissions%rowtype;
  v_days integer;
  v_base timestamptz;
  v_new_expiry timestamptz;
begin
  select * into v_pay from public.payment_submissions where id = p_payment_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'payment_not_found');
  end if;
  if v_pay.status = 'active' then
    return jsonb_build_object('ok', false, 'error', 'already_active');
  end if;

  select duration_days into v_days from public.vip_plans_config where plan_id = v_pay.plan_id;
  if v_days is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_plan');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_pay.user_id::text || ':entitlement', 0));
  select greatest(coalesce(expires_at, now()), now()) into v_base
  from public.user_entitlements
  where user_id = v_pay.user_id
  for update;

  if v_base is null then
    v_base := now();
  end if;
  v_new_expiry := v_base + make_interval(days => v_days);

  insert into public.user_entitlements (user_id, tier, starts_at, expires_at, updated_at)
  values (v_pay.user_id, 'vip', now(), v_new_expiry, now())
  on conflict (user_id)
  do update set
    tier = 'vip',
    starts_at = coalesce(public.user_entitlements.starts_at, now()),
    expires_at = v_new_expiry,
    updated_at = now();

  update public.payment_submissions
  set status = 'active', admin_note = coalesce(p_note, ''), reviewed_by = p_admin_user_id, reviewed_at = now()
  where id = p_payment_id;

  insert into public.admin_audit_log (admin_user_id, action, target_user_id, payment_id, details)
  values (
    p_admin_user_id,
    'approve_payment',
    v_pay.user_id,
    p_payment_id,
    jsonb_build_object('plan_id', v_pay.plan_id, 'days_added', v_days, 'new_expires_at', v_new_expiry, 'tx_id', v_pay.tx_id, 'note', coalesce(p_note, ''))
  );

  return jsonb_build_object('ok', true, 'user_id', v_pay.user_id, 'expires_at', v_new_expiry);
end;
$$;

create or replace function public.check_ai_monthly_budget()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_cap numeric := 25;
  v_spent numeric := 0;
begin
  select coalesce(vip_value, 25) into v_cap from public.vip_limits_config where config_key = 'ai_monthly_cost_cap_usd';
  select coalesce(sum(estimated_cost_usd), 0) into v_spent
  from public.ai_usage_ledger
  where created_at >= date_trunc('month', now());

  return jsonb_build_object(
    'allowed', v_spent < v_cap,
    'spent_usd', v_spent,
    'cap_usd', v_cap
  );
end;
$$;

-- Lock down SECURITY DEFINER RPCs: server-side Edge Functions (service_role) only.
-- Prevents authenticated clients from calling approval, quota, device, or budget RPCs directly.
revoke execute on function public.consume_daily_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_daily_quota(uuid, text, integer) to service_role;

revoke execute on function public.register_user_device(uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_user_device(uuid, text, text) to service_role;

revoke execute on function public.approve_payment_and_grant_vip(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.approve_payment_and_grant_vip(uuid, uuid, text) to service_role;

revoke execute on function public.check_ai_monthly_budget() from public, anon, authenticated;
grant execute on function public.check_ai_monthly_budget() to service_role;

-- ============================================================================
-- Row-Level Security (RLS) — Server-Authoritative Enforcement
-- ============================================================================

alter table public.vip_plans_config enable row level security;
alter table public.vip_limits_config enable row level security;
alter table public.user_entitlements enable row level security;
alter table public.user_devices enable row level security;
alter table public.daily_usage_counters enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.ai_usage_ledger enable row level security;
alter table public.vip_content_items enable row level security;

-- Public read of active plans & limits config (no write for clients)
drop policy if exists "plans_public_read" on public.vip_plans_config;
create policy "plans_public_read" on public.vip_plans_config for select using (is_active = true);

drop policy if exists "limits_public_read" on public.vip_limits_config;
create policy "limits_public_read" on public.vip_limits_config for select using (true);

-- User entitlements: SELECT own row ONLY. INSERT/UPDATE/DELETE denied for client roles!
drop policy if exists "entitlements_select_own" on public.user_entitlements;
create policy "entitlements_select_own" on public.user_entitlements for select using (auth.uid() = user_id);

-- User devices: SELECT and DELETE own devices (registration via RPC/Edge Function)
drop policy if exists "devices_select_own" on public.user_devices;
create policy "devices_select_own" on public.user_devices for select using (auth.uid() = user_id);

drop policy if exists "devices_delete_own" on public.user_devices;
create policy "devices_delete_own" on public.user_devices for delete using (auth.uid() = user_id);

-- Daily usage counters: SELECT own counters ONLY (increment via server RPC)
drop policy if exists "usage_select_own" on public.daily_usage_counters;
create policy "usage_select_own" on public.daily_usage_counters for select using (auth.uid() = user_id);

-- Payment submissions: user can SELECT own rows and INSERT new 'submitted' rows only
drop policy if exists "payments_select_own" on public.payment_submissions;
create policy "payments_select_own" on public.payment_submissions for select using (auth.uid() = user_id);

drop policy if exists "payments_insert_own" on public.payment_submissions;
create policy "payments_insert_own" on public.payment_submissions
  for insert with check (auth.uid() = user_id and status = 'submitted');

-- Admin audit log & AI ledger: blocked for normal users (service role / admin edge function only)
drop policy if exists "audit_admin_select" on public.admin_audit_log;
create policy "audit_admin_select" on public.admin_audit_log for select using (public.is_admin_user(auth.uid()));

drop policy if exists "ai_ledger_select_own" on public.ai_usage_ledger;
create policy "ai_ledger_select_own" on public.ai_usage_ledger for select using (auth.uid() = user_id);

-- Private VIP content items: server-side Edge Function (service_role) only.
-- Direct client REST reads are revoked so callers cannot bypass device-limit enforcement.
drop policy if exists "vip_content_gated_read" on public.vip_content_items;
revoke all on public.vip_content_items from anon, authenticated;
