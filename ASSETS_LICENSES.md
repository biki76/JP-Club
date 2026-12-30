# JP-Club — Assets & Open-Data License Log (`ASSETS_LICENSES.md`)

**Last Updated:** 2026-12-29  
Every external dataset, font, stroke-order diagram, and audio generator used in JP-Club is recorded below and attributed live on `credits.html` (`js/credits.js`).

| Asset / Dataset | Local Path / Usage | Source & Copyright | License | Commercial Use Allowed? | Attribution Required |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **KanjiVG Stroke-Order SVGs** | `assets/kanji/` (2,137 SVGs), `kana.html`, `kanji-lab.html` | Ulrich Apel ([kanjivg.tagaini.net](https://kanjivg.tagaini.net/)) | **CC BY-SA 3.0** | Yes (Share-Alike) | Yes — shown in `credits.html` & `js/credits.js` |
| **JMdict** | `data/dict/shard-*.json` (sharded dictionary) | Electronic Dictionary Research and Development Group (EDRDG) | **CC BY-SA 4.0** | Yes (Share-Alike) | Yes — shown in `credits.html` & `js/credits.js` |
| **KANJIDIC2** | `data/kanji/*.json`, `data/kanji-look/kanji-n5.json` | Electronic Dictionary Research and Development Group (EDRDG) | **CC BY-SA 4.0** | Yes (Share-Alike) | Yes — shown in `credits.html` & `js/credits.js` |
| **KRADFILE / RADKFILE** | `data/kanji/radicals-60.json`, radical decomposition index | Electronic Dictionary Research and Development Group (EDRDG) | **CC BY-SA 4.0** | Yes (Share-Alike) | Yes — shown in `credits.html` & `js/credits.js` |
| **Tatoeba Example Sentences** | Planned supplementary examples (Phase 4) | Tatoeba Project ([tatoeba.org](https://tatoeba.org/)) | **CC BY 2.0 FR** | Yes | Yes — credit per sentence/contributor |
| **Self-Hosted Fonts** | `fonts/` (`Inter`, `Hind Siliguri`, `Noto Sans JP`) | Google Fonts / SIL Open Font License | **SIL OFL 1.1** | Yes | Preserve OFL copyright notices |
| **Studio TTS Audio** | `assets/audio/shadowing/` (56 MP3s), `assets/audio/exams/` (223 MP3s) | Generated via `tools/generate_studio_audio.py` (Qwen3-TTS / Apache-2.0 open weights) + W3C Web Speech API fallback | **Apache 2.0 / Web Standard** | Yes (verify model license per checkpoint before batch renders) | Retain model notice in repo |
| **Original JP-Club Curriculum & Mocks** | `data/lessons/`, `data/readers/`, `data/bridge/`, `data/shadowing/`, `data/exams/`, `data/tracks/` | Authored originally for JP-Club (Bengali/English) | **All Rights Reserved (JP-Club)** | Yes | Label mock exams `"Original Practice Mock"` |
| **Scene Line-Art Illustrations** | `assets/img/scenes/` (10 JPGs) | Original JP-Club assets | **All Rights Reserved (JP-Club)** | Yes | — |

## IP Compliance Rules
1. Never copy text, dialogues, audio, images, code, or artwork from `vnjpclub.com` or commercial textbooks (*Minna no Nihongo*, *Shin Kanzen Master*, *Somatome*, *Mimikara Oboeru*, etc.) or official JEES JLPT past papers.
2. Any modified CC BY-SA 3.0 / 4.0 derivative dataset must preserve Share-Alike notices in `credits.html`.

- **Phase 4 Gold-Standard Samples (`data/gold-samples/`)**: 100% original JP-Club content (`kanji-n4-sample.json` uses EDRDG KANJIDIC2 CC BY-SA 4.0 readings/strokes + original BN/EN mnemonics; `shadowing-ssw-sample.json` and `jlpt-n3-mock-sample.json` are original practice content tagged `needs human review`).
