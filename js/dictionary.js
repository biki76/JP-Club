(function () {
  'use strict';

  const SAVED_KEY = 'jpclub_dict_saved';
  const PREFS_KEY = 'jpclub_prefs';
  const DICT_BASE = 'data/dict/';
  const PAGE_SIZE = 48;

  const state = {
    tab: 'vocab',
    query: '',
    lesson: 'all',
    limit: PAGE_SIZE,
    manifest: null,
    vocabAll: null,
    grammarAll: null
  };

  const els = {
    search: document.getElementById('dc-search'),
    lesson: document.getElementById('dc-lesson-filter'),
    tabs: Array.from(document.querySelectorAll('.dc-tab')),
    results: document.getElementById('dc-results'),
    pill: document.getElementById('dc-count-pill'),
    moreWrap: document.getElementById('dc-more-wrap'),
    loadMore: document.getElementById('dc-load-more')
  };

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

  function toggleSave(entry) {
    const list = loadSaved();
    const idx = list.findIndex(function (x) { return x && x.id === entry.id; });
    if (idx >= 0) {
      list.splice(idx, 1);
      localStorage.setItem(SAVED_KEY, JSON.stringify(list));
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
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 300)));
    return true;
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

  async function ensureManifest() {
    if (state.manifest) return state.manifest;
    const r = await fetch(DICT_BASE + 'manifest.json');
    state.manifest = await r.json();
    (state.manifest.lessons || []).forEach(function (lid) {
      const opt = document.createElement('option');
      opt.value = lid;
      opt.textContent = lid.toUpperCase();
      els.lesson.appendChild(opt);
    });
    return state.manifest;
  }

  async function ensureVocab() {
    if (state.vocabAll) return state.vocabAll;
    const m = await ensureManifest();
    const files = Object.keys(m.shards || {}).map(function (k) { return m.shards[k].file; });
    const chunks = await Promise.all(files.map(function (fn) {
      return fetch(DICT_BASE + fn).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    }));
    state.vocabAll = [].concat.apply([], chunks);
    return state.vocabAll;
  }

  async function ensureGrammar() {
    if (state.grammarAll) return state.grammarAll;
    const m = await ensureManifest();
    const r = await fetch(DICT_BASE + (m.grammarFile || 'grammar.json'));
    state.grammarAll = r.ok ? await r.json() : [];
    return state.grammarAll;
  }

  function matchesQuery(item, q) {
    if (!q) return true;
    const hay = [item.ja, item.furi, item.romaji, item.en, item.bn, item.lesson].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function buildCard(item, savedIds, isBn) {
    const card = document.createElement('article');
    card.className = 'dc-card';

    const saved = savedIds.has(item.id);
    const exHtml = item.example && item.example.jp
      ? '<div class="dc-example"><span class="dc-example-jp"></span><span class="dc-example-tr"></span></div>'
      : '';

    card.innerHTML =
      '<div class="dc-card-top">' +
        '<div>' +
          '<div class="dc-ja"></div>' +
          '<div class="dc-furi"></div>' +
          '<div class="dc-romaji"></div>' +
        '</div>' +
        '<a class="dc-lesson-link"></a>' +
      '</div>' +
      '<div class="dc-bn"></div>' +
      '<div class="dc-en"></div>' +
      exHtml +
      '<div class="dc-card-foot">' +
        '<div class="dc-card-actions">' +
          '<button type="button" class="dc-btn" data-speak="1">' + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-en="Listen" data-bn="শুনুন">' + (isBn ? 'শুনুন' : 'Listen') + '</span>' + '</button>' +
          '<button type="button" class="dc-btn' + (saved ? ' is-saved' : '') + '" data-save="1">' +
            (saved ? (isBn ? '★ সংরক্ষিত' : '★ Saved') : (isBn ? '☆ সংরক্ষণ' : '☆ Save')) +
          '</button>' +
        '</div>' +
      '</div>';

    card.querySelector('.dc-ja').textContent = item.ja || '';
    card.querySelector('.dc-furi').textContent = (item.furi && item.furi !== item.ja) ? item.furi : '';
    card.querySelector('.dc-romaji').textContent = item.romaji || '';
    card.querySelector('.dc-bn').textContent = item.bn || '—';
    card.querySelector('.dc-en').textContent = item.en || '—';

    const link = card.querySelector('.dc-lesson-link');
    if (item.lesson) {
      link.href = 'lesson.html?lesson=' + encodeURIComponent(item.lesson);
      link.textContent = item.lesson.toUpperCase();
    } else {
      link.hidden = true;
    }

    if (item.example && item.example.jp) {
      card.querySelector('.dc-example-jp').textContent = item.example.jp;
      card.querySelector('.dc-example-tr').textContent = isBn ? (item.example.bn || item.example.en) : (item.example.en || item.example.bn);
    }

    card.querySelector('[data-speak]').addEventListener('click', function () {
      speak(item.type === 'grammar' && item.example && item.example.jp ? item.example.jp : (item.furi || item.ja));
    });

    const saveBtn = card.querySelector('[data-save]');
    saveBtn.addEventListener('click', function () {
      const nowSaved = toggleSave(item);
      if (state.tab === 'saved') {
        render();
        return;
      }
      saveBtn.classList.toggle('is-saved', nowSaved);
      const bn = getLang() === 'bn';
      saveBtn.textContent = nowSaved ? (bn ? '★ সংরক্ষিত' : '★ Saved') : (bn ? '☆ সংরক্ষণ' : '☆ Save');
    });

    return card;
  }

  async function render() {
    const isBn = getLang() === 'bn';
    let source = [];
    if (state.tab === 'vocab') {
      source = await ensureVocab();
    } else if (state.tab === 'grammar') {
      source = await ensureGrammar();
    } else {
      source = loadSaved();
    }

    const q = state.query.trim().toLowerCase();
    const filtered = source.filter(function (item) {
      if (state.lesson !== 'all' && item.lesson !== state.lesson) return false;
      return matchesQuery(item, q);
    });

    els.pill.textContent = filtered.length + (isBn ? 'টি ফলাফল' : ' entries');
    els.results.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dc-empty';
      empty.textContent = isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching entries found.';
      els.results.appendChild(empty);
      els.moreWrap.hidden = true;
      return;
    }

    const savedIds = new Set(loadSaved().map(function (x) { return x.id; }));
    const slice = filtered.slice(0, state.limit);
    const frag = document.createDocumentFragment();
    slice.forEach(function (item) {
      frag.appendChild(buildCard(item, savedIds, isBn));
    });
    els.results.appendChild(frag);
    els.moreWrap.hidden = filtered.length <= state.limit;
  }

  els.tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.tab = btn.dataset.tab;
      state.limit = PAGE_SIZE;
      els.tabs.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      render();
    });
  });

  els.search.addEventListener('input', function () {
    state.query = els.search.value;
    state.limit = PAGE_SIZE;
    render();
  });

  els.lesson.addEventListener('change', function () {
    state.lesson = els.lesson.value;
    state.limit = PAGE_SIZE;
    render();
  });

  els.loadMore.addEventListener('click', function () {
    state.limit += PAGE_SIZE;
    render();
  });

  window.addEventListener('DOMContentLoaded', async function () {
    await ensureManifest();
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) {
      state.query = q;
      els.search.value = q;
    }
    render();
  });
})();
