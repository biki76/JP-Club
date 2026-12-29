-- Keep the transition and its audit entry in one service-only transaction.
create or replace function public.review_payment(
  p_admin uuid, p_payment uuid, p_status text, p_note text
) returns jsonb language plpgsql set search_path = public as $$
declare
  pay public.payment_submissions%rowtype;
begin
  if not public.is_admin_user(p_admin) then raise exception 'admin_forbidden'; end if;
  update public.payment_submissions
  set status = p_status, reviewed_by = p_admin,
      reviewed_at = case when p_status = 'rejected' then now() else reviewed_at end,
      admin_note = case when p_status = 'rejected' then p_note else admin_note end
  where id = p_payment and (
    (p_status = 'checking' and status = 'submitted') or
    (p_status = 'rejected' and status in ('submitted','checking'))
  ) returning * into pay;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found_or_already_processed');
  end if;
  insert into public.admin_audit_log(admin_user_id, action, target_user_id, payment_id, details)
  values (p_admin, case when p_status = 'checking' then 'mark_checking' else 'reject_payment' end,
          pay.user_id, pay.id, jsonb_build_object('tx_id', pay.tx_id, 'note', p_note));
  return jsonb_build_object('ok', true, 'status', pay.status, 'payment_id', pay.id);
end;
$$;

create or replace function public.change_vip(
  p_admin uuid, p_target uuid, p_days integer, p_reason text
) returns jsonb language plpgsql set search_path = public as $$
declare
  expiry timestamptz;
  granting boolean := p_days > 0;
begin
  if not public.is_admin_user(p_admin) then raise exception 'admin_forbidden'; end if;
  if p_days is null or p_days not between 0 and 3650 then raise exception 'invalid_days'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_target::text || ':entitlement', 0));
  insert into public.user_entitlements as ent(user_id, tier, starts_at, expires_at)
  values (p_target, case when granting then 'vip' else 'free' end,
          case when granting then now() end, case when granting then now() + make_interval(days => p_days) end)
  on conflict (user_id) do update set
    tier = excluded.tier, updated_at = now(),
    starts_at = case when granting then now() else ent.starts_at end,
    expires_at = case when granting then greatest(now(), ent.expires_at) + make_interval(days => p_days) end
  returning expires_at into expiry;
  insert into public.admin_audit_log(admin_user_id, action, target_user_id, details)
  values (p_admin, case when granting then 'grant_vip' else 'revoke_vip' end, p_target,
          jsonb_build_object('days', p_days, 'expires_at', expiry, 'reason', p_reason));
  return jsonb_build_object('ok', true, 'user_id', p_target, 'expires_at', expiry,
                            'tier', case when granting then 'vip' else 'free' end);
end;
$$;

-- Audio playback must not consume extra conversation turns.
insert into public.vip_limits_config(config_key, free_value, vip_value, unit)
values ('ai_speech_daily', 0, 100, 'requests_per_day') on conflict do nothing;

-- Reserve an estimated cost for the whole request (including provider fallbacks).
-- Operators can tune the USD estimate per route in the monthly cap metadata.
create or replace function public.reserve_ai_request(p_user_id uuid, p_route text)
returns jsonb language plpgsql set search_path = public as $$
declare
  feature_key text;
  cost numeric(10,6);
  budget jsonb;
  quota jsonb;
begin
  if p_route not in ('ai-tutor','voice-tutor','voice-transcribe','voice-speak') then
    raise exception 'invalid_route';
  end if;
  feature_key := case when p_route = 'voice-transcribe' then 'ai_pronunciation_daily'
                      when p_route = 'voice-speak' then 'ai_speech_daily' else 'ai_tutor_daily' end;
  perform pg_advisory_xact_lock(hashtextextended('ai_monthly_cost_cap_usd', 0));
  select coalesce((meta->'reservation_usd'->>p_route)::numeric, 0.01) into cost
    from public.vip_limits_config where config_key = 'ai_monthly_cost_cap_usd';
  budget := public.check_ai_monthly_budget();
  if cost is null or cost <= 0 or (budget->>'spent_usd')::numeric + cost > (budget->>'cap_usd')::numeric then
    return jsonb_build_object('allowed', false, 'reason', 'monthly_ai_cost_cap_reached');
  end if;
  quota := public.consume_daily_quota(p_user_id, feature_key, 1);
  if (quota->>'allowed')::boolean is not true then return quota; end if;
  insert into public.ai_usage_ledger(user_id, feature, estimated_cost_usd) values (p_user_id, p_route, cost);
  return quota;
end;
$$;

revoke execute on function public.review_payment(uuid,uuid,text,text),
  public.change_vip(uuid,uuid,integer,text), public.reserve_ai_request(uuid,text) from public, anon, authenticated;
grant execute on function public.review_payment(uuid,uuid,text,text),
  public.change_vip(uuid,uuid,integer,text), public.reserve_ai_request(uuid,text) to service_role;

alter table public.payment_submissions add column if not exists refund_requested_at timestamptz;
-- Refund flags are set only by the authenticated Edge route.
drop policy if exists "payments_insert_own" on public.payment_submissions;
create policy "payments_insert_own" on public.payment_submissions for insert
  with check (auth.uid() = user_id and status = 'submitted' and refund_requested_at is null);
