### Implementation Phases

#### Completed Phases (0-12)
* Phase 0: Project initialization, directory structure, and zero-build setup.
* Phase 1: Design system setup (CSS variables, Tailwind CDN, typography).
* Phase 2: Supabase integration and authentication flow.
* Phase 3: Local-first architecture (localStorage + cloud.js interceptor).
* Phase 4: Bilingual UI framework (i18n.js, data-en/data-bn toggling).
* Phase 5: Minna no Nihongo Lesson 1 & 2 data structures and rendering.
* Phase 6: Vocabulary and Grammar card components.
* Phase 7: Kanji basic display and stroke order SVG integration.
* Phase 8: PWA setup (Service Worker, manifest.json, offline caching).
* Phase 9: Progress tracking and localStorage persistence.
* Phase 10: Cloud sync debouncing and conflict resolution.
* Phase 11: Audio playback engine for vocabulary and dialogues.
* Phase 12: Final polish, bug fixes, and baseline accessibility audit.

#### Deferred Items (Scheduled for Phase 24 — Do Not Touch Earlier)
* Removing Tailwind CDN (~380KB) for production build optimization.
* Self-hosting Google Fonts (e.g., Noto Sans JP / Noto Sans Bengali, SIL OFL).
* Audio "Play all" localization and keyboard shortcuts (global reader controls move to Phase 14; full cleanup in Phase 24).
* KanjiVG offline pre-caching and canvas text alternatives.
* Exporting inline SVG icons to PNG for broader compatibility.

---

### Pre-Phase 13 Guardrails (IP & Storage)

#### Legal Content-Sourcing Rules
* **Core Textbooks & Tracks:** Never copy verbatim sentences, dialogues, CD audio, reading passages, exercises, or trademarked branding from commercial textbooks (*Minna no Nihongo*, *Shin Kanzen Master*, *Somatome*, *Mimikara Oboeru*, *Speed Master*, *Marugoto*, *Tango*). Author 100% original JP-Club tracks aligned to JLPT N5–N1 competencies with native Bengali SOV grammar explanations.
* **JLPT Mock Exams:** Never host official JEES / Japan Foundation past papers or audio. Author 100% original JLPT-format mock exams replicating public structure (`問題1–5`, timing, section cutoffs) and label explicitly as *Original Practice Mock*.
* **Kanji & Radicals:** Use open-licensed datasets (**KANJIDIC2**, **KRADFILE/RADKFILE** via EDRDG CC BY-SA 4.0, and **KanjiVG** CC BY-SA 3.0) paired with original Bengali/English mnemonics and compound selections.
* **Dictionary & Inline Lookup:** Build static JSON shards from **JMdict** (EDRDG CC BY-SA 4.0) plus original Bengali glosses.
* **Audio & Shadowing:** Use original scripted dialogues with commercially licensed neural TTS, properly attributed VOICEVOX (per speaker terms), Web Speech API `ja-JP` fallback, or commissioned native recordings.
* **IP Hygiene Check (`minna-001.json`, `minna-002.json`):** Confirm all existing dialogues, sentences, and audio are 100% original; use original display branding in the UI while preserving existing filenames so Phases 0–12 remain untouched.
* **Live Attribution:** Maintain `/src/credits.js` from Phase 13 onward, appending each open dataset's license entry the moment its data enters `/data`.

#### Storage Split (`localStorage` vs. Cache API)
* Keep `localStorage` (and `cloud.js` Supabase sync payloads) strictly for compact user state (progress, SRS cards, preferences, exam scores) to stay well under the ~5MB browser quota.
* Store static JSON lessons, dictionary shards, KanjiVG SVGs, and audio in `/data` and `/assets`, cached on demand via the Service Worker Cache API.

---

### Planned Roadmap (Phases 13–24)

Every phase is strictly **additive**, zero-build vanilla JS, token-styled (`var(--*)`, no raw hex colors), bilingual (`data-en` / `data-bn`), accessible (semantic HTML, ARIA, keyboard nav, `prefers-reduced-motion`), and routed through `localStorage` -> `cloud.js` for state persistence.

* **Phase 13 — Credits + Pre-N5 Kana & Basics**
  * Scope: Open-license attribution view/modal (`/src/credits.js`); Hiragana & Katakana charts (46 gojuon + dakuten/handakuten + yoon), row-by-row lessons, KanjiVG stroke-order viewer, pronunciation audio + Web Speech API fallback, everyday greetings, survival phrases, and starter topic vocab.
  * Additive Files & State: `/src/credits.js`, `/data/kana.json`, `/data/basics.json`, `/src/kana.js`; `localStorage` key `jpclub_kana_progress`.
* **Phase 14 — 50-Lesson Index & Global Reader Controls**
  * Scope: 50-lesson grid index with progress rings & JLPT badges; global furigana visibility toggle, audio playback speed (`0.85x` / `1.0x`), and keyboard shortcuts.
  * Additive Files & State: `/data/course-index.json`, `/src/catalog.js`, `/src/reader-controls.js`; `localStorage` key `jpclub_prefs`.
