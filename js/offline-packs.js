/* Track H: Cache API Offline Pack Manager (localStorage metadata -> cloud.js) */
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
      title_en: 'Pre-N5 Kana & Kanji Lab',
      title_bn: 'প্রি-N5 কানা ও কাঞ্জি ল্যাব',
      desc_en: 'Hiragana, Katakana, survival phrases, 60 radicals, 80 N5 Kanji, and KanjiVG stroke SVGs.',
      desc_bn: 'হিরাগানা, কাতাকানা, দৈনন্দিন বাক্য, ৬০টি র‍্যাডিক্যাল, ৮০টি N5 কাঞ্জি ও স্ট্রোক SVG।',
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
      title_en: 'Speaking Lab & Studio Audio',
      title_bn: 'স্পিকিং ল্যাব ও স্টুডিও অডিও',
      desc_en: 'Elementary, Intermediate, Business, and SSW/IT/Care dialogues with all multi-speaker MP3s and textbook scenes.',
      desc_bn: 'প্রাথমিক, মধ্যম, বিজনেস ও SSW/IT/কেয়ার সংলাপ, সব স্টুডিও MP3 ও পাঠ্যবইয়ের চিত্র।',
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
      title_en: 'JLPT N5 Mock Exams & Audio',
      title_bn: 'JLPT N5 মক পরীক্ষা ও অডিও',
      desc_en: 'All 20 N5 mock sets, listening transcripts, studio MP3 tracks, and textbook illustrations.',
      desc_bn: '২০টি N5 মক সেট, শ্রবণ স্ক্রিপ্ট, স্টুডিও MP3 এবং পাঠ্যবইয়ের রেফারেন্স চিত্র।',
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
      title_en: 'JLPT N4 Mock Exams & Audio',
      title_bn: 'JLPT N4 মক পরীক্ষা ও অডিও',
      desc_en: 'All 15 N4 mock sets, listening transcripts, studio MP3 tracks, and textbook illustrations.',
      desc_bn: '১৫টি N4 মক সেট, শ্রবণ স্ক্রিপ্ট, স্টুডিও MP3 এবং পাঠ্যবইয়ের রেফারেন্স চিত্র।',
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
      title_en: 'Graded Readers & Dictionary',
      title_bn: 'গ্রেডেড রিডার্স ও অভিধান',
      desc_en: 'Offline dictionary shards, inline double-click lookup, and N5–N3 graded stories.',
      desc_bn: 'অফলাইন অভিধান শার্ড, ইনলাইন লুকআপ এবং N5–N3 গ্রেডেড গল্পসমূহ।',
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
    return (document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') || 'en').startsWith('bn');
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

  function formatMB(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function updateNetworkPill() {
    const pill = document.getElementById('op-net-pill');
    if (!pill) return;
    const online = navigator.onLine;
    const bn = isBn();
    pill.classList.toggle('is-offline', !online);
    pill.textContent = online ? (bn ? 'অনলাইন' : 'Online') : (bn ? 'অফলাইন' : 'Offline');
  }

  async function refreshStorageEstimate() {
    const metaEl = document.getElementById('op-storage-meta');
    const barEl = document.getElementById('op-storage-bar');
    const fillEl = document.getElementById('op-storage-fill');
    const bn = isBn();
    if (!navigator.storage || !navigator.storage.estimate) {
      if (metaEl) metaEl.textContent = bn ? 'স্টোরেজ তথ্য এই ব্রাউজারে উপলব্ধ নয়।' : 'Storage estimate unavailable in this browser.';
      return;
    }
    try {
      const est = await navigator.storage.estimate();
      const usage = est.usage || 0;
      const quota = est.quota || 1;
      const pct = Math.min(100, Math.round((usage / quota) * 100));
      if (metaEl) {
        metaEl.textContent = bn
          ? 'ব্যবহৃত: ' + formatMB(usage) + ' / ' + formatMB(quota) + ' (' + pct + '%)'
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
      const BATCH = 6;

      for (let i = 0; i < urls.length; i += BATCH) {
        const slice = urls.slice(i, i + BATCH);
        await Promise.all(slice.map(async function (url) {
          try {
            const res = await fetch(url, { cache: 'no-cache' });
            if (res && res.ok) {
              await cache.put(url, res.clone());
              cachedCount += 1;
            }
          } catch (_) {}
        }));
        state.busy[pack.id].done = Math.min(urls.length, i + BATCH);
        updatePackProgressUI(pack.id);
      }

      state.meta[pack.id] = {
        files: cachedCount,
        total: urls.length,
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
    if (!('caches' in window)) return;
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
    if (status) status.textContent = (isBn() ? 'ক্যাশ হচ্ছে: ' : 'Caching: ') + b.done + ' / ' + b.total;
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
        ? SVG.check + '<span>' + (bn ? 'অফলাইনে প্রস্তুত' : 'Saved Offline') + '</span>'
        : '<span>' + (bn ? 'ডাউনলোড হয়নি' : 'Not Saved') + '</span>';

      top.appendChild(h3);
      top.appendChild(badge);

      const desc = document.createElement('p');
      desc.className = 'op-note';
      desc.textContent = bn ? pack.desc_bn : pack.desc_en;

      const status = document.createElement('p');
      status.id = 'op-status-' + pack.id;
      status.className = 'op-muted';
      if (busy) {
        status.textContent = (bn ? 'ক্যাশ হচ্ছে: ' : 'Caching: ') + busy.done + ' / ' + busy.total;
      } else if (ready) {
        status.textContent = bn
          ? info.files + 'টি ফাইল অফলাইনে সংরক্ষিত'
          : info.files + ' files cached offline';
      } else {
        status.textContent = bn ? 'ইন্টারনেট ছাড়া পড়ার জন্য ডাউনলোড করুন' : 'Download for full offline study';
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
        ? SVG.refresh + '<span>' + (bn ? 'আপডেট করুন' : 'Update Pack') + '</span>'
        : SVG.download + '<span>' + (bn ? 'ডাউনলোড করুন' : 'Download Pack') + '</span>';
      dlBtn.addEventListener('click', function () { downloadPack(pack); });
      actions.appendChild(dlBtn);

      if (ready) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'op-btn op-btn-danger';
        rmBtn.disabled = Boolean(busy);
        rmBtn.innerHTML = SVG.trash + '<span>' + (bn ? 'মুছুন' : 'Remove') + '</span>';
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
    window.addEventListener('languageChanged', function () {
      updateNetworkPill();
      renderPacks();
      refreshStorageEstimate();
    });
    window.addEventListener('storage:updated', function () {
      state.meta = loadMeta();
      renderPacks();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
