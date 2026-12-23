// js/study-btn.js
(function () {
  'use strict';

  var STUDY_BN = '\u09AA\u09A1\u09BC\u09C1\u09A8';
  var ARIA_BN = '\u09AA\u09A1\u09BC\u09C1\u09A8: \u09AB\u09CD\u09B2\u09CD\u09AF\u09BE\u09B6\u0995\u09BE\u09B0\u09CD\u09A1';

  /* Distinct layered flashcards icon (replaces duplicate refresh arrow) */
  var STUDY_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="6" width="14" height="14" rx="2.5"/>' +
      '<path d="M7 6V4.5A2.5 2.5 0 0 1 9.5 2h9A2.5 2.5 0 0 1 21 4.5v11a2.5 2.5 0 0 1-2.5 2.5H17"/>' +
      '<line x1="7" y1="11" x2="13" y2="11"/>' +
      '<line x1="7" y1="15" x2="11" y2="15"/>' +
    '</svg>';

  function isBn() {
    var lang = '';
    try {
      lang = localStorage.getItem('nihongo_ui_lang') || localStorage.getItem('nihongo_lang') || '';
    } catch (e) {}
    return (lang || document.documentElement.lang || '').indexOf('bn') === 0;
  }

  function apply() {
    var bn = isBn();
    document.querySelectorAll('[data-shell-bottomnav] a[href^="flashcards.html"]').forEach(function (a) {
      a.classList.add('is-study');

      var existingSvg = a.querySelector('svg');
      if (existingSvg && !existingSvg.getAttribute('data-study-icon')) {
        var wrap = document.createElement('span');
        wrap.innerHTML = STUDY_ICON_SVG;
        var nextSvg = wrap.firstChild;
        nextSvg.setAttribute('data-study-icon', '1');
        existingSvg.replaceWith(nextSvg);
      }

      var leaves = a.querySelectorAll('[data-en]');
      var el = leaves.length ? leaves[leaves.length - 1] : null;
      if (el) {
        if (el.getAttribute('data-en') !== 'Study') {
          el.setAttribute('data-en', 'Study');
          el.setAttribute('data-bn', STUDY_BN);
        }
        if (bn || document.documentElement.getAttribute('data-ui-lang') === 'en' || !document.documentElement.getAttribute('data-ui-lang')) {
          el.textContent = bn ? STUDY_BN : 'Study';
        }
      }

      a.setAttribute('aria-label', bn ? ARIA_BN : 'Study: flashcards');
    });
  }

  apply();
  document.addEventListener('ui:langchange', apply);
  window.addEventListener('languageChanged', apply);

  var t = null;
  new MutationObserver(function () {
    clearTimeout(t);
    t = setTimeout(apply, 60);
  }).observe(document.body, { childList: true, subtree: true });
})();