* **Phase 15 — Full 13-Part Lesson Engine + N5 Core (Lessons 3–25)**
  * Scope: Extended additive lesson schema covering patterns, drills A/B/C, conversation/role-play, listening tasks, Mondai quizzes, culture notes, lesson kanji, and timed per-lesson review tests; 100% original Bengali-first N5 curriculum (`minna-003.json`–`minna-025.json`).
  * Additive Files & State: `/data/minna-003.json`–`025.json`, `/src/lesson-drills.js`, `/src/lesson-test.js`.
* **Phase 16 — Local-First SRS Engine**
  * Scope: Unified SM-2/FSRS vanilla JS spaced repetition scheduler covering Core Vocab, Combined Lesson Review, JLPT Vocab Decks, and Kanji.
  * Additive Files & State: `/src/srs-engine.js`, `/src/srs-ui.js`; `localStorage` key `jpclub_srs_queue`.
* **Phase 17 — Dedicated Kanji Curriculum & Writing Canvas**
  * Scope: 60 Radicals, 8 Basic Strokes + stroke-order rules, N5 Beginners (80), Mnemonic Track (512), N5–N1 Compounds (1,978+), and canvas stroke-order check built on KANJIDIC2 + KRADFILE + KanjiVG + original BN/EN mnemonics.
  * Additive Files & State: `/data/kanji/radicals-60.json`, `/data/kanji/strokes.json`, `/data/kanji/n5.json`–`n1.json`, `/src/kanji-trainer.js`; `localStorage` key `jpclub_kanji_progress`.
* **Phase 18 — Cross-Lesson & Inline Dictionary**
  * Scope: Double-click Japanese word lookup anywhere in lessons, radical search, and cross-lesson grammar & vocabulary browser using sharded JMdict + KRADFILE + original BN glosses.
  * Additive Files & State: `/data/dict/index-*.json`, `/src/dictionary.js`, `/src/inline-lookup.js`.
* **Phase 19 — N4 Core (Lessons 26–50), Graded Readers & Intermediate Bridge**
  * Scope: Remaining 25 elementary lessons (`minna-026.json`–`minna-050.json`), 50 original graded short readings, and 24 original intermediate bridge lessons.
  * Additive Files & State: `/data/minna-026.json`–`050.json`, `/data/readers/graded-50.json`, `/data/bridge/inter-001.json`–`024.json`.
* **Phase 20 — Adaptive Placement Test & JLPT Exam Simulator**
  * Scope: N5–N1 diagnostic (10 questions/level, 7/10 pass threshold) plus timed/untimed original JLPT-format mock tests with exact section-cutoff scoring.
  * Additive Files & State: `/data/exams/placement.json`, `/data/exams/n5-mock-*.json`, `/src/exam-engine.js`; `localStorage` key `jpclub_exam_results`.
* **Phase 21 — JLPT Skill-Track Engine (N5 -> N4 -> N3)**
  * Scope: Modular original JSON tracks split by skill (`vocab`, `grammar`, `reading`, `listening`, `daily-drill`) for N5, N4, and N3.
  * Additive Files & State: `/data/tracks/n5/`, `/data/tracks/n4/`, `/data/tracks/n3/`, `/src/track-runner.js`; `localStorage` key `jpclub_track_progress`.
* **Phase 22 — Shadowing, Role-Play & Specialized Speaking Lab**
  * Scope: Elementary & Intermediate–Advanced original shadowing dialogues, Business Japanese, and Specific Fields (SSW/TITP/IT/Healthcare) with Web Audio speed control and offline local `MediaRecorder` playback comparison.
  * Additive Files & State: `/data/shadowing/elem.json`, `/data/shadowing/inter.json`, `/data/shadowing/domains.json`, `/src/shadowing.js`.
* **Phase 23 — Advanced JLPT Skill Tracks (N2 & N1)**
  * Scope: Compound verbs, N2/N1 vocab decks (2,500 + 3,000), grammar references, academic/business reading strategies, listening tracks, and N2/N1 mock exam banks.
  * Additive Files & State: `/data/tracks/n2/`, `/data/tracks/n1/`, `/data/exams/n2-*.json`, `/data/exams/n1-*.json`.
* **Phase 24 — Offline Pack Manager & Deferred Tech Debt**
  * Scope: Downloadable per-level offline packs (N5–N1) via Service Worker Cache API plus clearing all deferred items (removing Tailwind CDN, self-hosting SIL OFL fonts, KanjiVG offline caching, PNG icons, full audio localization).
  * Additive Files & State: `/src/offline-packs.js`, compiled `/styles/app.css`, `/assets/fonts/`, updated `sw.js`.

---

### Execution Rhythm
1. **Engine First, Data in Batches:** Ship each phase engine with 1–2 verified sample JSON files, verify offline + bilingual + `cloud.js` sync, then batch-author remaining JSON files without modifying JS.
2. **Strict Schema Enforcement:** Every content type (`kana`, `lesson`, `kanji`, `track`, `exam`, `shadowing`) must include mandatory `ja`, `furigana`, `bn`, `en`, and `audio` fields.
3. **Scope Lock:** Execute one phase at a time; never preemptively build future phases.
