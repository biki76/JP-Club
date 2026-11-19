# Slimo — engine, states, triggers

Floating mascot for Nihongo·Bengali, mounted once per page by `js/slimo.js`.
Styling from `css/slimo.css`. Nothing else is modified.

## Files
- `js/slimo.js` — SVG, spring engine, state machine, activity interceptor, public API.
- `css/slimo.css` — tokens, layout, bubble, menu, reduced-motion.
- `tools/patch-slimo.mjs` — idempotent injector for every `.html`.
- `nihongo_slimo_prefs` — **local-only** localStorage key (never cloud-synced).

## Prefs
`{ enabled, size, muted, lastSeenDay, recent[] }`

## States (`Slimo.setState(name)`)
`idle` `talk` `think` `curious` `joy` `sad` `sleep` `sleepy` `tired`
`wink` `surprised` `love` `proud` `celebrate` `wave` `cheer` `dance`
`jump` `doubleJump` `poke` `dragged`

Reduced motion: motion skipped; face + bubble still update.

## Activity triggers (Storage.setItem wrapper, chained after cloud.js)

| key | reaction |
|-----|----------|
| nihongo_progress completedLessons ↑ | celebrate + lesson name |
| nihongo_progress currentLessonProgress ↑ | joy |
| nihongo_srs_log again | sad |
| nihongo_srs_log hard | think |
| nihongo_srs_log good | joy (3× → wink, 5 → cheer) |
| nihongo_srs_log easy | jump |
| nihongo_srs_log today == newPerDay | dance |
| nihongo_srs_meta streakCurrent ↑ | jump (7/30/100 → celebrate) |
| nihongo_srs_meta streak broken | sad |
| nihongo_quiz_history new best | celebrate |
| nihongo_quiz_history score < 60% | sad |
| nihongo_quiz_history 100% | dance |
| nihongo_kanji_quiz_history new best | celebrate |
| nihongo_placement_result new | proud + recommended lesson |
| nihongo_bookmarks ↑ | wink |
| nihongo_bookmarks ↓ | curious |
| nihongo_lang change | wave |

MutationObserver on `[class]`: correct → joy, wrong → sad, fast (<1.6s) → jump.
Rate-limited 1/sec.

Page-aware: lesson.html (curious on mount, joy on audio play),
kanji.html (curious), search.html (think while typing, surprised on empty),
progress.html (proud if heatmap), placement.html (think), auth.html (wave).

Global: first visit of day → wave + greeting; return ≥3 days → welcome back;
prefers-color-scheme change → sleep/wave; idle 45s → tired, 2min → sleep,
any touch → surprised wake.

## Public API
`Slimo.react(event, payload)` — lessonComplete, correct, wrong, celebrate, dance, ...
`Slimo.setState(name)` · `Slimo.say({en, bn}, dur)`
`Slimo.mute()` / `Slimo.unmute()` · `Slimo.show()` / `Slimo.hide()`

## Adding a new state
1. Add `<g class="slimo-face slimo-face--<name>">` inside `.slimo-faces`.
2. Add `.slimo-button[data-face="<name>"] .slimo-face--<name> { display: inline; }`.
3. Add to `STATE_TO_FACE`.
4. Add to `PRIORITY`.
5. If motion needed, add to `MOTIONS`.
6. Add a 4-6 line pool in `LINES` and call `say(pickLine('<key>'))`.

## SW precache
Add to `sw.js` precache array: `./css/slimo.css` and `./js/slimo.js`.
Bump cache name to `nihongo-v13` if versioned.
