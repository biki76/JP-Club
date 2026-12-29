# JP-Club — Brownfield Project Context (`CONTEXT.md`)

**Updated:** 2026-12-29  
**Repo:** `biki76/JP-Club` (`main` @ `302aa8d`, active fix branch `fix/immediate-audit-fixes` @ `d9efd1b`)  
**Live URL:** `https://biki76.github.io/JP-Club/home.html`

## Architecture & Invariants (Verified Against Code)
- **Runtime:** Zero-build vanilla JS (IIFEs), semantic HTML5 (28 pages), PWA (`sw.js` v142 on branch, `manifest.webmanifest`), local compiled `css/tailwind.css` (v3.4.17, 0 CDN hits), GitHub Pages under `/JP-Club/`.
- **Local-First Study State:** `localStorage` is source of truth for study progress; `js/cloud.js` intercepts `Storage.prototype.setItem` and debounces sync to Supabase `user_state`. Branch `fix/immediate-audit-fixes` bridges `storage:updated` and `sync:completed` events for Track A–H listeners.
- **Server-Authoritative Exception (New):** VIP entitlements, daily usage limits, 2-device registry, payment submissions (`tx_id` unique), and AI rate/cost caps MUST be enforced server-side via Supabase RLS + Edge Functions. Never trust `localStorage` for VIP status.
- **Supabase:** Project URL in `js/supabase-config.js` (`window.SUPABASE_CONFIG.url`, `anonKey`). 4 Edge Functions (`ai-tutor`, `voice-speak`, `voice-transcribe`, `voice-tutor`). No `supabase/migrations/` folder yet.
- **Bilingual & RTL:** `data-en` / `data-bn` via `js/i18n.js` & `js/ui-lang.js`. Japanese blocks require `lang="ja" dir="ltr"`.
- **Design System:** Tokens in `css/tokens.css`; monochrome `currentColor` SVGs; no UI emojis; ARIA; `prefers-reduced-motion`; `--touch-min` targets.
- **Product Boundary:** Strict separation from `NihonSync`. KanjiVG (CC BY-SA 3.0) only — never HanziWriter.

## Known Debt & Risks (From Phase 0 Audit)
1. **Direct Supabase Writes Outside `cloud.js`:** `js/auth-ui.js:278-279` and `auth-callback.html:50-54` write `profiles` directly.
2. **Design System Drift:** 117 raw hex and 31 `rgb/rgba` outside `tokens.css` (heaviest in `ai-tutor.css`, `slimo.css`, `theme-v2.css`); 88 UI emojis/symbols in HTML/JS (heaviest in `js/slimo.js`).
3. **Missing Local Assets (404s):** `/assets/img/moon-avatar.png` (`tutor.html`) and root-relative `/content/index.json` (8 pages).
4. **IP Hygiene:** `data/lessons/minna-001/grammar.json` contains `ミラー`; `scrape_japanivasha_n3.py` is in repo root; commercial book names remain in `manifest.webmanifest`, `README.md`, `auth.html`, `package.json`, and 8 non-EN `content/i18n/*.json`.
5. **Public-Repo VIP Exposure:** All `data/`, `assets/`, `JLPT_MASTER_QUESTION_BANK/`, and `JLPT_ZIPS/` files are public; VIP-gated content must move to private Supabase Storage/tables.
6. **RTL Gap:** Page-specific CSS has 0 `[dir="rtl"]` rules.

## Active Non-Goals (Until Approved)
- No merging to `main`, deploying, deleting files, or spending money without explicit user approval.
- No scraping or copying vnjpclub/textbook/official JLPT past paper material.
- No placeholder stubs, fake testimonials, or unverified "complete" lessons.
