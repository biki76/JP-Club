/* Phase 0 — EN | বাং toggle. Swaps data-en / data-bn on every leaf and syncs UI lang keys. */
(function () {
  'use strict';

  var LANG_KEY = 'nihongo_lang';
  var UI_LANG_KEY = 'nihongo_ui_lang';

  function get() {
    try {
      var ui = localStorage.getItem(UI_LANG_KEY);
      if (ui === 'bn') return 'bn';
      if (ui && ui !== 'bn') return 'en';
      return localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function apply(lang) {
    var l = lang === 'bn' ? 'bn' : 'en';
    var ui = '';
    try { ui = localStorage.getItem(UI_LANG_KEY) || ''; } catch (e) {}
    if (!ui || ui === 'en' || ui === 'bn') {
      document.documentElement.setAttribute('lang', l);
      document.documentElement.setAttribute('data-ui-lang', l);
    }

    document.querySelectorAll('[data-en]').forEach(function (el) {
      var v = el.getAttribute(l === 'bn' ? 'data-bn' : 'data-en');
      if (v != null) el.textContent = v;
    });
    document.querySelectorAll('[data-aria-label-en]').forEach(function (el) {
      var v = el.getAttribute(l === 'bn' ? 'data-aria-label-bn' : 'data-aria-label-en');
      if (v != null) el.setAttribute('aria-label', v);
    });
    document.querySelectorAll('[data-placeholder-en]').forEach(function (el) {
      var v = el.getAttribute(l === 'bn' ? 'data-placeholder-bn' : 'data-placeholder-en');
      if (v != null) el.setAttribute('placeholder', v);
    });

    document.querySelectorAll('[data-lang-btn]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === l));
    });

    document.dispatchEvent(new CustomEvent('shell:langchange', { detail: { lang: l } }));
    window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: l } }));
  }

  function set(lang) {
    var l = lang === 'bn' ? 'bn' : 'en';
    try {
      localStorage.setItem(LANG_KEY, l);
      localStorage.setItem(UI_LANG_KEY, l);
    } catch (e) {}
    apply(l);
  }

  window.I18n = { get: get, set: set, apply: apply };

  apply(get());

  window.addEventListener('storage', function (e) {
    if (e.key === LANG_KEY || e.key === UI_LANG_KEY) apply(get());
  });
})();
