import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

console.log('Running Phase 1 Entitlements, Security & Design System Tests...');

// 1. SQL Migration Security & Server-Authoritative Invariants
const sql = fs.readFileSync('supabase/migrations/202612290001_phase1_vip_monetization.sql', 'utf8');
await import('./db/phase1.mjs');
const requiredTables = [
  'vip_plans_config',
  'vip_limits_config',
  'user_entitlements',
  'user_devices',
  'daily_usage_counters',
  'payment_submissions',
  'admin_audit_log',
  'ai_usage_ledger',
  'vip_content_items',
];
for (const tbl of requiredTables) {
  assert.match(sql, new RegExp(`alter table public\\.${tbl} enable row level security;`, 'i'), `RLS must be enabled on ${tbl}`);
}
assert.match(sql, /constraint payment_submissions_tx_id_unique unique \(tx_id\)/i, 'tx_id must have UNIQUE constraint');
assert.doesNotMatch(sql, /create policy .* on public\.user_entitlements for (insert|update|delete)/i, 'Clients must NEVER be allowed to insert/update/delete user_entitlements');
assert.doesNotMatch(sql, /create policy .* on public\.payment_submissions for update/i, 'Clients must NEVER be allowed to update payment_submissions status');
assert.match(sql, /revoke all on public\.vip_content_items from anon,\s*authenticated;/i, 'Direct client REST reads of vip_content_items must be revoked');
assert.doesNotMatch(sql, /create policy "vip_content_gated_read"/i, 'Direct client SELECT policy on vip_content_items must stay removed');
assert.match(sql, /greatest\(coalesce\(expires_at, now\(\)\), now\(\)\)/i, 'VIP renewal must stack onto remaining time');
assert.match(sql, /ai_monthly_cost_cap_usd/i, 'Global AI monthly cost cap must be configured');
assert.match(sql, /revoke execute on function public\.approve_payment_and_grant_vip\(uuid, uuid, text\) from public, anon, authenticated;/i, 'approve_payment_and_grant_vip must revoke client EXECUTE');
assert.match(sql, /revoke execute on function public\.consume_daily_quota\(uuid, text, integer\) from public, anon, authenticated;/i, 'consume_daily_quota must revoke client EXECUTE');
assert.match(sql, /revoke execute on function public\.register_user_device\(uuid, text, text\) from public, anon, authenticated;/i, 'register_user_device must revoke client EXECUTE');
assert.match(sql, /revoke execute on function public\.check_ai_monthly_budget\(\) from public, anon, authenticated;/i, 'check_ai_monthly_budget must revoke client EXECUTE');
assert.match(sql, /\('vip_3m'.*90,\s*380,\s*3\.00/i, '3-month half-price plan (380 BDT / $3) must be seeded');
assert.match(sql, /\('vip_6m'.*180,\s*630,\s*5\.00/i, '6-month half-price plan (630 BDT / $5) must be seeded');
assert.match(sql, /\('vip_1y'.*365,\s*1000,\s*8\.00/i, '1-year half-price plan (1000 BDT / $8) must be seeded');
console.log('  [PASS] 1. SQL RLS, unique tx_id, VIP stacking, AI cost cap, and half-price plans verified');

// 2. Client Bypass Resistance: Forging localStorage cannot elevate Free user to VIP or Admin
const fakeStorage = new Map([
  ['jpclub_vip', 'true'],
  ['tier', 'vip'],
  ['is_vip', 'true'],
  ['is_admin', 'true'],
  ['vip_expires_at', '2099-12-31T00:00:00Z'],
]);
const events = [];
const sandbox = {
  window: {
    SUPABASE_CONFIG: { url: 'https://example.supabase.co', anonKey: 'test' },
    addEventListener: () => {},
    dispatchEvent: (e) => events.push(e),
    crypto: { getRandomValues: (arr) => arr.fill(7) },
  },
  document: {
    readyState: 'loading',
    documentElement: { lang: 'en', getAttribute: () => 'en' },
    addEventListener: () => {},
    getElementById: () => null,
    querySelector: () => null,
  },
  navigator: { userAgent: 'Mozilla/5.0 Android' },
  localStorage: {
    getItem: (k) => (fakeStorage.has(k) ? fakeStorage.get(k) : null),
    setItem: (k, v) => fakeStorage.set(k, String(v)),
  },
  CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
  setTimeout,
  clearTimeout,
  Promise,
  Date,
  Math,
  Array,
  Uint8Array,
  Object,
  String,
  Boolean,
  Number,
  Error,
  encodeURIComponent,
};
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync('js/entitlements.js', 'utf8'), sandbox);
assert.equal(sandbox.window.JPClubVIP.isVip(), false, 'Forged localStorage must NEVER grant VIP');
assert.equal(sandbox.window.JPClubVIP.isAdmin(), false, 'Forged localStorage must NEVER grant Admin');
const lockHtml = sandbox.window.JPClubVIP.renderLockCard({ titleEn: 'AI Tutor', titleBn: 'এআই টিউটর' });
assert.match(lockHtml, /upgrade\.html/, 'Lock card must link to upgrade.html');
console.log('  [PASS] 2. Client localStorage VIP/Admin forgery resistance verified');

// 3. Token-only CSS check (0 raw hex or rgb/rgba in css/vip.css)
const vipCss = fs.readFileSync('css/vip.css', 'utf8');
assert.doesNotMatch(vipCss, /#[0-9a-fA-F]{3,8}\b/, 'css/vip.css must contain 0 raw hex colors');
assert.doesNotMatch(vipCss, /\brgba?\s*\(/i, 'css/vip.css must contain 0 raw rgb/rgba colors');
console.log('  [PASS] 3. css/vip.css token-only rule (0 raw hex/rgba) verified');

// 4. Zero UI Emojis in Phase 1 HTML/JS
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
for (const file of ['upgrade.html', 'admin.html', 'refund-policy.html', 'js/entitlements.js', 'js/upgrade.js', 'js/admin.js']) {
  const txt = fs.readFileSync(file, 'utf8');
  assert.doesNotMatch(txt, emojiRe, `${file} must contain 0 UI emojis`);
}
console.log('  [PASS] 4. Zero UI emojis across all Phase 1 HTML/JS verified');

// 5. Edge Function security checks (JWT required, server admin check, no hardcoded secrets)
const entFn = fs.readFileSync('supabase/functions/entitlements-api/index.ts', 'utf8');
const admFn = fs.readFileSync('supabase/functions/admin-api/index.ts', 'utf8');
assert.match(entFn, /requireAuthenticatedUser/, 'entitlements-api must verify Supabase JWT');
assert.match(admFn, /is_admin/, 'admin-api must enforce server-side is_admin check');
assert.doesNotMatch(entFn + admFn, /eyJhbGciOi/, 'No hardcoded JWTs or secrets in Edge Functions');
console.log('  [PASS] 5. Edge Function auth & secret hygiene verified');

// 6. Service Worker precache check
const sw = fs.readFileSync('sw.js', 'utf8');
assert.match(sw, /const VERSION\s*=\s*'v144';/, 'sw.js must be bumped to v144');
for (const asset of ['upgrade.html', 'admin.html', 'refund-policy.html', 'css/vip.css', 'js/entitlements.js', 'js/upgrade.js', 'js/admin.js']) {
  assert.ok(sw.includes(`'${asset}'`), `sw.js PRECACHE must include ${asset}`);
}
console.log('  [PASS] 6. sw.js v144 PRECACHE completeness verified');

console.log('\nALL 6 PHASE 1 VERIFICATION SUITES PASSED.');
