// bust 1798519670
/* Service worker v159
 *  - Never caches *.supabase.co (per-user JWTs).
 *  - Precaches the app shell (pages, css, js, offline page) so the site works
 *    offline from the very first visit, under any base path (e.g. /JP-Club/).
 *  - All precache URLs are RELATIVE: they resolve against sw.js, so the
 *    GitHub Pages subpath is handled automatically.
 *  - Tolerant per-URL precache (one 404 does not abort the install).
 *  - Navigation fallback: exact match -> ignore query -> directory root
 *    (index/home) -> offline.html.
 */
'use strict';

const VERSION    = 'v159';
const APP_CACHE  = `nihongo-${VERSION}-app`;
const DATA_CACHE = `nihongo-${VERSION}-data`;
const EXT_CACHE  = `nihongo-${VERSION}-ext`;

const PRECACHE = [
  // Pages
  './',
  'index.html',
  'home.html',
  'lesson.html',
  'lessons.html',
  'js/grammar-ref.js',
  'css/grammar-ref.css',
  'flashcards.html',
  'quiz.html',
  'kanji.html',
  'search.html',
  'progress.html',
  'placement.html',
  'mimikara.html',
  'auth.html',
  'auth-callback.html',
  'offline.html',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',

  // CSS
  'css/fonts.css',
  'css/tokens.css',
  'css/design-system.css',
  'css/shell.css',
  'css/a11y.css',
  'css/pwa.css',
  'css/cloud.css',
  'css/auth.css',
  'css/home.css',
  'css/lesson.css',
  'css/audio.css',
  'css/flashcards.css',
  'css/quiz.css',
  'css/kanji.css',
  'css/search.css',
  'css/progress.css',
  'css/placement.css',
  'css/phase13.css',
  'css/toasts.css',
  'css/streak-prompt.css',
  'css/perf.css',
  'css/ai-tutor.css',

  // JS
  'js/theme.js',
  'js/i18n.js',
  'js/shell.js',
  'js/home.js',
  'js/data-schemas.js',
  'js/data-loader.js',
  'js/audio-engine.js',
  'js/audio-ui.js',
  'js/srs.js',
  'js/flashcards.js',
  'js/quiz.js',
  'js/kanji.js',
  'js/search.js',
  'js/progress.js',
  'js/placement.js',
  'js/a11y.js',
  'js/a11y-hooks.js',
  'js/pwa.js',
  'js/supabase-config.js',
  'js/cloud.js',
  'js/auth-ui.js',
  'js/toasts.js',
  'js/streak-prompt.js',
  'js/tabs-memory.js',
  'js/cmd-palette.js',
  'js/microcopy.js',
  'js/ai-tutor/utils.js',
  'js/ai-tutor/api.js',
  'js/ai-tutor/voice.js',
  'js/ai-tutor/chat.js',
  'js/ai-tutor/storage.js',
  'js/ai-tutor/widget.js',
  'js/ai-tutor/init.js',

  // Data
  'data/lessons/index.json',
  // Track A-H & Content Guard
  'kanji-lab.html',
  'kana.html',
  'dictionary.html',
  'readers.html',
  'jlpt-exam.html',
  'shadowing.html',
  'offline-packs.html',
  'credits.html',
  'css/tokens-extra.css',
  'css/theme-v2.css',
  'css/typography-jp.css',
  'css/kanji-trainer.css',
  'css/reader-controls.css',
  'css/inline-lookup.css',
  'css/content-guard.css',
  'css/shadowing.css',
  'css/readers.css',
  'css/jlpt-exam.css',
  'css/offline-packs.css',
  'css/slimo.css',
  'js/kanji-trainer.js',
  'js/reader-controls.js',
  'js/inline-lookup.js',
  'js/content-guard.js',
  'js/audio-bus.js',
  'js/shadowing.js',
  'js/readers.js',
  'js/jlpt-exam.js',
  'js/dictionary.js',
  'js/dictionary-radicals.js',
  'css/dictionary-radicals.css',
  'js/kana.js',
  'js/offline-packs.js',
  'js/credits.js',
  'js/slimo.js',
  'data/shadowing/elem.json',
  'data/shadowing/inter.json',
  'data/shadowing/business.json',
  'data/shadowing/domains.json',
  // Added in v142 audit
  'grammar.html',
  'shinkanzen.html',
  'temabetsu.html',
  'tutor.html',
  'privacy.html',
  'terms.html',
  'css/tailwind.css',
  'css/ui-lang.css',
  'css/home-fix.css',
  'css/lessons.css',
  'css/kana.css',
  'css/dictionary.css',
  'css/credits.css',
  'css/progress-speaking.css',
  'css/tracks.css',
  'css/tutor.css',
  'css/tutor-page.css',
  'css/tutor-voice.css',
  'js/ui-lang.js',
  'js/lessons.js',
  'js/lesson-practice.js',
  'js/lesson-questions.js',
  'js/progress-speaking.js',
  'js/tracks.js',
  'js/tutor-page.js',
  'js/tutor-voice.js',
  'js/mimikara.js',
  'js/shinkanzen.js',
  'js/phrase-of-day.js',
  'js/home-hero.js',
  // Phase 1 VIP Monetization & Legal
  'upgrade.html',
  'admin.html',
  'refund-policy.html',
  'css/vip.css',
  'js/entitlements.js',
  // Phase 2 Wave 2A: Learning Parity
  'conjugation.html',
  'css/conjugation.css',
  'css/flashcards-hub.css',
  'css/lesson-13parts.css',
  'js/conjugation.js',
  'js/flashcards-hub.js',
  'js/lesson-13parts.js',
  'data/conjugation/core.json',
  // Phase 2 Wave 2B: AI & Reading Tools
  'translate.html',
  'css/translate.css',
  'js/translate.js',
  'my-reading.html',
  'css/my-reading.css',
  'js/my-reading.js',
  'css/ask-ai-sheet.css',
  'js/ask-ai-sheet.js',
  'css/kanji-lookup-tools.css',
  'js/kanji-lookup-tools.js',
  // Phase 3A: 100% Locale Dictionaries
  'content/i18n/en.json',
  'content/i18n/vi.json',
  'content/i18n/zh.json',
  'content/i18n/id.json',
  'content/i18n/ko.json',
  'content/i18n/fil.json',
  'content/i18n/ne.json',
  'content/i18n/hi.json',
  'content/i18n/ur.json',
  'js/upgrade.js',
  'js/admin.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    const results = await Promise.allSettled(
      PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })))
    );
    const failed = PRECACHE.filter((_, i) => results[i].status === 'rejected');
    if (failed.length) console.warn('[sw] precache skipped', failed);
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter(k => !String(k).startsWith('jpclub-pack-') && (k.indexOf(`nihongo-${VERSION}-`)) !== 0)
            .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function sameOrigin(url) { return new URL(url, self.location.origin).origin === self.location.origin; }
