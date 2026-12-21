/* Offline Inline Dictionary Lookup — Tap/Click Caret Extraction + Selection Fallback */
(function () {
  'use strict';

  const SAVED_KEY = 'jpclub_dict_saved';
  const PREFS_KEY = 'jpclub_prefs';
  const DICT_BASE = 'data/dict/';
  const JP_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbfー]+/;
  const JP_CHAR_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbfー]/;
  const KANJI_CHAR_RE = /[\u4e00-\u9faf\u3400-\u4dbf]/;
  const TRAILING_STRIP = /[。、！？「」『』（）()\sはがをにでともへやのねよ]+$/g;
  const LEADING_STRIP = /^[。、！？「」『』（）()\s]+/g;
  const IGNORE_SELECTOR = 'input, textarea, select, button, a, label, summary, [role="button"], [role="tab"], .rd-card, .sh-card, .il-popover, .rc-bar, .rc-pill';
  const SPK_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';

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
  let downPos = null;

  function getLang() {
    const raw = (document.documentElement.getAttribute('data-lang') ||
      document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') ||
      'en').toLowerCase();
    return raw.indexOf('bn') === 0 ? 'bn' : 'en';
  }

  function getSpeed() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Number(p.audioSpeed || p.audioRate) || 1.0;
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

  async function queryPool(q) {
    const candidateKeys = new Set();
    candidateKeys.add(shardForChar(q[0]));

    if (KANJI_CHAR_RE.test(q)) {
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
    return [].concat.apply([], arrays);
  }

  async function lookupTerm(raw, exactOnly) {
    const cleaned = String(raw || '').replace(LEADING_STRIP, '').replace(TRAILING_STRIP, '').trim();
    const m = cleaned.match(JP_RE);
    if (!m) return { query: cleaned, match: null, exact: false };
    const q = m[0];
    const pool = await queryPool(q);

    const exactMatch = pool.find(function (e) { return e.ja === q || e.furi === q; });
    if (exactMatch) return { query: q, match: exactMatch, exact: true };
    if (exactOnly) return { query: q, match: null, exact: false };

    const partial = pool.find(function (e) {
      return (e.ja && (e.ja.indexOf(q) === 0 || q.indexOf(e.ja) === 0)) ||
             (e.furi && (e.furi.indexOf(q) === 0 || q.indexOf(e.furi) === 0));
    });
    return { query: q, match: partial || null, exact: false };
  }

  async function lookupCandidates(candidates) {
    const unique = [];
    candidates.forEach(function (c) {
      const cleaned = String(c || '').replace(LEADING_STRIP, '').replace(TRAILING_STRIP, '').trim();
      const m = cleaned.match(JP_RE);
      if (m && m[0] && unique.indexOf(m[0]) === -1) unique.push(m[0]);
    });
    if (!unique.length) return { query: '', match: null };

    for (let i = 0; i < unique.length; i++) {
      const res = await lookupTerm(unique[i], true);
      if (res.match) return res;
    }
    return lookupTerm(unique[0], false);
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
    el.style.zIndex = '950';
    const box = el.getBoundingClientRect();
    let left = rect.left + (rect.width / 2) - (box.width / 2);
    left = Math.max(pad, Math.min(left, vw - box.width - pad));
    let top = rect.bottom + 10;
    if (top + box.height > vh - pad) {
      top = Math.max(pad, rect.top - box.height - 10);
    }
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
  }

  function closePopover() {
    if (popoverEl) popoverEl.hidden = true;
  }

  function renderPopover(query, entry, rect) {
    const el = ensurePopover();
    const isBn = getLang() === 'bn';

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
          '<button type="button" class="il-btn" data-il-speak="1" data-en="Listen" data-bn="শুনুন">' + SPK_ICON + (isBn ? 'শুনুন' : 'Listen') + '</button>' +
          '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(query) + '" data-en="Search in Dictionary →" data-bn="অভিধানে খুঁজুন →">' +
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
        '<button type="button" class="il-btn" data-il-speak="1" data-en="Listen" data-bn="শুনুন">' + SPK_ICON + (isBn ? 'শুনুন' : 'Listen') + '</button>' +
        '<button type="button" class="il-btn' + (saved ? ' is-saved' : '') + '" data-il-save="1">' + saveText + '</button>' +
        '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(entry.ja) + '" data-en="Dictionary →" data-bn="অভিধান →">' +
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
    if (entry.lesson && entry.lesson.indexOf('minna-') === 0) {
      lessonLink.href = 'lesson.html?lesson=' + encodeURIComponent(entry.lesson);
      lessonLink.setAttribute('data-en', 'Open Lesson →');
      lessonLink.setAttribute('data-bn', 'পাঠে যান →');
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

  function getCaretAtPoint(x, y) {
    if (typeof document.caretPositionFromPoint === 'function') {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode && pos.offsetNode.nodeType === 3) {
        const r = document.createRange();
        const len = pos.offsetNode.nodeValue ? pos.offsetNode.nodeValue.length : 0;
        const start = Math.max(0, Math.min(pos.offset, Math.max(0, len - 1)));
        r.setStart(pos.offsetNode, start);
        r.setEnd(pos.offsetNode, Math.min(len, start + 1));
        return { node: pos.offsetNode, offset: pos.offset, rect: r.getBoundingClientRect() };
      }
    }
    if (typeof document.caretRangeFromPoint === 'function') {
      const range = document.caretRangeFromPoint(x, y);
      if (range && range.startContainer && range.startContainer.nodeType === 3) {
        const len = range.startContainer.nodeValue ? range.startContainer.nodeValue.length : 0;
        const start = Math.max(0, Math.min(range.startOffset, Math.max(0, len - 1)));
        const r = document.createRange();
        r.setStart(range.startContainer, start);
        r.setEnd(range.startContainer, Math.min(len, start + 1));
        return { node: range.startContainer, offset: range.startOffset, rect: r.getBoundingClientRect() };
      }
    }
    return null;
  }

  function extractCandidatesFromCaret(text, offset) {
    if (!text) return [];
    let idx = Math.min(offset, text.length - 1);
    if (idx < 0) return [];
    if (!JP_CHAR_RE.test(text[idx])) {
      if (idx > 0 && JP_CHAR_RE.test(text[idx - 1])) idx = idx - 1;
      else return [];
    }

    let left = idx;
    while (left > 0 && JP_CHAR_RE.test(text[left - 1])) left--;
    let right = idx + 1;
    while (right < text.length && JP_CHAR_RE.test(text[right])) right++;

    const token = text.slice(left, right);
    const candidates = [];

    if (token.length <= 10) {
      candidates.push(token);
    }

    if (KANJI_CHAR_RE.test(text[idx])) {
      let kL = idx;
      while (kL > left && KANJI_CHAR_RE.test(text[kL - 1])) kL--;
      let kR = idx + 1;
      while (kR < right && KANJI_CHAR_RE.test(text[kR])) kR++;
      const kRun = text.slice(kL, kR);
      if (kRun) candidates.push(kRun);
    }

    for (let shift = 0; shift <= 2; shift++) {
      const s = Math.max(left, idx - shift);
      for (let len = Math.min(6, right - s); len >= 1; len--) {
        if (s <= idx && s + len > idx) {
          candidates.push(text.slice(s, s + len));
        }
      }
    }

    return candidates;
  }

  async function handleSelection(evt) {
    if (popoverEl && popoverEl.contains(evt.target)) return;
    if (evt.target && evt.target.closest && evt.target.closest(IGNORE_SELECTOR)) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return false;
    const text = sel.toString().trim();
    if (!text || text.length > 24 || !JP_RE.test(text)) return false;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return false;

    const res = await lookupTerm(text, false);
    if (res.query) {
      renderPopover(res.query, res.match, rect);
      return true;
    }
    return false;
  }

  async function handlePointLookup(evt) {
    if (popoverEl && popoverEl.contains(evt.target)) return;
    if (evt.target && evt.target.closest && evt.target.closest(IGNORE_SELECTOR)) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }
    if (downPos) {
      const dx = Math.abs(evt.clientX - downPos.x);
      const dy = Math.abs(evt.clientY - downPos.y);
      if (dx > 10 || dy > 10) return;
    }

    const handledSel = await handleSelection(evt);
    if (handledSel) return;

    const caret = getCaretAtPoint(evt.clientX, evt.clientY);
    if (!caret || !caret.node || !caret.node.nodeValue) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }
    if (evt.target && !evt.target.contains(caret.node)) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }

    const candidates = extractCandidatesFromCaret(caret.node.nodeValue, caret.offset);
    if (!candidates.length) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }

    const res = await lookupCandidates(candidates);
    if (res.query) {
      const rect = (caret.rect && (caret.rect.width || caret.rect.height))
        ? caret.rect
        : { left: evt.clientX, right: evt.clientX, top: evt.clientY, bottom: evt.clientY, width: 1, height: 18 };
      renderPopover(res.query, res.match, rect);
    }
  }

  document.addEventListener('pointerdown', function (evt) {
    downPos = { x: evt.clientX, y: evt.clientY };
    if (popoverEl && !popoverEl.hidden && !popoverEl.contains(evt.target)) {
      closePopover();
    }
  });

  document.addEventListener('click', function (evt) {
    handlePointLookup(evt);
  });

  document.addEventListener('dblclick', function (evt) {
    handleSelection(evt);
  });

  document.addEventListener('keydown', function (evt) {
    if (evt.key === 'Escape' && popoverEl && !popoverEl.hidden) {
      closePopover();
    }
  });

  window.JPInlineLookup = { lookupTerm: lookupTerm, close: closePopover };
})();
