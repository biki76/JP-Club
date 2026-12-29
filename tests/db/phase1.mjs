import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const scalar = async sql => (await db.query('select (' + sql + ') as value')).rows[0].value;
try {
  // Mirror Supabase's default client grants so a missing REVOKE is observable.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  for (const migration of ['202612290001_phase1_vip_monetization', '202612290002_phase1_transactions']) {
    await db.exec(fs.readFileSync('supabase/migrations/' + migration + '.sql', 'utf8'));
  }
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const privileged = role === 'service_role';
    assert.equal(await scalar(`has_any_column_privilege('${role}', 'public.vip_content_items', 'SELECT')`), privileged, role);
    for (const rpc of [
      'approve_payment_and_grant_vip(uuid,uuid,text)', 'consume_daily_quota(uuid,text,integer)',
      'register_user_device(uuid,text,text)', 'check_ai_monthly_budget()', 'reserve_ai_request(uuid,text)',
      'review_payment(uuid,uuid,text,text)', 'change_vip(uuid,uuid,integer,text)',
    ]) {
      assert.equal(await scalar(`has_function_privilege('${role}', 'public.${rpc}', 'EXECUTE')`), privileged, role + ' ' + rpc);
    }
  }
  assert.equal(await scalar(`select count(*)::int from pg_policies where schemaname='public'
    and tablename='vip_content_items' and cmd in ('SELECT','ALL') and permissive='PERMISSIVE'
    and roles && array['public','authenticated','anon']::name[]`), 0);

  const admin = crypto.randomUUID(), user = crypto.randomUUID(), payment = crypto.randomUUID();
  await db.exec(`
    insert into auth.users values ('${admin}'), ('${user}');
    insert into user_entitlements(user_id,is_admin) values ('${admin}',true);
    insert into payment_submissions(id,user_id,plan_id,method,amount_bdt,tx_id)
      values ('${payment}','${user}','vip_3m','bkash',380,'TEST123');
    set role service_role;
  `);
  const checking = `review_payment('${admin}','${payment}','checking','')`;
  assert.equal((await scalar(checking)).ok, true);
  assert.equal((await scalar(checking)).ok, false);
  assert.equal(await scalar('select count(*)::int from admin_audit_log'), 1);
  const grant = `change_vip('${admin}','${user}',30,'test')`;
  await db.exec('reset role; revoke insert on admin_audit_log from service_role; set role service_role');
  await assert.rejects(scalar(grant), /permission denied for table admin_audit_log/);
  assert.equal(await scalar(`is_active_vip('${user}')`), false);
  await db.exec('reset role; grant insert on admin_audit_log to service_role; set role service_role');
  const reserve = `reserve_ai_request('${user}','ai-tutor')`;
  assert.equal((await scalar(reserve)).reason, 'vip_required');
  assert.equal((await scalar(grant)).ok, true);
  await db.exec("update vip_limits_config set vip_value=1 where config_key='ai_tutor_daily'");
  assert.equal((await scalar(reserve)).allowed, true);
  assert.equal((await scalar(reserve)).reason, 'daily_limit_reached');
  await db.exec('update ai_usage_ledger set estimated_cost_usd=24.999');
  assert.equal((await scalar(reserve)).reason, 'monthly_ai_cost_cap_reached');
  assert.equal(await scalar('select count(*)::int from ai_usage_ledger'), 1);
} finally {
  await db.close();
}