function isSupabase(url) { try { return new URL(url).hostname.endsWith('.supabase.co'); } catch (e) { return false; } }
function isDataJSON(url) {
  const u = new URL(url, self.location.origin);
  return sameOrigin(u.href) && /\/data\/.+\.json$/.test(u.pathname);
}
function isKanjiVG(url) {
  const u = new URL(url, self.location.origin);
  return u.hostname === 'cdn.jsdelivr.net' && u.pathname.indexOf('/kanjivg/') !== -1;
}
function isFont(url) {
  const u = new URL(url, self.location.origin);
  return u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
}
function isStaticAsset(url) {
  const u = new URL(url, self.location.origin);
  return sameOrigin(u.href) && /\.(css|js|svg|png|webp|woff2?|webmanifest)$/.test(u.pathname);
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) { return Response.error(); }
}

async function staleWhileRevalidate(request, cacheName) {
  const cached = await caches.match(request);
  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  }).catch(() => null);
  return cached || (await network) || Response.error();
}

async function navigationFallback(req) {
  // 1. exact match
  let hit = await caches.match(req);
  if (hit) return hit;
  // 2. same page, different query (lesson.html?lesson=minna-002 -> lesson.html)
  hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  // 3. directory root (e.g. /JP-Club/) -> index.html / home.html
  const url = new URL(req.url);
  if (url.pathname.endsWith('/')) {
    hit = (await caches.match('./')) ||
          (await caches.match('index.html')) ||
          (await caches.match('home.html'));
    if (hit) return hit;
  }
  // 4. offline page
  return (await caches.match('offline.html')) ||
    new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never cache Supabase traffic.
  if (isSupabase(req.url)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(req);
        // Only cache clean 200s. Redirected responses must not be reused
        // for navigations (browsers reject them).
        if (response.ok && !response.redirected) {
          const copy = response.clone();
          event.waitUntil(caches.open(APP_CACHE).then((c) => c.put(req, copy)));
        }
        return response;
      } catch (err) {
        return navigationFallback(req);
      }
    })());
    return;
  }

  if (isDataJSON(req.url)) { event.respondWith(staleWhileRevalidate(req, DATA_CACHE)); return; }
  if (isKanjiVG(req.url) || isFont(req.url)) { event.respondWith(cacheFirst(req, EXT_CACHE)); return; }
  if (isStaticAsset(req.url)) { event.respondWith(cacheFirst(req, APP_CACHE)); return; }

  event.respondWith((async () => {
    try {
      const response = await fetch(req);
      if (response.ok) {
        const cache = await caches.open(EXT_CACHE);
        cache.put(req, response.clone());
      }
      return response;
    } catch (err) { return (await caches.match(req)) || Response.error(); }
  })());
});
