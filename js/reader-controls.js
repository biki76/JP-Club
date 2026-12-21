(function () {
  'use strict';
  const PREFS_KEY = 'jpclub_prefs';
  const AUDIO_RATE_KEY = 'nihongo_audio_rate';
  const SPEEDS = [1, 0.85];
  const ICON_CONTROLS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>';
  const state = { furigana: true, audioRate: 1, open: false };

  const getLang = () =>
    (document.documentElement.getAttribute('data-lang') ||
      document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') ||
      'en').toLowerCase().startsWith('bn') ? 'bn' : 'en';

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (p && typeof p.furigana === 'boolean') state.furigana = p.furigana;
      if (p && SPEEDS.includes(Number(p.audioRate))) state.audioRate = Number(p.audioRate);
      const r = parseFloat(localStorage.getItem(AUDIO_RATE_KEY));
      if (SPEEDS.includes(r)) state.audioRate = r;
    } catch (_) {}
  }

  function persistPrefs() {
    const payload = { furigana: state.furigana, audioRate: state.audioRate, updatedAt: Date.now() };
    localStorage.setItem(PREFS_KEY, JSON.stringify(payload));
    localStorage.setItem(AUDIO_RATE_KEY, String(state.audioRate));
    if (window.AudioEngine && typeof window.AudioEngine.setRate === 'function') {
      window.AudioEngine.setRate(state.audioRate);
    }
    window.dispatchEvent(new CustomEvent('jpclub:prefs-changed', { detail: payload }));
  }

  function setOpen(next) {
    state.open = Boolean(next);
    const toggle = document.getElementById('rc-toggle-btn');
    const panel = document.getElementById('rc-panel');
    if (toggle) toggle.setAttribute('aria-expanded', String(state.open));
    if (panel) panel.hidden = !state.open;
  }

  function applyDOM() {
    document.documentElement.classList.toggle('jp-hide-furigana', !state.furigana);
    const lang = getLang();
    const toggle = document.getElementById('rc-toggle-btn');
    const toggleLabel = document.getElementById('rc-toggle-label');
    const fBtn = document.getElementById('rc-furigana-btn');
    const sBtn = document.getElementById('rc-speed-btn');

    if (toggle) {
      const en = 'Reader controls';
      const bn = 'পাঠ নিয়ন্ত্রণ';
      const label = lang === 'bn' ? bn : en;
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('title', label);
      toggle.classList.toggle('has-custom', !state.furigana || state.audioRate === 0.85);
      if (toggleLabel) {
        toggleLabel.setAttribute('data-en', en);
        toggleLabel.setAttribute('data-bn', bn);
        toggleLabel.textContent = label;
      }
    }
    if (fBtn) {
      const en = state.furigana ? 'Furigana: ON' : 'Furigana: OFF';
      const bn = state.furigana ? 'ফুরিগানা: চালু' : 'ফুরিগানা: বন্ধ';
      fBtn.setAttribute('aria-pressed', String(state.furigana));
      fBtn.setAttribute('data-en', en);
      fBtn.setAttribute('data-bn', bn);
      fBtn.textContent = lang === 'bn' ? bn : en;
    }
    if (sBtn) {
      const slow = state.audioRate === 0.85;
      const en = slow ? 'Audio: 0.85×' : 'Audio: 1.0×';
      const bn = slow ? 'অডিও: ০.৮৫×' : 'অডিও: ১.০×';
      sBtn.setAttribute('aria-pressed', String(slow));
      sBtn.setAttribute('data-en', en);
      sBtn.setAttribute('data-bn', bn);
      sBtn.textContent = lang === 'bn' ? bn : en;
    }
  }

  function toggleFurigana() { state.furigana = !state.furigana; persistPrefs(); applyDOM(); }
  function toggleSpeed() { state.audioRate = state.audioRate === 1 ? 0.85 : 1; persistPrefs(); applyDOM(); }

  function mountBar() {
    if (document.getElementById('rc-bar')) return;
    document.body.classList.add('has-rc-bar');

    const bar = document.createElement('aside');
    bar.id = 'rc-bar';
    bar.className = 'rc-bar';
    bar.setAttribute('aria-label', 'Reader controls');
    bar.innerHTML =
      '<div id="rc-panel" class="rc-panel" hidden>' +
        '<button type="button" id="rc-furigana-btn" class="rc-btn" title="Alt+F"></button>' +
        '<button type="button" id="rc-speed-btn" class="rc-btn" title="Alt+S"></button>' +
      '</div>' +
      '<button type="button" id="rc-toggle-btn" class="rc-toggle" aria-expanded="false" aria-controls="rc-panel">' +
        ICON_CONTROLS +
        '<span class="rc-dot" aria-hidden="true"></span>' +
        '<span id="rc-toggle-label" class="rc-sr-only" data-en="Reader controls" data-bn="পাঠ নিয়ন্ত্রণ">Reader controls</span>' +
      '</button>';
    document.body.appendChild(bar);

    document.getElementById('rc-toggle-btn').addEventListener('click', () => setOpen(!state.open));
    document.getElementById('rc-furigana-btn').addEventListener('click', toggleFurigana);
    document.getElementById('rc-speed-btn').addEventListener('click', toggleSpeed);

    document.addEventListener('pointerdown', (e) => {
      if (state.open && !bar.contains(e.target)) setOpen(false);
    });

    applyDOM();
  }

  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.open) { setOpen(false); return; }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFurigana(); }
      else if (e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); toggleSpeed(); }
    });
  }

  function init() {
    loadPrefs();
    document.documentElement.classList.toggle('jp-hide-furigana', !state.furigana);
    mountBar();
    bindKeys();
    window.addEventListener('languageChanged', applyDOM);
    window.addEventListener('storage:updated', () => { loadPrefs(); applyDOM(); });
    window.addEventListener('sync:completed', () => { loadPrefs(); applyDOM(); });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.JPClubReaderControls = { toggleFurigana, toggleSpeed, setOpen, getPrefs: () => ({ ...state }) };
})();
