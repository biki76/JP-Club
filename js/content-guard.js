/* Client-side deterrent for selection, context menu, copy/save shortcuts, and focus blur. */
(function () {
  'use strict';

  var TOAST_ID = 'jpclub-guard-toast';
  var toastTimer = null;

  function isBn() {
    var lang = (document.documentElement.lang ||
      document.documentElement.getAttribute('data-lang') ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') || 'en').toLowerCase();
    return lang.indexOf('bn') === 0;
  }

  function showNotice() {
    var text = isBn()
      ? 'কপি, ইন্সপেক্ট এবং স্ক্রিন ক্যাপচার সীমাবদ্ধ।'
      : 'Copying, inspection, and capture deterrents are active.';
    var el = document.getElementById(TOAST_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = TOAST_ID;
      el.className = 'jpclub-guard-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, 1800);
  }

  function isEditableTarget(target) {
    if (!target || !target.closest) return false;
    return Boolean(target.closest('input, textarea, [contenteditable="true"], .allow-select'));
  }

  function setCaptureBlur(active) {
    document.documentElement.classList.toggle('jpclub-capture-blur', Boolean(active));
  }

  function init() {
    if (!document.body) return;
    document.body.classList.add('jpclub-guarded');

    document.addEventListener('contextmenu', function (e) {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showNotice();
    }, true);

    ['copy', 'cut', 'dragstart'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        showNotice();
      }, true);
    });

    document.addEventListener('keydown', function (e) {
      var key = (e.key || '').toLowerCase();
      var ctrlOrMeta = e.ctrlKey || e.metaKey;
      var blocked =
        key === 'f12' ||
        key === 'printscreen' ||
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (ctrlOrMeta && (key === 'u' || key === 's' || key === 'p'));

      if (blocked) {
        e.preventDefault();
        setCaptureBlur(true);
        showNotice();
        setTimeout(function () { setCaptureBlur(false); }, 1200);
      }
    }, true);

    document.addEventListener('visibilitychange', function () {
      setCaptureBlur(document.hidden);
    });

    window.addEventListener('blur', function () {
      setCaptureBlur(true);
    });

    window.addEventListener('focus', function () {
      setCaptureBlur(false);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
