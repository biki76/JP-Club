# JP-Club — Phase 0 Asset Inventory & IP/Security Exposure Audit

**Audit Date:** 2026-12-29  
**Repo HEAD Audited:** `biki76/JP-Club` (`302aa8d` + `fix/immediate-audit-fixes`)

---

## 1. Verified Existing vs. Missing Asset Counts

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:b888dc35bb8bcfbfbc9a1a8a55c2d9b2de5209554c9b43056343e031ee9c895e -->

| Category | Location | Exists Today (Verified) | Target (Parity + Upgrade) | Missing / Gap |
| :--- | :--- | :--- | :--- | :--- |
| **Foundations Lessons** | `data/lessons/minna-001..050/` | **50 lessons** (`1,812` vocab, `217` grammar, `451` kanji, `393` practice, `50` tests; 50/50 have `manifest`, `vocabulary`, `grammar`, `kanji`, `practice`, `listening`, `reading`, `roleplay`, `culture`, `test`) | 50 × 13-part original lessons | Missing dedicated `sentence-patterns.json`, `drills-a/b/c.json`, and `conversation.json` across 50 lessons; `minna-001/listening.json` has empty `audio_url`; `minna-001/reading.json` has placeholder BN (`"এটি I।"`) |
| **Foundations Audio** | `data/lessons/minna-*/honsatsu-audio.json` | **25/50 lessons** (L1–25, 87 Supabase Storage URLs) | 50/50 lessons | **25 lessons missing** (L26–50 N4 audio = 0/25); L1 audio requires IP verification/replacement |
| **Kana & Basics** | `data/kana.json`, `data/basics.json` | Present (Hiragana/Katakana + starter basics) | Full Kana + 30 Everyday Conversations + 49 Vocab Topics | **30 Everyday Conversations** & **49 Topic Vocab sets (~2,264 words)** missing |
| **Kanji Datasets** | `data/kanji/`, `data/kanji-look/` | **1,967 kanji** (`beginners-n5`: 80, `n4`: 155, `n3`: 366, `n2`: 373, `n1`: 993) + `radicals-60.json` + `strokes.json` + `kanji-look/kanji-n5.json` (79) | 60 radicals, 80 beginners, **512 mnemonic track**, **1,978 N5–N1** + compounds | **11 kanji** to reach 1,978; **512-kanji Bengali mnemonic track** missing |
| **KanjiVG Stroke SVGs** | `assets/kanji/` | **2,137 SVGs** (2,153 total SVGs in `assets/`) | 2,137+ precached offline | Present on disk; **offline SW precache/pack bundling** pending |
| **Dictionary Shards** | `data/dict/` | **11 shards / 5,013 vocab entries**, `grammar.json` (266), `kanji-map.json` (4,085) | Full JMdict + Bengali glosses + KRADFILE/RADKFILE radical index | Full JMdict expansion + radical/handwriting index |
| **Graded Readers & Bridge** | `data/readers/`, `data/bridge/`, `data/temabetsu/` | **50 graded readers** (`graded-50.json`), **24 bridge lessons** (`bridge-01..24`), **35 temabetsu readings** (20 inter + 15 adv) | 50 graded + 24 intermediate + 35 themed + audio | Reader audio & full Bengali explanations/exercises |
| **JLPT Exam JSONs** | `data/exams/` (`JLPT_MASTER_QUESTION_BANK/`) | **100 exam sets** (20 × N5–N1), **875 questions total**: N5 `240`, N4 `275`, N3 `180`, N2 `80`, N1 `100` | Full-length original mocks per level | N2 (`80` Qs across 20 sets = 4/set) and N1 (`100` Qs = 5/set) banks are thin and need expansion |
| **JLPT Exam Studio Audio** | `assets/audio/exams/` | **223 MP3s** total: N5 `91` (Sets 01–02), N4 `132` (Sets 01–02), **N3 `0`, N2 `0`, N1 `0`** | Full listening audio across N5–N1 | **N5 Sets 03–20**, **N4 Sets 03–20**, and **all N3/N2/N1** listening MP3s missing |
| **Shadowing Dialogues & Audio** | `data/shadowing/`, `assets/audio/shadowing/` | **15 dialogues** (`elem`: 4, `inter`: 3, `business`: 4, `domains`: 4), **56 studio MP3s** | **240 dialogues** + studio MP3s | **225 dialogues** and corresponding studio MP3s missing |
| **JLPT Skill Tracks** | `data/tracks/`, `data/mimikara/`, `data/shin-kanzen/` | **20 track modules** (4 skills × N5–N1) + `mimikara/vocabulary.json` (**1,659** rows; manifest says 880, some blank `bengali_meaning`) + `shin-kanzen/grammar.json` (**55** rows; manifest says 54) | Original Tango-style N5–N1 vocab (10,000 words) + original N5–N1 skill modules | Manifest count mismatches; Tango-style sentence-building drills missing |
| **Scene Illustrations** | `assets/img/scenes/` | **10 JPGs** (`clinic`, `dialogue`, `factory`, `grocery`, `office`, `restaurant`, `schedule`, `stationery`, `store`, `umbrella`) | Expanded listening & culture illustrations | `assets/img/moon-avatar.png` missing (404 on `tutor.html`); additional exam/culture scenes needed |
| **UI Localization** | `content/i18n/` | `en.json` (1 override key; canonical EN in HTML `data-en`), `ur/hi/ko/ne/zh` (312 keys), `id/vi` (310), `fil` (303) | 100% EN + BN coverage (+ clean RTL CSS if UR kept) | Page-specific CSS has **0** `[dir="rtl"]` rules; all 8 non-EN JSONs still contain `"Minna no Nihongo"` strings |

