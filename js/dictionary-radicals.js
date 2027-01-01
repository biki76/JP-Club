/* Phase 5: Lazy-loaded Radical & Kanji Lookup for dictionary.html */
(function () {
  'use strict';
  var SPEAKER_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  var state = { loaded: false, loading: false, radicals: [], kanji: [], activeRad: '', level: 'all', strokes: 'all', query: '', limit: 60 };
  function isBn() { return (document.documentElement.lang || '').toLowerCase().indexOf('bn') === 0; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function speak(ch) {
    if (window.JPClubAudioBus && typeof window.JPClubAudioBus.stopAll === 'function') window.JPClubAudioBus.stopAll();
    if (!('speechSynthesis' in window)) return;
    try { window.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(ch); u.lang = 'ja-JP'; u.rate = 0.9; window.speechSynthesis.speak(u); } catch (_) {}
  }
  function fetchJson(url) { return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function ensureLoaded() {
    if (state.loaded || state.loading) return Promise.resolve();
    state.loading = true;
    var files = [
      ['rad', 'data/kanji/radicals-60.json'],
      ['N5', 'data/kanji/beginners-n5.json'],
      ['N4', 'data/kanji/n4.json'],
      ['N3', 'data/kanji/n3.json'],
      ['N2', 'data/kanji/n2.json'],
      ['N1', 'data/kanji/n1.json']
    ];
    return Promise.all(files.map(function (f) { return fetchJson(f[1]); })).then(function (res) {
      state.radicals = (res[0] && Array.isArray(res[0].radicals)) ? res[0].radicals : [];
      var all = [];
      for (var i = 1; i < files.length; i++) {
        var lvl = files[i][0];
        var arr = (res[i] && Array.isArray(res[i].kanji)) ? res[i].kanji : [];
        arr.forEach(function (k) { if (k && k.char) all.push({ level: lvl, char: k.char, strokes: Number(k.strokes) || 0, on: k.on || '', kun: k.kun || '', en: k.en || '', bn: k.bn || '' }); });
      }
      state.kanji = all;
      state.loaded = true;
      state.loading = false;
      render();
    });
  }
  function matchStroke(n, f) {
    if (f === 'all') return true;
    if (f === '1-4') return n >= 1 && n <= 4;
    if (f === '5-8') return n >= 5 && n <= 8;
    if (f === '9-12') return n >= 9 && n <= 12;
    if (f === '13+') return n >= 13;
    return true;
  }
  function getFiltered() {
    var q = state.query.trim().toLowerCase();
    var radExamples = null;
    if (state.activeRad) {
      var found = state.radicals.find(function (r) { return r.char === state.activeRad; });
      if (found && found.examples) radExamples = String(found.examples);
    }
    return state.kanji.filter(function (k) {
      if (state.level !== 'all' && k.level !== state.level) return false;
      if (!matchStroke(k.strokes, state.strokes)) return false;
      if (state.activeRad) {
        var inEx = radExamples && radExamples.indexOf(k.char) !== -1;
        if (!inEx && k.char !== state.activeRad) return false;
      }
      if (q) {
        var hay = (k.char + ' ' + k.on + ' ' + k.kun + ' ' + k.en + ' ' + k.bn).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function render() {
    var chipsEl = document.getElementById('dr-chips');
    var gridEl = document.getElementById('dr-grid');
    var moreBtn = document.getElementById('dr-more');
    var pill = document.getElementById('dc-count-pill');
    if (!chipsEl || !gridEl) return;
    var bn = isBn();
    var chipsHtml = '<button type="button" class="dr-chip' + (!state.activeRad ? ' is-active' : '') + '" data-rad="">' +
      '<span class="dr-chip__glyph">' + (bn ? 'সব' : 'All') + '</span><span class="dr-chip__meta">' + state.radicals.length + '</span></button>';
    state.radicals.forEach(function (r) {
      var act = state.activeRad === r.char ? ' is-active' : '';
      chipsHtml += '<button type="button" class="dr-chip' + act + '" data-rad="' + esc(r.char) + '" title="' + esc(bn ? r.bn : r.en) + '">' +
        '<span class="dr-chip__glyph" lang="ja">' + esc(r.char) + '</span>' +
        '<span class="dr-chip__meta">' + esc(r.strokes) + '</span></button>';
    });
    chipsEl.innerHTML = chipsHtml;
    var items = getFiltered();
    if (pill) pill.textContent = String(items.length);
    if (!items.length) {
      gridEl.innerHTML = '<p class="dr-empty">' + (bn ? 'কোনো কাঞ্জি পাওয়া যায়নি।' : 'No matching kanji found.') + '</p>';
      if (moreBtn) moreBtn.hidden = true;
      return;
    }
    var slice = items.slice(0, state.limit);
    gridEl.innerHTML = slice.map(function (k) {
      var readings = [k.on, k.kun].filter(Boolean).join(' · ');
      var meaning = bn ? (k.bn || k.en) : (k.en || k.bn);
      return '<article class="dr-card">' +
        '<div class="dr-card__top"><span class="dr-char notranslate" lang="ja" dir="ltr" translate="no">' + esc(k.char) + '</span>' +
        '<span class="dr-badge">' + esc(k.level) + ' · ' + esc(k.strokes) + (bn ? ' স্ট্রোক' : ' st') + '</span></div>' +
        (readings ? '<p class="dr-reading" lang="ja">' + esc(readings) + '</p>' : '') +
        '<p class="dr-meaning">' + esc(meaning) + '</p>' +
        '<button type="button" class="dr-listen" data-speak-char="' + esc(k.char) + '">' + SPEAKER_SVG + '<span>' + (bn ? 'শুনুন' : 'Listen') + '</span></button>' +
      '</article>';
    }).join('');
    if (moreBtn) moreBtn.hidden = items.length <= state.limit;
  }
  function setPanelOpen(open) {
    var panel = document.getElementById('dc-radical-panel');
    var results = document.getElementById('dc-results');
    var moreWrap = document.getElementById('dc-more-wrap');
    var lessonSel = document.getElementById('dc-lesson-filter');
    if (!panel) return;
    panel.hidden = !open;
    if (results) results.hidden = open;
    if (moreWrap && open) moreWrap.hidden = true;
    if (lessonSel) lessonSel.hidden = open;
    if (open) ensureLoaded().then(render);
  }
  function init() {
    var panel = document.getElementById('dc-radical-panel');
    if (!panel) return;
    document.querySelectorAll('.dc-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var isRad = tab.getAttribute('data-tab') === 'radicals';
        if (isRad) {
          document.querySelectorAll('.dc-tab').forEach(function (t) {
            var act = t === tab;
            t.classList.toggle('is-active', act);
            t.setAttribute('aria-selected', String(act));
          });
        }
        setPanelOpen(isRad);
      });
    });
    var search = document.getElementById('dc-search');
    if (search) search.addEventListener('input', function () { state.query = search.value; state.limit = 60; if (!panel.hidden) render(); });
    var lvl = document.getElementById('dr-level');
    if (lvl) lvl.addEventListener('change', function () { state.level = lvl.value; state.limit = 60; render(); });
    var st = document.getElementById('dr-strokes');
    if (st) st.addEventListener('change', function () { state.strokes = st.value; state.limit = 60; render(); });
    var more = document.getElementById('dr-more');
    if (more) more.addEventListener('click', function () { state.limit += 60; render(); });
    panel.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-rad]');
      if (chip) { state.activeRad = chip.getAttribute('data-rad') || ''; state.limit = 60; render(); return; }
      var spk = e.target.closest('[data-speak-char]');
      if (spk) speak(spk.getAttribute('data-speak-char'));
    });
    window.addEventListener('languageChanged', function () { if (!panel.hidden && state.loaded) render(); });
    window.addEventListener('ui:langchange', function () { if (!panel.hidden && state.loaded) render(); });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
