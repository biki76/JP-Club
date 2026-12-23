/* Offline Inline Dictionary Lookup — Exact-First Matching + Metadata Guard + Monochrome SVGs */
(function () {
  'use strict';

  var SAVED_KEY = 'jpclub_dict_saved';
  var PREFS_KEY = 'jpclub_prefs';
  var DICT_BASE = 'data/dict/';
  var JP_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf\u30fc]+/;
  var JP_CHAR_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf\u30fc]/;
  var KANJI_CHAR_RE = /[\u4e00-\u9faf\u3400-\u4dbf]/;
  var META_LABEL_RE = /^\s*(?:on|kun|onyomi|kunyomi|\u97f3|\u8a13|\u97f3\u8aad\u307f|\u8a13\u8aad\u307f)\s*[:\uFF1A]/i;
  var TRAILING_STRIP = /[\u3002\u3001\uff01\uff1f\u300c\u300d\u300e\u300f\uff08\uff09()\s\u306f\u304c\u3092\u306b\u3067\u3068\u3082\u3078\u3084\u306e\u306d\u3088]+$/g;
  var LEADING_STRIP = /^[\u3002\u3001\uff01\uff1f\u300c\u300d\u300e\u300f\uff08\uff09()\s]+/g;

  var IGNORE_SELECTOR = [
    'input', 'textarea', 'select', 'button', 'a', 'label', 'summary', 'rt',
    '[role="button"]', '[role="tab"]', '[data-no-lookup]',
    '.rd-card', '.sh-card', '.il-popover', '.rc-bar', '.rc-pill',
    '.lv-kanji-readings', '.lv-kanji-meta', '.lv-meta', '.lv-badge',
    '.kt-sub', '.kt-badge', '.kn-romaji', '.kn-furi', '.sh-speaker', '.ex-meta',
    '.shell-header', '.shell-bottomnav', '.shell-drawer', '.ul-menu'
  ].join(', ');

  var SPK_ICON =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-inline-end:4px;flex-shrink:0" aria-hidden="true">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>' +
      '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' +
    '</svg>';

  var CLOSE_ICON =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>' +
    '</svg>';

  var STAR_OUTLINE =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-inline-end:4px;flex-shrink:0" aria-hidden="true">' +
      '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' +
    '</svg>';

  var STAR_FILLED =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-inline-end:4px;flex-shrink:0" aria-hidden="true">' +
      '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' +
    '</svg>';

  var KANA_ROWS = [
    ['a',  '\u3042\u3044\u3046\u3048\u304a\u3041\u3043\u3045\u3047\u3049\u30a2\u30a4\u30a6\u30a8\u30aa\u30a1\u30a3\u30a5\u30a7\u30a9'],
    ['ka', '\u304b\u304d\u304f\u3051\u3053\u304c\u304e\u3050\u3052\u3054\u30ab\u30ad\u30af\u30b1\u30b3\u30ac\u30ae\u30b0\u30b2\u30b4'],
    ['sa', '\u3055\u3057\u3059\u305b\u305d\u3056\u3058\u305a\u305c\u305e\u30b5\u30b7\u30b9\u30bb\u30bd\u30b6\u30b8\u30ba\u30bc\u30be'],
    ['ta', '\u305f\u3061\u3064\u3066\u3068\u3060\u3062\u3065\u3067\u3069\u3063\u30bf\u30c1\u30c4\u30c6\u30c8\u30c0\u30c2\u30c5\u30c7\u30c9\u30c3'],
    ['na', '\u306a\u306b\u306c\u306d\u306e\u30ca\u30cb\u30cc\u30cd\u30ce'],
    ['ha', '\u306f\u3072\u3075\u3078\u307b\u3070\u3073\u3076\u3079\u307c\u3071\u3074\u3077\u307a\u307d\u30cf\u30d2\u30d5\u30d8\u30db\u30d0\u30d3\u30d6\u30d9\u30dc\u30d1\u30d4\u30d7\u30da\u30dd'],
    ['ma', '\u307e\u307f\u3080\u3081\u3082\u30de\u30df\u30e0\u30e1\u30e2'],
    ['ya', '\u3084\u3086\u3088\u3083\u3085\u3087\u30e4\u30e6\u30e8\u30e3\u30e5\u30e7'],
    ['ra', '\u3089\u308a\u308b\u308c\u308d\u30e9\u30ea\u30eb\u30ec\u30ed'],
    ['wa', '\u308f\u3092\u3093\u30ef\u30f2\u30f3']
  ];

  var shardCache = new Map();
  var kanjiMapPromise = null;
  var popoverEl = null;
  var downPos = null;

  function kataToHira(str) {
    return String(str || '').replace(/[\u30a1-\u30f6]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
  }

  function getLang() {
    var ui = '';
    try {
      ui = localStorage.getItem('nihongo_ui_lang') ||
        localStorage.getItem('nihongo_lang') ||
        localStorage.getItem('jpclub_lang') ||
        localStorage.getItem('ui_lang') || '';
    } catch (_) {}
    var raw = (ui || document.documentElement.getAttribute('data-lang') || document.documentElement.lang || 'en').toLowerCase();
    return raw.indexOf('bn') === 0 ? 'bn' : 'en';
  }

  function getSpeed() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Number(p.audioSpeed || p.audioRate) || 1.0;
    } catch (_) {
      return 1.0;
    }
  }

  function loadSaved() {
    try {
      var arr = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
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
    var list = loadSaved();
    var idx = list.findIndex(function (x) { return x && x.id === entry.id; });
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
    for (var i = 0; i < KANA_ROWS.length; i++) {
      if (KANA_ROWS[i][1].indexOf(ch) !== -1) return KANA_ROWS[i][0];
    }
    return 'other';
  }

  function fetchShard(key) {
    if (shardCache.has(key)) return shardCache.get(key);
    var p = fetch(DICT_BASE + 'shard-' + key + '.json')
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
    var candidateKeys = new Set();
    candidateKeys.add(shardForChar(q[0]));
    var hiraFirst = kataToHira(q[0]);
    candidateKeys.add(shardForChar(hiraFirst));

    if (KANJI_CHAR_RE.test(q)) {
      var kmap = await fetchKanjiMap();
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

    var arrays = await Promise.all(Array.from(candidateKeys).map(fetchShard));
    return [].concat.apply([], arrays);
  }

  async function lookupTerm(raw, exactOnly) {
    var cleaned = String(raw || '').replace(LEADING_STRIP, '').replace(TRAILING_STRIP, '').trim();
    var m = cleaned.match(JP_RE);
    if (!m) return { query: cleaned, match: null, exact: false };
    var q = m[0];
    var hiraQ = kataToHira(q);
    var pool = await queryPool(q);

    /* 1. Exact match on ja or furi (case/kana-script normalized) */
    var exactMatch = pool.find(function (e) {
      return e.ja === q || e.furi === q ||
        (e.ja && kataToHira(e.ja) === hiraQ) ||
        (e.furi && kataToHira(e.furi) === hiraQ);
    });
    if (exactMatch) return { query: q, match: exactMatch, exact: true };
    if (exactOnly) return { query: q, match: null, exact: false };

    /* 2. Controlled partial fallback: never allow 1-2 char kana fragments to match unrelated compounds */
    var hasKanji = KANJI_CHAR_RE.test(q);
    if (!hasKanji && q.length < 3) {
      return { query: q, match: null, exact: false };
    }

    var partial = pool.find(function (e) {
      var ej = e.ja || '';
      var ef = kataToHira(e.furi || '');
      if (hasKanji && ej && (ej.indexOf(q) === 0 || (ej.length >= 2 && q.indexOf(ej) === 0))) {
        return true;
      }
      if (q.length >= 3 && ef && ef.indexOf(hiraQ) === 0) {
        return true;
      }
      return false;
    });
    return { query: q, match: partial || null, exact: false };
  }

  async function lookupCandidates(candidates) {
    var unique = [];
    candidates.forEach(function (c) {
      var cleaned = String(c || '').replace(LEADING_STRIP, '').replace(TRAILING_STRIP, '').trim();
      var m = cleaned.match(JP_RE);
      if (m && m[0] && unique.indexOf(m[0]) === -1) unique.push(m[0]);
    });
    if (!unique.length) return { query: '', match: null };

    for (var i = 0; i < unique.length; i++) {
      var res = await lookupTerm(unique[i], true);
      if (res.match) return res;
    }
    return lookupTerm(unique[0], false);
  }

  function speak(text) {
    if (!text) return;
    if (window.JPClubAudioBus) {
      var tok = window.JPClubAudioBus.claim();
      window.JPClubAudioBus.speakTTS(text, getSpeed(), tok);
      return;
    }
    if (window.AudioEngine && typeof window.AudioEngine.speak === 'function') {
      window.AudioEngine.speak(text);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = getSpeed();
      window.speechSynthesis.speak(u);
    }
  }

  function ensurePopover() {
    if (popoverEl) return popoverEl;
    var el = document.createElement('div');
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
    var pad = 12;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    el.hidden = false;
    el.style.zIndex = '950';
    var box = el.getBoundingClientRect();
    var left = rect.left + (rect.width / 2) - (box.width / 2);
    left = Math.max(pad, Math.min(left, vw - box.width - pad));
    var top = rect.bottom + 10;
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
    var el = ensurePopover();
    var isBn = getLang() === 'bn';

    if (!entry) {
      el.innerHTML =
        '<div class="il-head">' +
          '<div class="il-word-wrap"><h3 class="il-ja" dir="ltr" lang="ja"></h3></div>' +
          '<button type="button" class="il-close" aria-label="Close">' + CLOSE_ICON + '</button>' +
        '</div>' +
        '<p class="il-empty" data-en="No exact lesson match found." data-bn="\u09AA\u09BE\u09A0\u09C7\u09B0 \u09B6\u09AC\u09CD\u09A6\u09AD\u09BE\u09A8\u09CD\u09A1\u09BE\u09B0\u09C7 \u09B8\u09A0\u09BF\u0995 \u09AE\u09BF\u09B2 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964">' +
          (isBn ? '\u09AA\u09BE\u09A0\u09C7\u09B0 \u09B6\u09AC\u09CD\u09A6\u09AD\u09BE\u09A8\u09CD\u09A1\u09BE\u09B0\u09C7 \u09B8\u09A0\u09BF\u0995 \u09AE\u09BF\u09B2 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964' : 'No exact lesson match found.') +
        '</p>' +
        '<div class="il-actions">' +
          '<button type="button" class="il-btn" data-il-speak="1">' + SPK_ICON + (isBn ? '\u09B6\u09C1\u09A8\u09C1\u09A8' : 'Listen') + '</button>' +
          '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(query) + '">' +
            (isBn ? '\u0985\u09AD\u09BF\u09A7\u09BE\u09A8\u09C7 \u0996\u09C1\u0981\u099C\u09C1\u09A8 \u2192' : 'Search in Dictionary \u2192') +
          '</a>' +
        '</div>';
      el.querySelector('.il-ja').textContent = query;
      el.querySelector('.il-close').addEventListener('click', closePopover);
      el.querySelector('[data-il-speak]').addEventListener('click', function () { speak(query); });
      positionPopover(el, rect);
      return;
    }

    var saved = isSaved(entry.id);
    var saveHtml = saved
      ? STAR_FILLED + (isBn ? '\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4' : 'Saved')
      : STAR_OUTLINE + (isBn ? '\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3' : 'Save');

    el.innerHTML =
      '<div class="il-head">' +
        '<div class="il-word-wrap">' +
          '<h3 class="il-ja" dir="ltr" lang="ja"></h3>' +
          '<div><span class="il-furi" dir="ltr" lang="ja"></span><span class="il-romaji" dir="ltr"></span></div>' +
        '</div>' +
        '<button type="button" class="il-close" aria-label="Close">' + CLOSE_ICON + '</button>' +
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
        '<button type="button" class="il-btn" data-il-speak="1">' + SPK_ICON + (isBn ? '\u09B6\u09C1\u09A8\u09C1\u09A8' : 'Listen') + '</button>' +
        '<button type="button" class="il-btn' + (saved ? ' is-saved' : '') + '" data-il-save="1">' + saveHtml + '</button>' +
        '<a class="il-open-dict" href="dictionary.html?q=' + encodeURIComponent(entry.ja) + '">' +
          (isBn ? '\u0985\u09AD\u09BF\u09A7\u09BE\u09A8 \u2192' : 'Dictionary \u2192') +
        '</a>' +
      '</div>';

    el.querySelector('.il-ja').textContent = entry.ja;
    el.querySelector('.il-furi').textContent = entry.furi !== entry.ja ? entry.furi : '';
    el.querySelector('.il-romaji').textContent = entry.romaji ? '(' + entry.romaji + ')' : '';
    el.querySelector('.il-bn').textContent = entry.bn || '\u2014';
    el.querySelector('.il-en').textContent = entry.en || '\u2014';
    el.querySelector('.il-badge').textContent = entry.lesson ? entry.lesson.toUpperCase() : 'VOCAB';

    var lessonLink = el.querySelector('.il-lesson-link');
    if (entry.lesson && entry.lesson.indexOf('minna-') === 0) {
      lessonLink.href = 'lesson.html?lesson=' + encodeURIComponent(entry.lesson);
      lessonLink.textContent = isBn ? '\u09AA\u09BE\u09A0\u09C7 \u09AF\u09BE\u09A8 \u2192' : 'Open Lesson \u2192';
    } else {
      lessonLink.hidden = true;
    }

    el.querySelector('.il-close').addEventListener('click', closePopover);
    el.querySelector('[data-il-speak]').addEventListener('click', function () {
      speak(entry.furi || entry.ja);
    });
    var saveBtn = el.querySelector('[data-il-save]');
    saveBtn.addEventListener('click', function () {
      var nowSaved = toggleSave(entry);
      saveBtn.classList.toggle('is-saved', nowSaved);
      var bn = getLang() === 'bn';
      saveBtn.innerHTML = nowSaved
        ? STAR_FILLED + (bn ? '\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09BF\u09A4' : 'Saved')
        : STAR_OUTLINE + (bn ? '\u09B8\u0982\u09B0\u0995\u09CD\u09B7\u09A3' : 'Save');
    });

    positionPopover(el, rect);
  }

  function getCaretAtPoint(x, y) {
    if (typeof document.caretPositionFromPoint === 'function') {
      var pos = document.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode && pos.offsetNode.nodeType === 3) {
        var r = document.createRange();
        var len = pos.offsetNode.nodeValue ? pos.offsetNode.nodeValue.length : 0;
        var start = Math.max(0, Math.min(pos.offset, Math.max(0, len - 1)));
        r.setStart(pos.offsetNode, start);
        r.setEnd(pos.offsetNode, Math.min(len, start + 1));
        return { node: pos.offsetNode, offset: pos.offset, rect: r.getBoundingClientRect() };
      }
    }
    if (typeof document.caretRangeFromPoint === 'function') {
      var range = document.caretRangeFromPoint(x, y);
      if (range && range.startContainer && range.startContainer.nodeType === 3) {
        var len2 = range.startContainer.nodeValue ? range.startContainer.nodeValue.length : 0;
        var start2 = Math.max(0, Math.min(range.startOffset, Math.max(0, len2 - 1)));
        var r2 = document.createRange();
        r2.setStart(range.startContainer, start2);
        r2.setEnd(range.startContainer, Math.min(len2, start2 + 1));
        return { node: range.startContainer, offset: range.startOffset, rect: r2.getBoundingClientRect() };
      }
    }
    return null;
  }

  function extractCandidatesFromCaret(text, offset) {
    if (!text) return [];
    var idx = Math.min(offset, text.length - 1);
    if (idx < 0) return [];
    if (!JP_CHAR_RE.test(text[idx])) {
      if (idx > 0 && JP_CHAR_RE.test(text[idx - 1])) idx = idx - 1;
      else return [];
    }

    var left = idx;
    while (left > 0 && JP_CHAR_RE.test(text[left - 1])) left--;
    var right = idx + 1;
    while (right < text.length && JP_CHAR_RE.test(text[right])) right++;

    var token = text.slice(left, right);
    var candidates = [];

    if (token.length <= 10) {
      candidates.push(token);
    }

    if (KANJI_CHAR_RE.test(text[idx])) {
      var kL = idx;
      while (kL > left && KANJI_CHAR_RE.test(text[kL - 1])) kL--;
      var kR = idx + 1;
      while (kR < right && KANJI_CHAR_RE.test(text[kR])) kR++;
      var kRun = text.slice(kL, kR);
      if (kRun) candidates.push(kRun);
    }

    for (var shift = 0; shift <= 2; shift++) {
      var s = Math.max(left, idx - shift);
      for (var len = Math.min(6, right - s); len >= 1; len--) {
        if (s <= idx && s + len > idx) {
          candidates.push(text.slice(s, s + len));
        }
      }
    }

    return candidates;
  }

  function isMetadataContext(node) {
    if (!node) return true;
    var parent = node.nodeType === 3 ? node.parentElement : node;
    if (!parent) return true;
    if (parent.closest && parent.closest(IGNORE_SELECTOR)) return true;
    var text = (parent.textContent || '').trim();
    if (META_LABEL_RE.test(text)) return true;
    return false;
  }

  async function handleSelection(evt) {
    if (popoverEl && popoverEl.contains(evt.target)) return false;
    if (evt.target && evt.target.closest && evt.target.closest(IGNORE_SELECTOR)) return false;

    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return false;
    var text = sel.toString().trim();
    if (!text || text.length > 24 || !JP_RE.test(text)) return false;

    var range = sel.getRangeAt(0);
    if (isMetadataContext(range.startContainer)) return false;
    var rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return false;

    var res = await lookupTerm(text, false);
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
      var dx = Math.abs(evt.clientX - downPos.x);
      var dy = Math.abs(evt.clientY - downPos.y);
      if (dx > 10 || dy > 10) return;
    }

    var handledSel = await handleSelection(evt);
    if (handledSel) return;

    var caret = getCaretAtPoint(evt.clientX, evt.clientY);
    if (!caret || !caret.node || !caret.node.nodeValue || isMetadataContext(caret.node)) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }
    if (evt.target && !evt.target.contains(caret.node)) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }

    var candidates = extractCandidatesFromCaret(caret.node.nodeValue, caret.offset);
    if (!candidates.length) {
      if (popoverEl && !popoverEl.hidden) closePopover();
      return;
    }

    var res = await lookupCandidates(candidates);
    if (res.query) {
      var rect = (caret.rect && (caret.rect.width || caret.rect.height))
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
