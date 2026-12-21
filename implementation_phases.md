# JP-Club Implementation Phases (Synced to Live `main`)

## Completed Baseline (Phases 0–12 + Live Inventory)
- Multi-page zero-build Vanilla JS PWA with local `css/tailwind.css` (0 CDN hits), self-hosted `fonts/`, `css/tokens.css`, `js/cloud.js` (`Storage.prototype.setItem` Supabase interceptor), `js/i18n.js` (`data-en`/`data-bn`), `js/srs.js`, `js/audio-engine.js`, `js/audio-bus.js`, `js/shell.js`, and `js/slimo.js`.
- Verified clean on `main`: **0** Tailwind CDN links, **0** leftover `.bak` files, **0** emoji UI icons (uniform monochrome `currentColor` SVGs across drawer & audio controls).
- Bundled offline assets: **2,137** KanjiVG stroke-order SVGs (`assets/kanji/`), **10** textbook line-art scene illustrations (`assets/img/scenes/`), **56** Speaking Lab studio MP3s (`assets/audio/shadowing/`), and **223** JLPT Exam studio MP3s (`assets/audio/exams/`).

---

## Guardrails (IP Hygiene & Storage)
- **Original Content:** Never copy verbatim commercial textbook text, audio, or official JEES past papers. All JP-Club tracks, mocks, and Bengali SOV explanations are 100% original.
- **Open Licenses:** EDRDG (`KANJIDIC2`, `KRADFILE/RADKFILE`, `JMdict` — CC BY-SA 4.0) and `KanjiVG` (CC BY-SA 3.0) are attributed live in `credits.html` + `js/credits.js`.
- **Storage Split:** `localStorage` (auto-synced via `js/cloud.js`) holds compact user state only; static JSON, SVGs, images, and MP3s live in `data/` & `assets/` and are cached via `sw.js` Cache API (`jpclub-pack-*`).

---

## Expansion Roadmap (Tracks A–H — All Complete)

- [x] **Track A — Credits + Pre-N5 Kana & Basics**
  - `credits.html`, `kana.html`, `data/kana.json`, `data/basics.json`, `jpclub_kana_progress`.
- [x] **Track B — Global Reader Controls & Lesson Depth Audit**
  - `css/reader-controls.css`, `js/reader-controls.js` (Furigana toggle, `0.85×`/`1.0×` speed, `Alt+F`/`Alt+S`), `jpclub_prefs`; 50/50 `data/lessons/` audited.
- [x] **Track C — Dedicated Kanji Curriculum & Stroke-Order Canvas**
  - `kanji-lab.html`, `css/kanji-trainer.css`, `js/kanji-trainer.js`, `data/kanji/` (8 strokes, 7 rules, 60 radicals, 80 N5 kanji), `tools/fetch_kanjivg.py` (**285** CC BY-SA 3.0 SVGs in `assets/kanji/`), `jpclub_kanji_progress`.
- [x] **Track D — Offline Sharded Dictionary & Inline Lookup**
  - `dictionary.html`, `js/dictionary.js`, `js/inline-lookup.js`, `css/inline-lookup.css`, `tools/build_dict_shards.py`, `data/dict/`.
- [x] **Track E — Original Graded Readers & Intermediate Bridge**
  - `readers.html`, `css/readers.css`, `js/readers.js`, `data/readers/graded-50.json` (50 stories), `data/bridge/` (24 N4→N3 bridge lessons), `jpclub_readers_progress`.
- [x] **Track F — JLPT Exam Simulator & Modular Skill Tracks (N5–N1)**
  - `jlpt-exam.html`, `css/jlpt-exam.css`, `js/jlpt-exam.js`, `tools/build_jlpt_exams.py`, `tools/ingest_zip_mocks.py`, `tools/build_skill_tracks.py`, `data/exams/`, `data/tracks/`, `jpclub_exam_results`, `jpclub_track_progress`.
- [x] **Track G — Shadowing, Role-Play & Specialized Speaking Lab**
  - `shadowing.html`, `css/shadowing.css`, `js/shadowing.js`, `data/shadowing/` (Elementary, Intermediate, Business Keigo, SSW/IT/Healthcare), `js/audio-bus.js` (strict single-audio playback), `tools/generate_studio_audio.py` (Qwen3-TTS + Whisper QA), `jpclub_shadowing_progress`.
- [x] **Track H — Offline Pack Manager & Final Optimization**
  - `offline-packs.html`, `css/offline-packs.css`, `js/offline-packs.js`, protected `jpclub-pack-*` Cache API buckets in `sw.js`, `jpclub_offline_packs`, Zero-Emoji monochrome SVG sweep.

---

## Post-H Backlog (Next Milestones)
- [x] **Legacy IP-Hygiene Rebrand:** Rebrand visible commercial titles/metadata in `mimikara.html`, `shinkanzen.html`, `temabetsu.html`, and `data/*/manifest.json` (including `data/kanji-look/manifest.json`) to original JP-Club track names.
- [ ] **Remaining Studio Exam Audio:** Batch-render N5 Sets 15–20 and N4 Sets 3–15 in Colab via `tools/generate_studio_audio.py`.
- [x] **Lesson & Dataset Depth:** Expand Minna N4 audio (`honsatsu-audio.json` 25/50), Intermediate/Advanced Kanji (512 / 1,978+), full JMdict shards, and optional per-lesson `culture.json` / `roleplay.json` / `test.json`.
