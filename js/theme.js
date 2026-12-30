/* Universal light/dark theme + furigana toggles (icon-safe ARIA + Brave/Chrome Auto-Dark opt-out in Light mode) */
(function () {
  'use strict';

  var THEME_KEY = 'nihongo_theme';
  var FURI_KEY = 'nihongo_furigana';
  var ACCENT_KEY = 'nihongo_accent';
  var ACCENTS = ['indigo', 'emerald', 'crimson', 'amber', 'teal', 'violet'];
  var root = document.documentElement;

  function get(k, fb) { try { return localStorage.getItem(k) || fb; } catch (e) { return fb; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var currentAccent = normalizeAccent(get(ACCENT_KEY, 'indigo'));

  function isBn() {
    var l = get('nihongo_ui_lang', '') || get('nihongo_lang', '') || root.lang || 'en';
    return String(l).toLowerCase().indexOf('bn') === 0;
  }

  function resolveInitialTheme() {
    var saved = get(THEME_KEY, '');
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  }

  function syncColorSchemeMeta(mode) {
    var val = mode === 'dark' ? 'dark' : 'only light';
    root.style.colorScheme = val;
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (!meta && document.head) {
      meta = document.createElement('meta');
      meta.name = 'color-scheme';
      document.head.appendChild(meta);
    }
    if (meta) meta.setAttribute('content', val);
  }

  function applyTheme(t) {
    var mode = t === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', mode);
    syncColorSchemeMeta(mode);
    window.dispatchEvent(new CustomEvent('theme:change', { detail: { theme: mode } }));
  }

  function applyFurigana(f) {
    root.setAttribute('data-furigana', f === 'off' ? 'off' : 'on');
  }

  function normalizeAccent(a) {
    return ACCENTS.indexOf(a) !== -1 ? a : 'indigo';
  }

  function applyAccent(a) {
    currentAccent = normalizeAccent(a);
    root.setAttribute('data-accent', currentAccent);
    window.dispatchEvent(new CustomEvent('theme:accent', { detail: { accent: currentAccent } }));
  }

  window.Theme = {
    get: function () { return resolveInitialTheme(); },
    set: function (t) { set(THEME_KEY, t === 'dark' ? 'dark' : 'light'); applyTheme(t); syncButtons(); },
    toggle: function () { window.Theme.set(window.Theme.get() === 'dark' ? 'light' : 'dark'); },
    getFurigana: function () { return get(FURI_KEY, 'on'); },
    setFurigana: function (f) { set(FURI_KEY, f === 'off' ? 'off' : 'on'); applyFurigana(f); syncButtons(); },
    toggleFurigana: function () { window.Theme.setFurigana(window.Theme.getFurigana() === 'on' ? 'off' : 'on'); },
    ACCENTS: ACCENTS,
    getAccent: function () { return currentAccent; },
    setAccent: function (a) { var acc = normalizeAccent(a); set(ACCENT_KEY, acc); applyAccent(acc); syncButtons(); }
  };

  function syncButtons() {
    var dark = window.Theme.get() === 'dark';
    var en = dark ? 'Switch to light mode' : 'Switch to dark mode';
    var bn = dark ? '\u09B2\u09BE\u0987\u099F \u09AE\u09CB\u09A1\u09C7 \u09AF\u09BE\u09A8' : '\u09A1\u09BE\u09B0\u09CD\u0995 \u09AE\u09CB\u09A1\u09C7 \u09AF\u09BE\u09A8';
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.removeAttribute('data-en');
      b.removeAttribute('data-bn');
      b.setAttribute('aria-pressed', String(dark));
      b.setAttribute('data-aria-label-en', en);
      b.setAttribute('data-aria-label-bn', bn);
      b.setAttribute('aria-label', isBn() ? bn : en);
    });
    var curAccent = window.Theme.getAccent();
    document.querySelectorAll('[data-accent-choice]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-accent-choice') === curAccent));
    });
    var furiOn = window.Theme.getFurigana() === 'on';
    document.querySelectorAll('[data-furigana-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(furiOn));
    });
  }

  applyTheme(resolveInitialTheme());
  applyFurigana(get(FURI_KEY, 'on'));
  applyAccent(currentAccent);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      syncColorSchemeMeta(window.Theme.get());
      syncButtons();
    });
  } else {
    syncButtons();
  }

  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) { applyTheme(e.newValue || resolveInitialTheme()); syncButtons(); }
    if (e.key === FURI_KEY) { applyFurigana(e.newValue || 'on'); syncButtons(); }
    if (e.key === ACCENT_KEY) { applyAccent(e.newValue || 'indigo'); syncButtons(); }
  });
  window.addEventListener('languageChanged', syncButtons);
  document.addEventListener('ui:langchange', syncButtons);
})();
