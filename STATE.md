# JP-Club — Execution State (`STATE.md`)

**Last Updated:** 2026-12-29  
**Current Phase:** Phase 1 (Monetization, Entitlements, Admin & Legal) — **Implemented & Verified on Branch `feat/phase1-monetization-entitlements`**  
**Branch Stack:** `main` (`302aa8d`) → `fix/immediate-audit-fixes` (`70ad95b`) → `feat/phase1-monetization-entitlements`

## Approved User Decisions (Locked in Phase 0 → Phase 1)
1. **VIP Pricing (Half of reference site, editable in `vip_plans_config`):**
   - 3 Months (`vip_3m`, 90d): **৳380 / $3**
   - 6 Months (`vip_6m`, 180d): **৳630 / $5**
   - 1 Year (`vip_1y`, 365d): **৳1,000 / $8**
2. **Free vs. Private Supabase Split:** Free acquisition/foundation assets stay public in repo; VIP-only payloads (N3–N1 L6+ practice, newest original mocks, N2/N1 full reading explanations, SSW L6+ quizzes, expiring VIP offline packs) are gated server-side via `vip_content_items` RLS + private `vip-content` Storage bucket.
3. **8 Partial Non-EN/BN Locales:** Keep all 8 locales (`vi`, `zh`, `id`, `ko`, `fil`, `ne`, `hi`, `ur`) visible in the language switcher and complete 100% translation + full page-CSS RTL mirroring in Phase 3.

## Phase 1 Completed
- [x] `supabase/migrations/202612290001_phase1_vip_monetization.sql` — 9 RLS-protected tables, editable config tables, atomic `consume_daily_quota`, `register_user_device` (max 2), `approve_payment_and_grant_vip` (duration stacking), `check_ai_monthly_budget`, unique `tx_id`.
- [x] `supabase/functions/_shared/entitlements.ts`, `entitlements-api/index.ts`, `admin-api/index.ts`.
- [x] `js/entitlements.js` (memory-only server-authoritative client, lock card, quota pill, 7-day expiry banner, expired VIP cache purge).
- [x] `css/vip.css` (0 raw hex/rgba), `upgrade.html` + `js/upgrade.js`, `admin.html` + `js/admin.js`, `refund-policy.html`, cleaned `privacy.html` & `terms.html`, `ASSETS_LICENSES.md`.
- [x] Wired `Upgrade VIP` in `js/shell.js` and bumped `sw.js` to `v143`.
- [x] All 6 automated suites in `tests/phase1-entitlements.test.mjs` passing.

## Next Action
1. User deploys migration + Edge Functions to Supabase, sets bKash/Nagad numbers in `vip_limits_config` (`payment_channels`), and marks their admin UUID (`is_admin = true` in `user_entitlements`).
2. Run local `coderabbit review --agent --type committed --base main`, merge after approval, and begin **Phase 2 (13-part Lessons, Unified SRS, Conjugation, Translate, Contextual AI, My Reading, Radical/Handwriting Dictionary)**.