<!-- /coderabbit-ai-generated:v1 -->

---

## 2. IP Hygiene & Leftover Branding Findings

1. **Commercial Textbook Copy Risk:**
   - `data/lessons/minna-001/grammar.json` contains Minna no Nihongo's trademarked character name **`ミラー`** (`"わたしは ミラーです。"`). Across all 50 lesson directories, only `minna-001/grammar.json` matched the 18-name Minna character/company scan.
   - `scrape_japanivasha_n3.py` is committed at the repo root (scrapes a third-party blog for N3 content) — provenance of `data/mimikara/vocabulary.json` (`1,659` rows) and `data/shin-kanzen/grammar.json` (`55` rows) should be audited/replaced with verified original entries, and stray root scripts (`scrape_japanivasha_n3.py`, `tatusgit status`, etc.) removed after your approval.
   - Commercial textbook names/slugs still appear in `manifest.webmanifest`, `README.md`, `auth.html`, `package.json`, `content/i18n/*.json`, and folder slugs (`data/lessons/minna-*`, `data/mimikara/`, `data/shin-kanzen/`, `data/temabetsu/`).
2. **Leftover "NihonSync" / "Nihongo" Branding:**
   - Fixed on branch `fix/immediate-audit-fixes`: `index.html`, `home.html`, `flashcards.html`, `kanji.html`, `quiz.html` `<title>` tags.
   - Remaining non-title references: `privacy.html:124` & `terms.html:124` CSS comments, `README.md:39` (`https://biki76.github.io/NihonSync/`), `manifest.webmanifest` (`"short_name": "Nihongo"`).
3. **Open-License Attribution (`credits.html` / `js/credits.js`):**
   - `credits.html` renders attributions via `js/credits.js`. On `fix/immediate-audit-fixes`, `RADKFILE` and `JMdict` (CC BY-SA 4.0) were added alongside `KANJIDIC2`, `KRADFILE`, and `KanjiVG` (CC BY-SA 3.0). Still need `ASSETS_LICENSES.md` at repo root.

---

## 3. Public-Repo VIP Exposure (Must Move to Private Supabase Storage / Tables)

Because `biki76/JP-Club` is a **public GitHub repository** served statically on GitHub Pages, **no file in `data/`, `assets/`, `JLPT_MASTER_QUESTION_BANK/`, `JLPT_ZIPS/`, or git history can be truly locked behind a client-side paywall**.

### Recommended Split (Awaiting Your Approval)
- **Keep Free & Public in Repo (fast offline SEO/acquisition funnel):**
  - Pre-N5 Kana & Basics (`data/kana.json`, `data/basics.json`)
  - KanjiVG SVGs (`assets/kanji/` — CC BY-SA 3.0 share-alike), `data/kanji/radicals-60.json`, `strokes.json`, `beginners-n5.json`
  - Dictionary shards (`data/dict/` — CC BY-SA 4.0)
  - Foundations Lessons 1–50 core vocab/grammar text (SRS rate limits enforced server-side)
  - JLPT N5 & N4 practice tracks + N3–N1 Lessons 1–5 + Exam Sets 1–5 (older/starter sets)
  - Specialized Fields Lessons 1–5 (free preview)
- **Move to Private Supabase Storage / RLS-Protected Postgres Tables (VIP-Only, served via Edge Functions with JWT + entitlement check):**
  - **JLPT N3–N1 Practice Lessons 6+** and full answer explanations
  - **Newest Original Mock Exam Sets** (e.g., Sets 6–20 per level) + N3–N1 exam listening MP3s
  - **N2/N1 Reading Translations & Full Explanations** (currently in `data/temabetsu/`, `data/bridge/`, `data/readers/` VIP tier)
  - **Specialized-Field Lessons 6+ Speaking Drills & Quizzes**
  - **Remove `JLPT_MASTER_QUESTION_BANK/` and `JLPT_ZIPS/` from public serving** (or move VIP sets out of public repo; note: anything already in git history remains historically visible unless history is rewritten or new VIP sets are authored exclusively in private Supabase storage).
- **VIP Offline Pack Caching & Expiry Design:**
  - VIP user requests an offline pack → Edge Function verifies active VIP subscription & device slot (≤ 2 devices), returns a **short-lived signed manifest + encrypted or TTL-tagged pack payload** with `expires_at = min(vip_expires_at, now + 14 days)`.
  - Service Worker stores it in `jpclub-vip-pack-*` with metadata; on every page boot (and before serving from cache), `sw.js` checks `expires_at` and revokes/purges `jpclub-vip-pack-*` if expired or if the server returns `vip_active: false`.
