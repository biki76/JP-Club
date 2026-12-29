# JP-Club — Upgrade Roadmap (`ROADMAP.md`)

**Workflow:** `gsd-core` (Discuss → Plan → Execute → Verify → Ship) · `obra-superpowers` (Brainstorm → Plan → TDD → Verify) · `coderabbit-skills` (Pre-merge review & security triage).

## Phase 0 — Immediate Fixes & Full Audit (Complete)
- Verified and patched live regressions on `fix/immediate-audit-fixes`.
- Delivered `PARITY_MATRIX.md`, `ASSET_INVENTORY.md`, `CONTEXT.md`, `STATE.md`, `ROADMAP.md`.

## Phase 1 — Server-Authoritative Monetization, Entitlements, Admin & Legal (Implemented on Branch)
- **Database & RLS:** `supabase/migrations/202612290001_phase1_vip_monetization.sql` (`vip_plans_config` half-price BDT/USD plans, `vip_limits_config`, `user_entitlements`, `user_devices` max 2, `daily_usage_counters`, `payment_submissions` unique `tx_id`, `admin_audit_log`, `ai_usage_ledger` monthly cost cap, `vip_content_items`).
- **Edge Functions:** `entitlements-api` & `admin-api` (bKash/Nagad manual approval, PayPal auto-activation webhook ready, expiring VIP offline pack TTL).
- **Frontend & Legal:** `upgrade.html`, `admin.html`, `refund-policy.html`, `js/entitlements.js`, `css/vip.css`, `ASSETS_LICENSES.md`, `js/shell.js` nav, `sw.js` `v143`.
- **Verification:** `tests/phase1-entitlements.test.mjs` (6/6 suites passing).

## Phase 2 — Learning Engine Parity & High-Value Tools (Next)
- **Lessons:** Upgrade `lesson.html` to 13-part layout (Drills A/B/C, Sentence Patterns, Role-Play, Culture Notes, Timed Test).
- **SRS:** Unify `flashcards.html` (Lesson Vocab, Combined Lesson, Kanji, JLPT Decks, Grammar SRS) with server-backed daily limits & visible "left today" counters.
- **Tools:** Build `conjugation.html`, `translate.html` (Free 50/day 2k chars vs VIP 5k chars), contextual "Ask AI" inside lessons/readers/exams, `my-reading.html` (paste + 30/day VIP photo OCR), and radical/handwriting lookup in `dictionary.html`.

## Phase 3 — Design Craft, 100% Localization (All 10 Locales), Accessibility & Performance (Lighthouse 90+)
- **100% Localization (Approved Task):** Keep all 8 partial non-EN/BN locales (`vi`, `zh`, `id`, `ko`, `fil`, `ne`, `hi`, `ur`) visible and bring every locale to 100% key coverage (including Today's phrase, Upgrade/VIP strings, and stripping remaining commercial textbook strings), plus complete `[dir="rtl"]` CSS mirroring across all page stylesheets for Urdu.
- Eliminate remaining 117 raw hex / 31 rgba outside `tokens.css` and 88 UI emojis.
- Add 6–9 WCAG-verified accent color presets, fix `/assets/img/moon-avatar.png` & `/content/index.json` 404s, unify `tutor.html` shell affordances.
- Final pass: prune unused Tailwind CSS, self-host Noto Sans JP/Bengali (OFL), precache KanjiVG, localize "Play all", export SVG icons to PNG.

## Phase 4 — Original Content & Studio Audio Sprints
- Clean IP risks (`ミラー` in `minna-001/grammar.json`, audit `mimikara`/`shin-kanzen`, remove `scrape_japanivasha_n3.py` with approval).
- Produce **1 gold-standard sample** per track for user approval, then batch-generate & peer-check (`needs human review` tag):
  - Kanji: 80 → 512 (Bengali mnemonic track) → 1,978 N5–N1.
  - Exam audio: N5 Sets 15–20 & N4 Sets 3–15 (`tools/generate_studio_audio.py`).
  - Shadowing: 15 → 240 dialogues with A/B mute & studio audio.
  - Expand N3–N1 mock banks & SSW specialized-field lessons.
