# JP-Club — Upgrade Roadmap (`ROADMAP.md`)

**Workflow:** `gsd-core` (Discuss → Plan → Execute → Verify → Ship) · `obra-superpowers` (Brainstorm → Plan → TDD → Verify) · `coderabbit-skills` (Pre-merge review & security triage).

## Phase 0 — Immediate Fixes & Full Audit (Complete, Awaiting Sign-Off)
- Verify and patch live regressions on `fix/immediate-audit-fixes`.
- Deliver `PARITY_MATRIX.md`, `ASSET_INVENTORY.md`, `CONTEXT.md`, `STATE.md`, `ROADMAP.md`.

## Phase 1 — Server-Authoritative Monetization, Entitlements, Admin & Legal
- **Architect (first):** Lock Supabase SQL migrations (`vip_plans_config`, `user_entitlements`, `user_devices`, `daily_usage_counters`, `payment_submissions`, `admin_audit_log`, `ai_usage_ledger`), RLS policies, and Edge Function contracts.
- **Backend:** Implement server-side quota enforcement, 2-device registration/removal, unique-`tx_id` bKash/Nagad manual submission + PayPal webhook auto-activation, private VIP content delivery, expiring VIP offline pack tokens, and AI rate/cost caps.
- **UI/Frontend:** Build `upgrade.html` (bilingual comparison, 3-step payment, copy-number, status tracker), `admin.html`, device manager, friendly lock screens, visible "left today" counters, and 7-day expiry reminder.
- **Legal:** Update `privacy.html` & `terms.html`; publish bilingual `refund-policy.html` and `ASSETS_LICENSES.md`.

## Phase 2 — Learning Engine Parity & High-Value Tools
- **Lessons:** Upgrade `lesson.html` to 13-part layout (Drills A/B/C, Sentence Patterns, Role-Play, Culture Notes, Timed Test).
- **SRS:** Unify `flashcards.html` (Lesson Vocab, Combined Lesson, Kanji, JLPT Decks, Grammar SRS) with server-backed daily limits.
- **Tools:** Build `conjugation.html`, `translate.html` (Free 50/day 2k chars vs VIP 5k chars), contextual "Ask AI" inside lessons/readers/exams, `my-reading.html` (paste + 30/day VIP photo OCR), and radical/handwriting lookup in `dictionary.html`.

## Phase 3 — Design Craft, Accessibility & Performance (Lighthouse 90+)
- Eliminate remaining 117 raw hex / 31 rgba outside `tokens.css` and 88 UI emojis.
- Add 6–9 WCAG-verified accent color presets, fix `/assets/img/moon-avatar.png` & `/content/index.json` 404s, unify `tutor.html` shell affordances, and complete RTL CSS mirroring if Urdu is retained.
- Final pass: remove unused Tailwind rules, self-host Noto Sans JP/Bengali (OFL), precache KanjiVG, localize "Play all", export SVG icons to PNG.

## Phase 4 — Original Content & Studio Audio Sprints
- Clean IP risks (`ミラー` in `minna-001/grammar.json`, audit `mimikara`/`shin-kanzen`, remove `scrape_japanivasha_n3.py` with approval).
- Produce **1 gold-standard sample** per track for user approval, then batch-generate & peer-check (`needs human review` tag):
  - Kanji: 80 → 512 (Bengali mnemonic track) → 1,978 N5–N1.
  - Exam audio: N5 Sets 15–20 & N4 Sets 3–15 (`tools/generate_studio_audio.py`).
  - Shadowing: 15 → 240 dialogues with A/B mute & studio audio.
  - Expand N3–N1 mock banks & SSW specialized-field lessons.
