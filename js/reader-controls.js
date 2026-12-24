// js/reader-controls.js — Zero-overlap inline-docked reader controls
(function () {
  'use strict';

  var PREFS_KEY = 'jpclub_prefs';
  var AUDIO_RATE_KEY = 'nihongo_audio_rate';
  var SPEEDS = [1, 0.85];
  var ICON_CONTROLS =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="4" y1="7" x2="20" y2="7"/>' +
      '<line x1="4" y1="17" x2="20" y2="17"/>' +
      '<circle cx="9" cy="7" r="2.5"/>' +
      '<circle cx="15" cy="17" r="2.5"/>' +
    '</svg>';

  var state = { furigana: true, audioRate: 1, open: false };

  function getLang() {
    var ui = '';
    try {
      ui = localStorage.getItem('nihongo_ui_lang') ||
        localStorage.getItem('nihongo_lang') ||
        localStorage.getItem('jpclub_lang') ||
        localStorage.getItem('ui_lang') || '';
    } catch (e) {}
    var raw = ui ||
      document.documentElement.getAttribute('data-ui-lang') ||
      document.documentElement.getAttribute('data-lang') ||
      document.documentElement.lang ||
      'en';
    return String(raw).toLowerCase().indexOf('bn') === 0 ? 'bn' : 'en';
  }

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (p && typeof p.furigana === 'boolean') state.furigana = p.furigana;
      if (p && SPEEDS.indexOf(Number(p.audioRate)) !== -1) state.audioRate = Number(p.audioRate);
      var r = parseFloat(localStorage.getItem(AUDIO_RATE_KEY));
      if (SPEEDS.indexOf(r) !== -1) state.audioRate = r;
    } catch (e) {}
  }

  function persistPrefs() {
    var payload = { furigana: state.furigana, audioRate: state.audioRate, updatedAt: Date.now() };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(payload));
      localStorage.setItem(AUDIO_RATE_KEY, String(state.audioRate));
    } catch (e) {}
    if (window.AudioEngine && typeof window.AudioEngine.setRate === 'function') {
      window.AudioEngine.setRate(state.audioRate);
    }
    window.dispatchEvent(new CustomEvent('jpclub:prefs-changed', { detail: payload }));
  }

  function setOpen(next) {
    state.open = Boolean(next);
    var toggle = document.getElementById('rc-toggle-btn');
    var panel = document.getElementById('rc-panel');
    if (toggle) toggle.setAttribute('aria-expanded', String(state.open));
    if (panel) panel.hidden = !state.open;
  }

  function applyDOM() {
    document.documentElement.classList.toggle('jp-hide-furigana', !state.furigana);
    var lang = getLang();
    var toggle = document.getElementById('rc-toggle-btn');
    var toggleLabel = document.getElementById('rc-toggle-label');
    var fBtn = document.getElementById('rc-furigana-btn');
    var sBtn = document.getElementById('rc-speed-btn');

    if (toggle) {
      var en = 'Reader controls';
      var bn = '\u09AA\u09BE\u09A0 \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3';
      var label = lang === 'bn' ? bn : en;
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
      var fEn = state.furigana ? 'Furigana: ON' : 'Furigana: OFF';
      var fBn = state.furigana
        ? '\u09AB\u09C1\u09B0\u09BF\u0997\u09BE\u09A8\u09BE: \u099A\u09BE\u09B2\u09C1'
        : '\u09AB\u09C1\u09B0\u09BF\u0997\u09BE\u09A8\u09BE: \u09AC\u09A8\u09CD\u09A7';
      fBtn.setAttribute('aria-pressed', String(state.furigana));
      fBtn.setAttribute('data-en', fEn);
      fBtn.setAttribute('data-bn', fBn);
      fBtn.textContent = lang === 'bn' ? fBn : fEn;
    }

    if (sBtn) {
      var slow = state.audioRate === 0.85;
      var sEn = slow ? 'Audio: 0.85\u00D7' : 'Audio: 1.0\u00D7';
      var sBn = slow
        ? '\u0985\u09A1\u09BF\u0993: \u09E6.\u09EE\u09EB\u00D7'
        : '\u0985\u09A1\u09BF\u0993: \u09E7.\u09E6\u00D7';
      sBtn.setAttribute('aria-pressed', String(slow));
      sBtn.setAttribute('data-en', sEn);
      sBtn.setAttribute('data-bn', sBn);
      sBtn.textContent = lang === 'bn' ? sBn : sEn;
    }
  }

  function toggleFurigana() {
    state.furigana = !state.furigana;
    persistPrefs();
    applyDOM();
  }

  function toggleSpeed() {
    state.audioRate = state.audioRate === 1 ? 0.85 : 1;
    persistPrefs();
    applyDOM();
  }

  function resolveDockTarget() {
    var explicit = document.querySelector('[data-rc-dock]');
    if (explicit) return { host: explicit, inlineTop: false };

    var subRight = document.querySelector(
      '.kn-head-right, .kt-head-right, .rd-head-right, .sh-head-right, .ex-head-right, .op-head-right, .cr-head-right'
    );
    if (subRight) return { host: subRight, inlineTop: false };

    var subHeader = document.querySelector(
      '.kn-header, .kt-header, .rd-header, .sh-header, .ex-header'
    );
    if (subHeader) return { host: subHeader, inlineTop: false };

    var mainEl = document.querySelector('main.shell-main, main');
    if (mainEl) return { host: mainEl, inlineTop: true };

    return { host: document.body, inlineTop: true };
  }

  function mountBar() {
    if (document.getElementById('rc-bar')) return;

    var target = resolveDockTarget();
    var bar = document.createElement('aside');
    bar.id = 'rc-bar';
    bar.className = target.inlineTop ? 'rc-bar is-inline-top' : 'rc-bar is-docked';
    bar.setAttribute('aria-label', 'Reader controls');
    bar.innerHTML =
      '<button type="button" id="rc-toggle-btn" class="rc-toggle" aria-expanded="false" aria-controls="rc-panel">' +
        ICON_CONTROLS +
        '<span class="rc-dot" aria-hidden="true"></span>' +
        '<span id="rc-toggle-label" class="rc-sr-only" data-en="Reader controls" data-bn="\u09AA\u09BE\u09A0 \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3">Reader controls</span>' +
      '</button>' +
      '<div id="rc-panel" class="rc-panel" hidden>' +
        '<button type="button" id="rc-furigana-btn" class="rc-btn" title="Alt+F"></button>' +
        '<button type="button" id="rc-speed-btn" class="rc-btn" title="Alt+S"></button>' +
      '</div>';

    if (target.inlineTop && target.host.firstChild) {
      target.host.insertBefore(bar, target.host.firstChild);
    } else {
      target.host.appendChild(bar);
    }

    document.getElementById('rc-toggle-btn').addEventListener('click', function () {
      setOpen(!state.open);
    });
    document.getElementById('rc-furigana-btn').addEventListener('click', toggleFurigana);
    document.getElementById('rc-speed-btn').addEventListener('click', toggleSpeed);

    document.addEventListener('pointerdown', function (e) {
      if (state.open && !bar.contains(e.target)) setOpen(false);
    });

    applyDOM();
  }

  function bindKeys() {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.open) {
        setOpen(false);
        return;
      }
      var tag = (e.target && e.target.tagName) || '';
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
    document.addEventListener('ui:langchange', applyDOM);
    window.addEventListener('languageChanged', applyDOM);
    window.addEventListener('storage:updated', function () { loadPrefs(); applyDOM(); });
    window.addEventListener('sync:completed', function () { loadPrefs(); applyDOM(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.JPClubReaderControls = {
    toggleFurigana: toggleFurigana,
    toggleSpeed: toggleSpeed,
    setOpen: setOpen,
    getPrefs: function () { return { furigana: state.furigana, audioRate: state.audioRate, open: state.open }; }
  };
})();
