(function () {
  'use strict';

  const SAVED_KEY = 'jpclub_dict_saved';
  const PREFS_KEY = 'jpclub_prefs';
  const DICT_BASE = 'data/dict/';
  const JP_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbfー]+/;
  const TRAILING_STRIP = /[。、！？「」『』（）()\sはがをにでともへやのねよ]+$/g;
  const LEADING_STRIP = /^[。、！？「」『』（）()\s]+/g;

  const KANA_ROWS = [
    ['a', 'あいうえおぁぃぅぇぉアイウエオァィゥェォ'],
    ['ka', 'かきくけこがぎぐげごカキクケコガギグゲゴ'],
    ['sa', 'さしすせそざじずぜぞサシスセソザジズゼゾ'],
    ['ta', 'たちつてとだぢづでどっタチツテトダヂヅデドッ'],
    ['na', 'なにぬねのナニヌネノ'],
    ['ha', 'はひふへほばびぶべぼぱぴぷぺぽハヒフヘホバビブベボパピプペポ'],
    ['ma', 'まみむめもマミムメモ'],
    ['ya', 'やゆよゃゅょヤユヨャュョ'],
    ['ra', 'らりるれろラリルレロ'],
    ['wa', 'わをんワヲン']
  ];

  const shardCache = new Map();
  let kanjiMapPromise = null;
  let popoverEl = null;
  let currentEntry = null;

  function getLang() {
    return document.documentElement.getAttribute('data-lang') ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') ||
      'en';
  }

  function getSpeed() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Number(p.audioSpeed) || 1.0;
    } catch (_) {
      return 1.0;
    }
  }

  function loadSaved() {
    try {
      const arr = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveEntryList(list) {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  }

  function isSaved(id) {
    return loadSaved().some(function (x) { return x && x.id === id; });
  }

  function toggleSave(entry) {
    if (!entry || !entry.id) return false;
    const list = loadSaved();
    const idx = list.findIndex(function (x) { return x && x.id === entry.id; });
    if (idx >= 0) {
      list.splice(idx, 1);
      saveEntryList(list);
      return false;
    }
    list.unshift({
      id: entry.id,
      ja: entry.ja,
      furi: entry.furi || entry.ja,
      romaji: entry.romaji || '',
      en: entry.en || '',
      bn: entry.bn || '',
      lesson: entry.lesson || '',
      type: entry.type || 'vocab'
    });
    saveEntryList(list.slice(0, 300));
    return true;
  }

  function shardForChar(ch) {
    for (let i = 0; i < KANA_ROWS.length; i++) {
      if (KANA_ROWS[i][1].indexOf(ch) !== -1) return KANA_ROWS[i][0];
    }
    return 'other';
  }

  function fetchShard(key) {
    if (shardCache.has(key)) return shardCache.get(key);
    const p = fetch(DICT_BASE + 'shard-' + key + '.json')
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
    shardCache.set(key, p);
    return p;
  }

  function fetchKanjiMap() {
    if (!kanjiMapPromise) {
      kanjiMapPromise = fetch(DICT_BASE + 'kanji-map.json')
        .then(function (r) { return r.ok ? r.json() : {}; })
        .catch(function () { return {}; });
    }
    return kanjiMapPromise;
  }

  async function lookupTerm(raw) {
    const cleaned = raw.replace(LEADING_STRIP, '').replace(TRAILING_STRIP, '').trim();
    const m = cleaned.match(JP_RE);
    if (!m) return { query: cleaned, match: null };
    const q = m[0];

    const candidateKeys = new Set();
    const firstKey = shardForChar(q[0]);
    candidateKeys.add(firstKey);

    if (/[\u4e00-\u9faf\u3400-\u4dbf]/.test(q)) {
      const kmap = await fetchKanjiMap();
      if (kmap[q]) {
        kmap[q].forEach(function (k) { candidateKeys.add(k); });
      } else {
        Object.keys(kmap).forEach(function (k) {
          if (k.indexOf(q) !== -1 || q.indexOf(k) !== -1) {
            kmap[k].forEach(function (sk) { candidateKeys.add(sk); });
          }
        });
      }
    }

    const arrays = await Promise.all(Array.from(candidateKeys).map(fetchShard));
    const pool = [].concat.apply([], arrays);

    let match = pool.find(function (e) { return e.ja === q || e.furi === q; });
    if (!match) {
      match = pool.find(function (e) {
        return (e.ja && (e.ja.indexOf(q) === 0 || q.indexOf(e.ja) === 0)) ||
               (e.furi && (e.furi.indexOf(q) === 0 || q.indexOf(e.furi) === 0));
      });
    }
    return { query: q, match: match || null };
  }

  function speak(text) {
    if (!text) return;
    if (window.AudioEngine && typeof window.AudioEngine.speak === 'function') {
      window.AudioEngine.speak(text);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = getSpeed();
      window.speechSynthesis.speak(u);
    }
  }

  function ensurePopover() {
    if (popoverEl) return popoverEl;
    const el = document.createElement('div');
    el.id = 'il-popover';
    el.className = 'il-popover';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Inline Dictionary Lookup');
    el.hidden = true;
    document.body.appendChild(el);
    popoverEl = el;
    return el;
  }

  function positionPopover(el, rect) {
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    el.hidden = false;
    const box = el.getBoundingClientRect();
    let left = rect.left + (rect.width / 2) - (box.width / 2);
    left = Math.max(pad, Math.min(left, vw - box.width - pad));
    let top = rect.bottom + 8;
    if (top + box.height > vh - pad) {
      top = Math.max(pad, rect.top - box.height - 8);
    }
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function closePopover() {
    if (popoverEl) popoverEl.hidden = true;
    currentEntry = null;
  }

  function renderPopover(query, entry, rect) {
    const el = ensurePopover();
    const isBn = getLang() === 'bn';
    currentEntry = entry;

    if (!entry) {
      el.innerHTML =
        '<div class="il-head">' +
          '<div class="il-word-wrap"><h3 class="il-ja"></h3></div>' +
          '<button type="button" class="il-close" aria-label="Close">✕</button>' +
        '</div>' +
        '<p class="il-empty" data-en="No exact lesson match found." data-bn="পাঠের শব্দভান্ডারে সঠিক মিল পাওয়া যায়নি।">' +
          (isBn ? 'পাঠের শব্দভান্ডারে সঠিক মিল পাওয়া যায়নি।' : 'No exact lesson match found.') +
        '</p>' +
        '<div class="il-actions">' +
          '<button type="button" class="il-btn" data-il-speak="1">' + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-en="Listen" data-bn="শুনুন">' + (isBn ? 'শুনুন' : 'Listen') + '</span>' + '</button>' +
          '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(query) + '">' +
            (isBn ? 'অভিধানে খুঁজুন →' : 'Search in Dictionary →') +
          '</a>' +
        '</div>';
      el.querySelector('.il-ja').textContent = query;
      el.querySelector('.il-close').addEventListener('click', closePopover);
      el.querySelector('[data-il-speak]').addEventListener('click', function () { speak(query); });
      positionPopover(el, rect);
      return;
    }

    const saved = isSaved(entry.id);
    const saveText = saved
      ? (isBn ? '★ সংরক্ষিত' : '★ Saved')
      : (isBn ? '☆ সংরক্ষণ' : '☆ Save');

    el.innerHTML =
      '<div class="il-head">' +
        '<div class="il-word-wrap">' +
          '<h3 class="il-ja"></h3>' +
          '<div><span class="il-furi"></span><span class="il-romaji"></span></div>' +
        '</div>' +
        '<button type="button" class="il-close" aria-label="Close">✕</button>' +
      '</div>' +
      '<div class="il-meanings">' +
        '<div class="il-bn"></div>' +
        '<div class="il-en"></div>' +
      '</div>' +
      '<div class="il-meta">' +
        '<span class="il-badge"></span>' +
        '<a class="il-lesson-link"></a>' +
      '</div>' +
      '<div class="il-actions">' +
        '<button type="button" class="il-btn" data-il-speak="1">' + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-en="Listen" data-bn="শুনুন">' + (isBn ? 'শুনুন' : 'Listen') + '</span>' + '</button>' +
        '<button type="button" class="il-btn' + (saved ? ' is-saved' : '') + '" data-il-save="1">' + saveText + '</button>' +
        '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(entry.ja) + '">' +
          (isBn ? 'অভিধান →' : 'Dictionary →') +
        '</a>' +
      '</div>';

    el.querySelector('.il-ja').textContent = entry.ja;
    el.querySelector('.il-furi').textContent = entry.furi !== entry.ja ? entry.furi : '';
    el.querySelector('.il-romaji').textContent = entry.romaji ? '(' + entry.romaji + ')' : '';
    el.querySelector('.il-bn').textContent = entry.bn || '—';
    el.querySelector('.il-en').textContent = entry.en || '—';
    el.querySelector('.il-badge').textContent = entry.lesson ? entry.lesson.toUpperCase() : 'VOCAB';

    const lessonLink = el.querySelector('.il-lesson-link');
    if (entry.lesson) {
      lessonLink.href = 'lesson.html?lesson=' + encodeURIComponent(entry.lesson);
      lessonLink.textContent = isBn ? 'পাঠে যান →' : 'Open Lesson →';
    } else {
      lessonLink.hidden = true;
    }

    el.querySelector('.il-close').addEventListener('click', closePopover);
    el.querySelector('[data-il-speak]').addEventListener('click', function () {
      speak(entry.furi || entry.ja);
    });
    const saveBtn = el.querySelector('[data-il-save]');
    saveBtn.addEventListener('click', function () {
      const nowSaved = toggleSave(entry);
      saveBtn.classList.toggle('is-saved', nowSaved);
      const bn = getLang() === 'bn';
      saveBtn.textContent = nowSaved ? (bn ? '★ সংরক্ষিত' : '★ Saved') : (bn ? '☆ সংরক্ষণ' : '☆ Save');
    });

    positionPopover(el, rect);
  }

  async function handleSelection(evt) {
    if (popoverEl && popoverEl.contains(evt.target)) return;
    if (evt.target && evt.target.closest('input, textarea, select, button, a')) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().trim();
    if (!text || text.length > 24 || !JP_RE.test(text)) return;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return;

    const res = await lookupTerm(text);
    if (res.query) {
      renderPopover(res.query, res.match, rect);
    }
  }

  document.addEventListener('dblclick', handleSelection);
  document.addEventListener('touchend', function (evt) {
    setTimeout(function () { handleSelection(evt); }, 180);
  });

  document.addEventListener('mousedown', function (evt) {
    if (popoverEl && !popoverEl.hidden && !popoverEl.contains(evt.target)) {
      closePopover();
    }
  });

  document.addEventListener('keydown', function (evt) {
    if (evt.key === 'Escape' && popoverEl && !popoverEl.hidden) {
      closePopover();
    }
  });

  window.JPInlineLookup = { lookupTerm: lookupTerm, close: closePopover };
})();
