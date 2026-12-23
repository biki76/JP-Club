/* Phase 3C: Cache API Offline Pack Manager (pre-download sizes, disabled Clear All at 0, localStorage -> cloud.js) */
(function () {
  'use strict';

  const META_KEY = 'jpclub_offline_packs';
  const CACHE_PREFIX = 'jpclub-pack-';

  const SVG = {
    download: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'
  };

  const SCENE_IMGS = [
    'assets/img/scenes/stationery.jpg',
    'assets/img/scenes/grocery.jpg',
    'assets/img/scenes/restaurant.jpg',
    'assets/img/scenes/umbrella.jpg',
    'assets/img/scenes/schedule.jpg',
    'assets/img/scenes/dialogue.jpg',
    'assets/img/scenes/store.jpg',
    'assets/img/scenes/clinic.jpg',
    'assets/img/scenes/office.jpg',
    'assets/img/scenes/factory.jpg'
  ];

  async function fetchJsonSafe(url) {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  function toKanjiVGHex(ch) {
    return ch.codePointAt(0).toString(16).padStart(5, '0');
  }

  const PACKS = [
    {
      id: 'core-kana-kanji',
      estBytes: 1800000,
      title_en: 'Pre-N5 Kana & Kanji Lab',
      title_bn: '\u09AA\u09CD\u09B0\u09BF-N5 \u0995\u09BE\u09A8\u09BE \u0993 \u0995\u09BE\u099E\u09CD\u099C\u09BF \u09B2\u09CD\u09AF\u09BE\u09AC',
      desc_en: 'Hiragana, Katakana, survival phrases, 60 radicals, 80 N5 Kanji, and KanjiVG stroke SVGs.',
      desc_bn: '\u09B9\u09BF\u09B0\u09BE\u0997\u09BE\u09A8\u09BE, \u0995\u09BE\u09A4\u09BE\u0995\u09BE\u09A8\u09BE, \u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u09AC\u09BE\u0995\u09CD\u09AF, \u09EC\u09E6\u099F\u09BF \u09B0\u200D\u09CD\u09AF\u09BE\u09A1\u09BF\u0995\u09CD\u09AF\u09BE\u09B2, \u09EE\u09E6\u099F\u09BF N5 \u0995\u09BE\u099E\u09CD\u099C\u09BF \u0993 \u09B8\u09CD\u099F\u09CD\u09B0\u09CB\u0995 SVG\u0964',
      resolveUrls: async function () {
        const urls = new Set([
          'kana.html', 'css/kana.css', 'js/kana.js',
          'kanji-lab.html', 'css/kanji-trainer.css', 'js/kanji-trainer.js',
          'credits.html', 'css/credits.css', 'js/credits.js',
          'js/audio-bus.js', 'js/reader-controls.js', 'css/reader-controls.css',
          'data/kana.json', 'data/basics.json',
          'data/kanji/strokes.json', 'data/kanji/radicals-60.json', 'data/kanji/beginners-n5.json'
        ]);
        const n5k = await fetchJsonSafe('data/kanji/beginners-n5.json');
        if (n5k && Array.isArray(n5k.kanji)) {
          n5k.kanji.forEach(function (k) {
            if (k.char) urls.add('assets/kanji/' + toKanjiVGHex(k.char) + '.svg');
          });
        }
        return Array.from(urls);
      }
    },
    {
      id: 'speaking-lab',
      estBytes: 8500000,
      title_en: 'Speaking Lab & Studio Audio',
      title_bn: '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u09B2\u09CD\u09AF\u09BE\u09AC \u0993 \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993 \u0985\u09A1\u09BF\u0993',
      desc_en: 'Elementary, Intermediate, Business, and SSW/IT/Care dialogues with all multi-speaker MP3s and textbook scenes.',
      desc_bn: '\u09AA\u09CD\u09B0\u09BE\u09A5\u09AE\u09BF\u0995, \u09AE\u09A7\u09CD\u09AF\u09AE, \u09AC\u09BF\u099C\u09A8\u09C7\u09B8 \u0993 SSW/IT/\u0995\u09C7\u09AF\u09BC\u09BE\u09B0 \u09B8\u0982\u09B2\u09BE\u09AA, \u09B8\u09AC \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993 MP3 \u0993 \u09AA\u09BE\u09A0\u09CD\u09AF\u09AC\u0987\u09AF\u09BC\u09C7\u09B0 \u099A\u09BF\u09A4\u09CD\u09B0\u0964',
      resolveUrls: async function () {
        const tracks = ['elem', 'inter', 'business', 'domains'];
        const urls = new Set([
          'shadowing.html', 'css/shadowing.css', 'js/shadowing.js', 'js/audio-bus.js'
        ].concat(SCENE_IMGS));
        for (const t of tracks) {
          const p = 'data/shadowing/' + t + '.json';
          urls.add(p);
          const doc = await fetchJsonSafe(p);
          if (doc && Array.isArray(doc.dialogues)) {
            doc.dialogues.forEach(function (dlg) {
              (dlg.lines || []).forEach(function (ln) {
                if (ln.audio) urls.add(ln.audio);
              });
            });
          }
        }
        return Array.from(urls);
      }
    },
    {
      id: 'jlpt-n5-mocks',
      estBytes: 6200000,
      title_en: 'JLPT N5 Mock Exams & Audio',
      title_bn: 'JLPT N5 \u09AE\u0995 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE \u0993 \u0985\u09A1\u09BF\u0993',
      desc_en: 'All 20 N5 mock sets, listening transcripts, studio MP3 tracks, and textbook illustrations.',
      desc_bn: '\u09E8\u09E6\u099F\u09BF N5 \u09AE\u0995 \u09B8\u09C7\u099F, \u09B6\u09CD\u09B0\u09AC\u09A3 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09AA\u09CD\u099F, \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993 MP3 \u098F\u09AC\u0982 \u09AA\u09BE\u09A0\u09CD\u09AF\u09AC\u0987\u09AF\u09BC\u09C7\u09B0 \u09B0\u09C7\u09AB\u09BE\u09B0\u09C7\u09A8\u09CD\u09B8 \u099A\u09BF\u09A4\u09CD\u09B0\u0964',
      resolveUrls: async function () {
        const urls = new Set([
          'jlpt-exam.html', 'css/jlpt-exam.css', 'js/jlpt-exam.js', 'js/audio-bus.js',
          'data/exams/manifest.json', 'data/exams/n5-index.json',
          'data/tracks/index.json', 'data/tracks/modules/n5-mock.json'
        ].concat(SCENE_IMGS));
        const idx = await fetchJsonSafe('data/exams/n5-index.json');
        if (idx && Array.isArray(idx.sets)) {
          for (const s of idx.sets) {
            const fp = 'data/exams/' + s.file;
            urls.add(fp);
            const doc = await fetchJsonSafe(fp);
            if (doc && Array.isArray(doc.questions)) {
              doc.questions.forEach(function (q) {
                (q.lines || []).forEach(function (ln) {
                  if (ln.audio) urls.add(ln.audio);
                });
              });
            }
          }
        }
        return Array.from(urls);
      }
    },
    {
      id: 'jlpt-n4-mocks',
      estBytes: 4800000,
      title_en: 'JLPT N4 Mock Exams & Audio',
      title_bn: 'JLPT N4 \u09AE\u0995 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE \u0993 \u0985\u09A1\u09BF\u0993',
      desc_en: 'All 15 N4 mock sets, listening transcripts, studio MP3 tracks, and textbook illustrations.',
      desc_bn: '\u09E7\u09EB\u099F\u09BF N4 \u09AE\u0995 \u09B8\u09C7\u099F, \u09B6\u09CD\u09B0\u09AC\u09A3 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09AA\u09CD\u099F, \u09B8\u09CD\u099F\u09C1\u09A1\u09BF\u0993 MP3 \u098F\u09AC\u0982 \u09AA\u09BE\u09A0\u09CD\u09AF\u09AC\u0987\u09AF\u09BC\u09C7\u09B0 \u09B0\u09C7\u09AB\u09BE\u09B0\u09C7\u09A8\u09CD\u09B8 \u099A\u09BF\u09A4\u09CD\u09B0\u0964',
      resolveUrls: async function () {
        const urls = new Set([
          'jlpt-exam.html', 'css/jlpt-exam.css', 'js/jlpt-exam.js', 'js/audio-bus.js',
          'data/exams/manifest.json', 'data/exams/n4-index.json',
          'data/tracks/index.json', 'data/tracks/modules/n4-mock.json'
        ].concat(SCENE_IMGS));
        const idx = await fetchJsonSafe('data/exams/n4-index.json');
        if (idx && Array.isArray(idx.sets)) {
          for (const s of idx.sets) {
            const fp = 'data/exams/' + s.file;
            urls.add(fp);
            const doc = await fetchJsonSafe(fp);
            if (doc && Array.isArray(doc.questions)) {
              doc.questions.forEach(function (q) {
                (q.lines || []).forEach(function (ln) {
                  if (ln.audio) urls.add(ln.audio);
                });
              });
            }
          }
        }
        return Array.from(urls);
      }
    },
    {
      id: 'readers-dict',
      estBytes: 2400000,
      title_en: 'Graded Readers & Dictionary',
      title_bn: '\u0997\u09CD\u09B0\u09C7\u09A1\u09C7\u09A1 \u09B0\u09BF\u09A1\u09BE\u09B0\u09CD\u09B8 \u0993 \u0985\u09AD\u09BF\u09A7\u09BE\u09A8',
      desc_en: 'Offline dictionary shards, inline tap lookup, and N5–N3 graded stories.',
      desc_bn: '\u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u0985\u09AD\u09BF\u09A7\u09BE\u09A8 \u09B6\u09BE\u09B0\u09CD\u09A1, \u0987\u09A8\u09B2\u09BE\u0987\u09A8 \u09B2\u09C1\u0995\u0986\u09AA \u098F\u09AC\u0982 N5\u2013N3 \u0997\u09CD\u09B0\u09C7\u09A1\u09C7\u09A1 \u0997\u09B2\u09CD\u09AA\u09B8\u09AE\u09C2\u09B9\u0964',
      resolveUrls: async function () {
        const urls = new Set([
          'dictionary.html', 'css/dictionary.css', 'js/dictionary.js',
          'css/inline-lookup.css', 'js/inline-lookup.js',
          'readers.html', 'css/readers.css', 'js/readers.js',
          'data/readers/index.json', 'data/dict/manifest.json'
        ]);
        const rIdx = await fetchJsonSafe('data/readers/index.json');
        if (rIdx && Array.isArray(rIdx.stories)) {
          rIdx.stories.forEach(function (st) {
            if (st.file) urls.add('data/readers/' + st.file);
          });
        }
        const dMan = await fetchJsonSafe('data/dict/manifest.json');
        if (dMan && Array.isArray(dMan.shards)) {
          dMan.shards.forEach(function (sh) {
            const fn = typeof sh === 'string' ? sh : sh.file;
            if (fn) urls.add(fn.startsWith('data/') ? fn : 'data/dict/' + fn);
          });
        }
        return Array.from(urls);
      }
    }
  ];

  const state = {
    meta: loadMeta(),
    busy: {}
  };

  function isBn() {
    let ui = '';
    try {
      ui = localStorage.getItem('nihongo_ui_lang') ||
        localStorage.getItem('nihongo_lang') ||
        localStorage.getItem('jpclub_lang') ||
        localStorage.getItem('ui_lang') || '';
    } catch (_) {}
    const raw = (ui || document.documentElement.lang || 'en').toLowerCase();
    return raw.indexOf('bn') === 0;
  }

  function loadMeta() {
    try {
      const raw = JSON.parse(localStorage.getItem(META_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveMeta() {
    localStorage.setItem(META_KEY, JSON.stringify(state.meta));
  }

  function formatSize(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function formatMB(bytes) {
    return ((Number(bytes) || 0) / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function cachedPackCount() {
    return Object.keys(state.meta).filter(function (id) {
      return state.meta[id] && state.meta[id].files > 0;
    }).length;
  }

  function syncClearAllButton() {
    const btn = document.getElementById('op-clear-all');
    if (!btn) return;
    const anyBusy = Object.keys(state.busy).length > 0;
    const count = cachedPackCount();
    btn.disabled = anyBusy || count === 0;
    btn.setAttribute('aria-disabled', String(btn.disabled));
  }

  function updateNetworkPill() {
    const pill = document.getElementById('op-net-pill');
    if (!pill) return;
    const online = navigator.onLine;
    const bn = isBn();
    pill.classList.toggle('is-offline', !online);
    pill.textContent = online
      ? (bn ? '\u0985\u09A8\u09B2\u09BE\u0987\u09A8' : 'Online')
      : (bn ? '\u0985\u09AB\u09B2\u09BE\u0987\u09A8' : 'Offline');
  }

  async function refreshStorageEstimate() {
    const metaEl = document.getElementById('op-storage-meta');
    const barEl = document.getElementById('op-storage-bar');
    const fillEl = document.getElementById('op-storage-fill');
    const bn = isBn();
    if (!navigator.storage || !navigator.storage.estimate) {
      if (metaEl) metaEl.textContent = bn ? '\u09B8\u09CD\u099F\u09CB\u09B0\u09C7\u099C \u09A4\u09A5\u09CD\u09AF \u098F\u0987 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7 \u0989\u09AA\u09B2\u09AC\u09CD\u09A7 \u09A8\u09AF\u09BC\u0964' : 'Storage estimate unavailable in this browser.';
      return;
    }
    try {
      const est = await navigator.storage.estimate();
      const usage = est.usage || 0;
      const quota = est.quota || 1;
      const pct = Math.min(100, Math.round((usage / quota) * 100));
      if (metaEl) {
        metaEl.textContent = bn
          ? '\u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4: ' + formatMB(usage) + ' / ' + formatMB(quota) + ' (' + pct + '%)'
          : 'Used: ' + formatMB(usage) + ' of ' + formatMB(quota) + ' (' + pct + '%)';
      }
      if (barEl) barEl.setAttribute('aria-valuenow', String(pct));
      if (fillEl) fillEl.style.width = Math.max(pct, usage > 0 ? 2 : 0) + '%';
    } catch (_) {}
  }

  async function syncCachePresence() {
    if (!('caches' in window)) return;
    const names = await caches.keys();
    let changed = false;
    for (const pack of PACKS) {
      const cname = CACHE_PREFIX + pack.id;
      if (names.indexOf(cname) === -1 && state.meta[pack.id]) {
        delete state.meta[pack.id];
        changed = true;
      }
    }
    if (changed) saveMeta();
  }

  async function downloadPack(pack) {
    if (!('caches' in window) || state.busy[pack.id]) return;
    state.busy[pack.id] = { done: 0, total: 1 };
    renderPacks();

    try {
      const urls = await pack.resolveUrls();
      state.busy[pack.id] = { done: 0, total: Math.max(1, urls.length) };
      renderPacks();

      const cache = await caches.open(CACHE_PREFIX + pack.id);
      let cachedCount = 0;
      let cachedBytes = 0;
      const BATCH = 6;

      for (let i = 0; i < urls.length; i += BATCH) {
        const slice = urls.slice(i, i + BATCH);
        await Promise.all(slice.map(async function (url) {
          try {
            const res = await fetch(url, { cache: 'no-cache' });
            if (res && res.ok) {
              const cl = Number(res.headers.get('content-length')) || 0;
              await cache.put(url, res.clone());
              cachedCount += 1;
              if (cl > 0) {
                cachedBytes += cl;
              } else {
                try {
                  const blob = await res.blob();
                  cachedBytes += blob.size || 0;
                } catch (_) {}
              }
            }
          } catch (_) {}
        }));
        state.busy[pack.id].done = Math.min(urls.length, i + BATCH);
        updatePackProgressUI(pack.id);
      }

      state.meta[pack.id] = {
        files: cachedCount,
        total: urls.length,
        bytes: cachedBytes || pack.estBytes,
        updatedAt: Date.now()
      };
      saveMeta();
    } finally {
      delete state.busy[pack.id];
      renderPacks();
      refreshStorageEstimate();
    }
  }

  async function removePack(packId) {
    if (!('caches' in window) || state.busy[packId]) return;
    await caches.delete(CACHE_PREFIX + packId);
    delete state.meta[packId];
    saveMeta();
    renderPacks();
    refreshStorageEstimate();
  }

  async function clearAllPacks() {
    if (!('caches' in window) || cachedPackCount() === 0) return;
    const bn = isBn();
    const ok = window.confirm(
      bn
        ? '\u09B8\u09AC \u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u09AA\u09CD\u09AF\u09BE\u0995 \u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09AC\u09C7\u09A8? \u0986\u09AA\u09A8\u09BE\u09B0 \u09B6\u09C7\u0996\u09BE\u09B0 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u09A5\u09BE\u0995\u09AC\u09C7\u0964'
        : 'Remove all downloaded offline packs? Your study progress stays safe.'
    );
    if (!ok) return;

    const names = await caches.keys();
    await Promise.all(
      names.filter(function (n) { return n.startsWith(CACHE_PREFIX); })
           .map(function (n) { return caches.delete(n); })
    );
    state.meta = {};
    saveMeta();
    renderPacks();
    refreshStorageEstimate();
  }

  function updatePackProgressUI(packId) {
    const b = state.busy[packId];
    if (!b) return;
    const pct = Math.round((b.done / b.total) * 100);
    const fill = document.getElementById('op-fill-' + packId);
    const status = document.getElementById('op-status-' + packId);
    if (fill) fill.style.width = pct + '%';
    if (status) status.textContent = (isBn() ? '\u0995\u09CD\u09AF\u09BE\u09B6 \u09B9\u099A\u09CD\u099B\u09C7: ' : 'Caching: ') + b.done + ' / ' + b.total;
  }

  function renderPacks() {
    const root = document.getElementById('op-list');
    if (!root) return;
    const bn = isBn();
    root.innerHTML = '';

    PACKS.forEach(function (pack) {
      const info = state.meta[pack.id];
      const busy = state.busy[pack.id];
      const ready = Boolean(info && info.files > 0);

      const card = document.createElement('article');
      card.className = 'op-card' + (ready ? ' is-ready' : '');

      const top = document.createElement('div');
      top.className = 'op-card-top';

      const h3 = document.createElement('h3');
      h3.textContent = bn ? pack.title_bn : pack.title_en;

      const badge = document.createElement('span');
      badge.className = 'op-badge' + (ready ? ' is-ready' : '');
      badge.innerHTML = ready
        ? SVG.check + '<span>' + (bn ? '\u0985\u09AB\u09B2\u09BE\u0987\u09A8\u09C7 \u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4' : 'Saved Offline') + '</span>'
        : '<span>' + (bn ? '\u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u09B9\u09AF\u09BC\u09A8\u09BF' : 'Not Saved') + '</span>';

      top.appendChild(h3);
      top.appendChild(badge);

      const desc = document.createElement('p');
      desc.className = 'op-note';
      desc.textContent = bn ? pack.desc_bn : pack.desc_en;

      const status = document.createElement('p');
      status.id = 'op-status-' + pack.id;
      status.className = 'op-muted';
      if (busy) {
        status.textContent = (bn ? '\u0995\u09CD\u09AF\u09BE\u09B6 \u09B9\u099A\u09CD\u099B\u09C7: ' : 'Caching: ') + busy.done + ' / ' + busy.total;
      } else if (ready) {
        const sizeTxt = formatSize(info.bytes || pack.estBytes);
        status.textContent = bn
          ? info.files + '\u099F\u09BF \u09AB\u09BE\u0987\u09B2 \u00B7 ' + sizeTxt
          : info.files + ' files cached \u00B7 ' + sizeTxt;
      } else {
        const estTxt = '~' + formatSize(pack.estBytes);
        status.textContent = bn
          ? '\u0986\u09A8\u09C1\u09AE\u09BE\u09A8\u09BF\u0995 ' + estTxt + ' \u00B7 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09A8\u09C7\u099F \u099B\u09BE\u09A1\u09BC\u09BE \u09AA\u09A1\u09BC\u09BE\u09B0 \u099C\u09A8\u09CD\u09AF \u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8'
          : 'Est. ' + estTxt + ' \u00B7 Download for full offline study';
      }

      const track = document.createElement('div');
      track.className = 'op-bar-track';
      const fill = document.createElement('div');
      fill.id = 'op-fill-' + pack.id;
      fill.className = 'op-bar-fill';
      fill.style.width = busy ? Math.round((busy.done / busy.total) * 100) + '%' : (ready ? '100%' : '0%');
      track.appendChild(fill);

      const actions = document.createElement('div');
      actions.className = 'op-actions';

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'op-btn op-btn-primary';
      dlBtn.disabled = Boolean(busy) || !('caches' in window);
      dlBtn.innerHTML = ready
        ? SVG.refresh + '<span>' + (bn ? '\u0986\u09AA\u09A1\u09C7\u099F \u0995\u09B0\u09C1\u09A8' : 'Update Pack') + '</span>'
        : SVG.download + '<span>' + (bn ? '\u09A1\u09BE\u0989\u09A8\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8' : 'Download Pack') + '</span>';
      dlBtn.addEventListener('click', function () { downloadPack(pack); });
      actions.appendChild(dlBtn);

      if (ready) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'op-btn op-btn-danger';
        rmBtn.disabled = Boolean(busy);
        rmBtn.innerHTML = SVG.trash + '<span>' + (bn ? '\u09AE\u09C1\u099B\u09C1\u09A8' : 'Remove') + '</span>';
        rmBtn.addEventListener('click', function () { removePack(pack.id); });
        actions.appendChild(rmBtn);
      }

      card.appendChild(top);
      card.appendChild(desc);
      card.appendChild(status);
      card.appendChild(track);
      card.appendChild(actions);
      root.appendChild(card);
    });

    syncClearAllButton();
  }

  async function init() {
    updateNetworkPill();
    await syncCachePresence();
    renderPacks();
    refreshStorageEstimate();

    const clearAllBtn = document.getElementById('op-clear-all');
    if (clearAllBtn) clearAllBtn.addEventListener('click', clearAllPacks);

    window.addEventListener('online', updateNetworkPill);
    window.addEventListener('offline', updateNetworkPill);

    function onLangChange() {
      updateNetworkPill();
      renderPacks();
      refreshStorageEstimate();
    }
    window.addEventListener('languageChanged', onLangChange);
    document.addEventListener('ui:langchange', onLangChange);
    window.addEventListener('storage:updated', function () {
      state.meta = loadMeta();
      renderPacks();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
