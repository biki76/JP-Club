(function () {
  'use strict';
  const STORAGE_KEY = 'jpclub_kanji_progress';
  const SPK_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  const PEN_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;flex-shrink:0" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  const state = {
    tab: 'strokes',
    topic: 'all',
    radPos: 'all',
    search: '',
    limit: 60,
    strokesData: null,
    radicalsData: null,
    levels: { n5: null, n4: null, n3: null, n2: null, n1: null },
    progress: { mastered: {} },
    canvasChar: '日',
    showGuide: true,
    paths: []
  };

  const getLang = () =>
    (document.documentElement.lang || localStorage.getItem('jpclub_lang') || 'en').startsWith('bn') ? 'bn' : 'en';

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function allKanji() {
    return ['n5', 'n4', 'n3', 'n2', 'n1'].flatMap((lvl) => (state.levels[lvl] ? state.levels[lvl].kanji : []));
  }

  function loadProgress() {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (p && typeof p.mastered === 'object') { state.progress = p; return; }
    } catch (_) {}
    state.progress = { mastered: {} };
  }

  function saveProgress() {
    state.progress.updatedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    updatePill();
  }

  function toggleMaster(key) {
    if (state.progress.mastered[key]) delete state.progress.mastered[key];
    else state.progress.mastered[key] = true;
    saveProgress();
    render();
  }

  function updatePill() {
    const pill = document.getElementById('kt-progress-pill');
    if (!pill) return;
    const total = (state.radicalsData ? state.radicalsData.radicals.length : 60) + allKanji().length;
    const done = Object.keys(state.progress.mastered).filter((k) => state.progress.mastered[k]).length;
    pill.textContent = `${done} / ${total}`;
  }

  function speakJa(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      const r = parseFloat(localStorage.getItem('nihongo_audio_rate') || '1');
      u.rate = r === 0.85 ? 0.85 : 1.0;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function openInCanvas(ch) {
    state.canvasChar = ch;
    state.tab = 'canvas';
    state.paths = [];
    document.querySelectorAll('.kt-tab').forEach((b) => {
      const on = b.dataset.tab === 'canvas';
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    render();
  }

  function renderStrokes() {
    const lang = getLang();
    document.getElementById('kt-toolbar').hidden = true;
    const sCards = state.strokesData.strokes.map((s) => `
      <article class="kt-card">
        <div class="kt-card-top"><span class="kt-char">${esc(s.symbol)}</span><span class="kt-badge">${esc(s.ja)}</span></div>
        <div class="kt-title">${esc(lang === 'bn' ? s.bn : s.en)}</div>
        <p class="kt-note">${esc(lang === 'bn' ? s.tip_bn : s.tip_en)}</p>
      </article>`).join('');
    const rCards = state.strokesData.rules.map((r) => `
      <article class="kt-card">
        <div class="kt-card-top"><span class="kt-badge">#${esc(r.num)}</span><span class="kt-sub">${esc(r.example)}</span></div>
        <div class="kt-title">${esc(lang === 'bn' ? r.bn : r.en)}</div>
        <p class="kt-note">${esc(lang === 'bn' ? r.desc_bn : r.desc_en)}</p>
      </article>`).join('');
    document.getElementById('kt-content').innerHTML =
      `<h2 class="kt-sec-title">${lang === 'bn' ? '৮টি মৌলিক স্ট্রোক' : '8 Basic Strokes'}</h2><div class="kt-grid">${sCards}</div>` +
      `<h2 class="kt-sec-title">${lang === 'bn' ? '৭টি স্ট্রোক-অর্ডার নিয়ম' : '7 Stroke-Order Rules'}</h2><div class="kt-grid">${rCards}</div>`;
  }

  function renderRadicals() {
    const lang = getLang();
    const tb = document.getElementById('kt-toolbar');
    tb.hidden = false;
    const positions = [
      ['all', 'All', 'সব'], ['hen', 'Left (Hen)', 'বাম'], ['kanmuri', 'Top', 'উপর'],
      ['ashi', 'Bottom', 'নিচ'], ['tsukuri', 'Right', 'ডান'], ['kamae', 'Enclosure', 'ঘের'], ['other', 'Other', 'অন্যান্য']
    ];
    tb.innerHTML = positions.map(([id, en, bn]) =>
      `<button type="button" class="kt-chip${state.radPos === id ? ' is-active' : ''}" data-pos="${id}">${lang === 'bn' ? bn : en}</button>`
    ).join('');
    tb.querySelectorAll('[data-pos]').forEach((b) => b.addEventListener('click', () => { state.radPos = b.dataset.pos; renderRadicals(); }));

    const list = state.radicalsData.radicals.filter((r) => state.radPos === 'all' || r.pos === state.radPos);
    const root = document.getElementById('kt-content');
    root.innerHTML = `<div class="kt-grid">${list.map((r) => {
      const done = Boolean(state.progress.mastered[r.id]);
      return `
        <article class="kt-card${done ? ' is-mastered' : ''}">
          <div class="kt-card-top"><span class="kt-char">${esc(r.char)}</span><span class="kt-badge">${r.strokes} ${lang === 'bn' ? 'স্ট্রোক' : 'str'}</span></div>
          <div class="kt-title">${esc(lang === 'bn' ? r.bn : r.en)}</div>
          <div class="kt-sub">${esc(r.ja)}</div>
          <p class="kt-note">${lang === 'bn' ? 'উদাহরণ: ' : 'Examples: '}${esc(r.examples)}</p>
          <div class="kt-actions">
            <button type="button" class="kt-btn" data-practice="${esc(r.char)}">${PEN_ICON}${lang === 'bn' ? 'লিখুন' : 'Draw'}</button>
            <button type="button" class="kt-btn${done ? ' kt-btn-done' : ''}" data-master="${esc(r.id)}">${done ? (lang === 'bn' ? '✓ আয়ত্ত' : '✓ Done') : (lang === 'bn' ? 'আয়ত্ত' : 'Master')}</button>
          </div>
        </article>`;
    }).join('')}</div>`;
    bindCardActions(root);
  }

  function renderLevel(lvlKey) {
    const lang = getLang();
    const dataset = state.levels[lvlKey];
    const tb = document.getElementById('kt-toolbar');
    if (!dataset) {
      tb.hidden = true;
      document.getElementById('kt-content').innerHTML = `<p class="kt-note">${lang === 'bn' ? 'ডেটা লোড হচ্ছে…' : 'Loading dataset…'}</p>`;
      return;
    }
    tb.hidden = false;
    const isN5 = lvlKey === 'n5' && Array.isArray(dataset.topics);
    const topicChips = isN5
      ? dataset.topics.map((t) =>
          `<button type="button" class="kt-chip${state.topic === t.id ? ' is-active' : ''}" data-topic="${esc(t.id)}">${esc(lang === 'bn' ? t.bn : t.en)}</button>`
        ).join('')
      : '';

    const searchHtml = `<input type="search" id="kt-search-input" value="${esc(state.search)}" placeholder="${lang === 'bn' ? 'কাঞ্জি, উচ্চারণ বা অর্থ খুঁজুন…' : 'Search kanji, reading, EN or BN…'}" aria-label="Search kanji" style="padding:0.45rem 0.75rem;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--ink);font:inherit;min-width:210px;flex:1 1 210px">`;
    tb.innerHTML = topicChips + searchHtml;

    if (isN5) {
      tb.querySelectorAll('[data-topic]').forEach((b) => b.addEventListener('click', () => { state.topic = b.dataset.topic; renderLevel(lvlKey); }));
    }
    const inp = document.getElementById('kt-search-input');
    if (inp) {
      inp.addEventListener('input', (e) => {
        state.search = e.target.value;
        state.limit = 60;
        renderLevelCards(lvlKey, dataset);
      });
    }
    renderLevelCards(lvlKey, dataset);
  }

  function renderLevelCards(lvlKey, dataset) {
    const lang = getLang();
    const isN5 = lvlKey === 'n5' && Array.isArray(dataset.topics);
    const q = state.search.trim().toLowerCase();
    const filtered = dataset.kanji.filter((k) => {
      if (isN5 && state.topic !== 'all' && k.topic !== state.topic) return false;
      if (!q) return true;
      return (
        (k.char && k.char.includes(q)) ||
        (k.on && k.on.toLowerCase().includes(q)) ||
        (k.kun && k.kun.toLowerCase().includes(q)) ||
        (k.en && k.en.toLowerCase().includes(q)) ||
        (k.bn && k.bn.toLowerCase().includes(q))
      );
    });

    const visible = filtered.slice(0, state.limit);
    const root = document.getElementById('kt-content');
    const summary = `<p class="kt-sub" style="margin-bottom:0.75rem">${lang === 'bn' ? `মোট ${filtered.length}টি কাঞ্জি (দেখানো হচ্ছে ${visible.length}টি)` : `Showing ${visible.length} of ${filtered.length} kanji`}</p>`;
    const cards = visible.map((k) => {
      const done = Boolean(state.progress.mastered[k.id]);
      return `
        <article class="kt-card${done ? ' is-mastered' : ''}">
          <div class="kt-card-top"><span class="kt-char">${esc(k.char)}</span><span class="kt-badge">${k.strokes} ${lang === 'bn' ? 'স্ট্রোক' : 'str'}</span></div>
          <div class="kt-title">${esc(lang === 'bn' ? k.bn : k.en)}</div>
          <div class="kt-sub">On: ${esc(k.on)} · Kun: ${esc(k.kun)}</div>
          <p class="kt-note">${esc(lang === 'bn' ? k.mnem_bn : k.mnem_en)}</p>
          ${k.compounds ? `<p class="kt-note"><strong>${esc(k.compounds)}</strong></p>` : ''}
          <div class="kt-actions">
            <button type="button" class="kt-btn" data-speak="${esc(k.char)}" aria-label="Listen">${SPK_ICON}</button>
            <button type="button" class="kt-btn" data-practice="${esc(k.char)}">${PEN_ICON}${lang === 'bn' ? 'লিখুন' : 'Draw'}</button>
            <button type="button" class="kt-btn${done ? ' kt-btn-done' : ''}" data-master="${esc(k.id)}">${done ? (lang === 'bn' ? '✓ আয়ত্ত' : '✓ Done') : (lang === 'bn' ? 'আয়ত্ত' : 'Master')}</button>
          </div>
        </article>`;
    }).join('');
    const moreBtn = filtered.length > visible.length
      ? `<div style="text-align:center;margin-top:1rem"><button type="button" class="kt-btn kt-btn-primary" id="kt-load-more">${lang === 'bn' ? `আরও দেখুন (+${Math.min(60, filtered.length - visible.length)})` : `Load more (+${Math.min(60, filtered.length - visible.length)})`}</button></div>`
      : '';

    root.innerHTML = `${summary}<div class="kt-grid">${cards}</div>${moreBtn}`;
    bindCardActions(root);
    const lm = document.getElementById('kt-load-more');
    if (lm) lm.addEventListener('click', () => { state.limit += 60; renderLevelCards(lvlKey, dataset); });
  }

  function bindCardActions(root) {
    root.querySelectorAll('[data-master]').forEach((b) => b.addEventListener('click', () => toggleMaster(b.dataset.master)));
    root.querySelectorAll('[data-practice]').forEach((b) => b.addEventListener('click', () => openInCanvas(b.dataset.practice)));
    root.querySelectorAll('[data-speak]').forEach((b) => b.addEventListener('click', () => speakJa(b.dataset.speak)));
  }

  async function loadGhost(ch) {
    const ghost = document.getElementById('kt-pad-ghost');
    if (!ghost) return;
    const hex = ch.codePointAt(0).toString(16).padStart(5, '0');
    try {
      const res = await fetch(`assets/kanji/${hex}.svg`);
      if (res.ok) {
        const txt = await res.text();
        if (txt.includes('<svg')) { ghost.innerHTML = txt; return; }
      }
    } catch (_) {}
    ghost.textContent = ch;
  }

  function renderCanvas() {
    const lang = getLang();
    const tb = document.getElementById('kt-toolbar');
    tb.hidden = false;
    const n5Picks = state.levels.n5 ? state.levels.n5.kanji.slice(0, 15).map((k) => k.char) : ['日'];
    const picks = n5Picks.includes(state.canvasChar) ? n5Picks : [state.canvasChar, ...n5Picks];
    tb.innerHTML = picks.map((ch) =>
      `<button type="button" class="kt-chip${state.canvasChar === ch ? ' is-active' : ''}" data-pick="${esc(ch)}">${esc(ch)}</button>`
    ).join('');
    tb.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => openInCanvas(b.dataset.pick)));

    const match = allKanji().find((k) => k.char === state.canvasChar);
    const targetStrokes = match ? match.strokes : '?';
    document.getElementById('kt-content').innerHTML = `
      <div class="kt-canvas-wrap">
        <div class="kt-card-top">
          <div>
            <div class="kt-title">${esc(state.canvasChar)} ${match ? '— ' + esc(lang === 'bn' ? match.bn : match.en) : ''}</div>
            <div class="kt-sub" id="kt-stroke-counter">${lang === 'bn' ? 'স্ট্রোক' : 'Strokes'}: ${state.paths.length} / ${targetStrokes}</div>
          </div>
          <button type="button" class="kt-btn" id="kt-canvas-speak" aria-label="Listen">${SPK_ICON}</button>
        </div>
        <div class="kt-pad-stage">
          <div class="kt-pad-grid"></div>
          <div id="kt-pad-ghost" class="kt-pad-ghost${state.showGuide ? '' : ' is-hidden'}">${esc(state.canvasChar)}</div>
          <canvas id="kt-canvas" width="320" height="320" aria-label="Kanji writing canvas"></canvas>
        </div>
        <div class="kt-actions">
          <button type="button" class="kt-btn" id="kt-undo">${lang === 'bn' ? 'পূর্বাবস্থা' : 'Undo'}</button>
          <button type="button" class="kt-btn" id="kt-clear">${lang === 'bn' ? 'মুছুন' : 'Clear'}</button>
          <button type="button" class="kt-btn" id="kt-guide">${state.showGuide ? (lang === 'bn' ? 'গাইড লুকান' : 'Hide Guide') : (lang === 'bn' ? 'গাইড দেখান' : 'Show Guide')}</button>
          ${match ? `<button type="button" class="kt-btn kt-btn-primary" id="kt-canvas-master">${state.progress.mastered[match.id] ? '✓' : (lang === 'bn' ? 'আয়ত্ত' : 'Master')}</button>` : ''}
        </div>
      </div>`;

    loadGhost(state.canvasChar);
    setupCanvas(targetStrokes, match);
  }

  function setupCanvas(targetStrokes, match) {
    const canvas = document.getElementById('kt-canvas');
    const ctx = canvas.getContext('2d');
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || 'currentColor';
    let drawing = false;
    let current = [];

    const redraw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      state.paths.forEach((pts) => {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.stroke();
      });
      const ctr = document.getElementById('kt-stroke-counter');
      if (ctr) ctr.textContent = `${getLang() === 'bn' ? 'স্ট্রোক' : 'Strokes'}: ${state.paths.length} / ${targetStrokes}`;
    };

    const pt = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    };

    canvas.addEventListener('pointerdown', (e) => { drawing = true; canvas.setPointerCapture(e.pointerId); current = [pt(e)]; state.paths.push(current); redraw(); });
    canvas.addEventListener('pointermove', (e) => { if (!drawing) return; current.push(pt(e)); redraw(); });
    const end = () => { if (!drawing) return; drawing = false; if (current.length < 2) state.paths.pop(); redraw(); };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    document.getElementById('kt-undo').addEventListener('click', () => { state.paths.pop(); redraw(); });
    document.getElementById('kt-clear').addEventListener('click', () => { state.paths = []; redraw(); });
    document.getElementById('kt-guide').addEventListener('click', () => { state.showGuide = !state.showGuide; renderCanvas(); });
    document.getElementById('kt-canvas-speak').addEventListener('click', () => speakJa(state.canvasChar));
    if (match) {
      document.getElementById('kt-canvas-master').addEventListener('click', () => toggleMaster(match.id));
    }
    redraw();
  }

  function render() {
    if (!state.strokesData) return;
    if (state.tab === 'strokes') renderStrokes();
    else if (state.tab === 'radicals') renderRadicals();
    else if (state.levels[state.tab] !== undefined) renderLevel(state.tab);
    else renderCanvas();
  }

  async function init() {
    loadProgress();
    document.querySelectorAll('.kt-tab').forEach((b) => {
      b.addEventListener('click', () => {
        state.tab = b.dataset.tab;
        state.search = '';
        state.limit = 60;
        document.querySelectorAll('.kt-tab').forEach((t) => {
          const on = t === b;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', String(on));
        });
        render();
      });
    });

    const safeJson = (u) => fetch(u).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const [s, r, n5, n4, n3, n2, n1] = await Promise.all([
      safeJson('data/kanji/strokes.json'),
      safeJson('data/kanji/radicals-60.json'),
      safeJson('data/kanji/beginners-n5.json'),
      safeJson('data/kanji/n4.json'),
      safeJson('data/kanji/n3.json'),
      safeJson('data/kanji/n2.json'),
      safeJson('data/kanji/n1.json')
    ]);
    state.strokesData = s;
    state.radicalsData = r;
    state.levels = { n5, n4, n3, n2, n1 };

    const toBnDigits = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
    const lang = getLang();
    [['n4', n4], ['n3', n3], ['n2', n2], ['n1', n1]].forEach(([lvl, d]) => {
      const btn = document.getElementById(`kt-tab-${lvl}`);
      if (btn && d && d.total) {
        const up = lvl.toUpperCase();
        const enLbl = `${up} (${d.total})`;
        const bnLbl = `${up} (${toBnDigits(d.total)})`;
        btn.setAttribute('data-en', enLbl);
        btn.setAttribute('data-bn', bnLbl);
        btn.textContent = lang === 'bn' ? bnLbl : enLbl;
      }
    });

    updatePill();
    render();
    window.addEventListener('languageChanged', render);
    window.addEventListener('storage:updated', () => { loadProgress(); updatePill(); render(); });
    window.addEventListener('sync:completed', () => { loadProgress(); updatePill(); render(); });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
