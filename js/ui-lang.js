// js/ui-lang.js — Live no-reload switcher, SVG icon guard, RTL BiDi isolation & Japanese notranslate protection
(function () {
  'use strict';

  var LANGS = [
    { c: 'en',  b: 'EN',  n: 'English',                              html: 'en' },
    { c: 'bn',  b: 'BN',  n: '\u09AC\u09BE\u0982\u09B2\u09BE',       html: 'bn' },
    { c: 'vi',  b: 'VI',  n: 'Ti\u1EBFng Vi\u1EC7t',                 html: 'vi' },
    { c: 'zh',  b: 'ZH',  n: '\u4E2D\u6587',                         html: 'zh-Hans' },
    { c: 'id',  b: 'ID',  n: 'Bahasa Indonesia',                     html: 'id' },
    { c: 'ko',  b: 'KO',  n: '\uD55C\uAD6D\uC5B4',                   html: 'ko' },
    { c: 'fil', b: 'FIL', n: 'Filipino',                             html: 'fil' },
    { c: 'ne',  b: 'NE',  n: '\u0928\u0947\u092A\u093E\u0932\u0940', html: 'ne' },
    { c: 'hi',  b: 'HI',  n: '\u0939\u093F\u0928\u094D\u0926\u0940', html: 'hi' },
    { c: 'ur',  b: 'UR',  n: '\u0627\u0631\u062F\u0648',             html: 'ur' }
  ];

  var EN_OVERRIDES = {
    'Japanese for Bengali speakers': 'Bilingual Japanese \u00B7 JLPT N5\u2013N1'
  };

  var JP_CHAR_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/;
  var RTL_SCRIPT_RE = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/;
  var LATIN_RE = /[A-Za-z]/;
  var OLD_BN_LABEL = '\u09AC\u09BE\u0982';

  var ICON_GLOBE =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>' +
    '</svg>';

  var ICON_CHEVRON =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="6 9 12 15 18 9"/>' +
    '</svg>';

  var ICON_CHECK =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="20 6 9 17 4 12"/>' +
    '</svg>';

  var ICON_CLOSE =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="18" y1="6" x2="6" y2="18"/>' +
      '<line x1="6" y1="6" x2="18" y2="18"/>' +
    '</svg>';

  var dictCache = Object.create(null);
  var cur = current();
  var dict = Object.create(null);
  var menu = null;
  var scrim = null;
  var btn = null;
  var isApplying = false;

  function byCode(c) {
    for (var i = 0; i < LANGS.length; i++) {
      if (LANGS[i].c === c) return LANGS[i];
    }
    return LANGS[0];
  }

  function current() {
    try {
      var l = localStorage.getItem('nihongo_ui_lang');
      if (l && byCode(l).c === l) return l;
      return localStorage.getItem('nihongo_lang') === 'bn' ? 'bn' : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function norm(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function protectJapaneseAndBidi() {
    var rtl = cur === 'ur';
    if (!rtl) {
      document.querySelectorAll('[data-bidi-auto]').forEach(function (el) {
        el.removeAttribute('data-bidi-auto');
        if (el.getAttribute('dir') === 'ltr') el.removeAttribute('dir');
      });
    }

    var candidates = document.querySelectorAll(
      'p, span, div, h1, h2, h3, h4, li, td, th, dd, dt, button, a, ruby'
    );
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (el.children.length > 0 && el.tagName !== 'RUBY') continue;
      var txt = norm(el.textContent);
      if (!txt) continue;

      if (JP_CHAR_RE.test(txt)) {
        if (el.getAttribute('translate') !== 'no') {
          el.setAttribute('translate', 'no');
          el.classList.add('notranslate');
        }
        if (rtl) {
          el.setAttribute('dir', 'ltr');
          el.setAttribute('data-bidi-auto', 'ltr');
          if (!el.getAttribute('lang')) el.setAttribute('lang', 'ja');
        }
      } else if (rtl && LATIN_RE.test(txt) && !RTL_SCRIPT_RE.test(txt)) {
        el.setAttribute('dir', 'ltr');
        el.setAttribute('data-bidi-auto', 'ltr');
      } else if (rtl && el.getAttribute('data-bidi-auto')) {
        el.removeAttribute('data-bidi-auto');
        el.removeAttribute('dir');
      }
    }
  }

  function translate() {
    if (isApplying) return;
    isApplying = true;
    try {
      var d = document.documentElement;
      var L = byCode(cur);
      if (d.lang !== L.html) d.setAttribute('lang', L.html);
      d.setAttribute('data-ui-lang', cur);
      if (cur === 'ur') d.setAttribute('dir', 'rtl');
      else d.removeAttribute('dir');

      if (cur !== 'bn') {
        document.querySelectorAll('[data-en]').forEach(function (el) {
          /* Never overwrite textContent of icon buttons (prevents SVG destruction in HI/NE/FIL) */
          if (el.querySelector('svg') || el.hasAttribute('data-theme-toggle') || el.hasAttribute('data-furigana-toggle')) {
            return;
          }
          var key = norm(el.getAttribute('data-en'));
          var t = dict[key];
          if (t && el.textContent !== t) el.textContent = t;
        });
        document.querySelectorAll('[data-placeholder-en]').forEach(function (el) {
          var key = norm(el.getAttribute('data-placeholder-en'));
          var t = dict[key];
          if (t && el.getAttribute('placeholder') !== t) el.setAttribute('placeholder', t);
        });
        document.querySelectorAll('[data-aria-label-en]').forEach(function (el) {
          var key = norm(el.getAttribute('data-aria-label-en'));
          var t = dict[key];
          if (t && el.getAttribute('aria-label') !== t) el.setAttribute('aria-label', t);
        });
      }

      protectJapaneseAndBidi();
    } finally {
      isApplying = false;
    }
  }

  function loadDict(code) {
    if (code === 'bn') return Promise.resolve(Object.create(null));
    if (code === 'en') {
      var enMap = Object.create(null);
      Object.keys(EN_OVERRIDES).forEach(function (k) { enMap[norm(k)] = EN_OVERRIDES[k]; });
      return Promise.resolve(enMap);
    }
    if (dictCache[code]) return Promise.resolve(dictCache[code]);
    return fetch('content/i18n/' + code + '.json')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) {
        var out = Object.create(null);
        var s = (j && j.strings) || {};
        Object.keys(s).forEach(function (k) { out[norm(k)] = s[k]; });
        dictCache[code] = out;
        return out;
      })
      .catch(function () { return Object.create(null); });
  }

  function updateSwitcherUI() {
    var L = byCode(cur);
    if (btn) {
      btn.setAttribute('aria-label', 'Language: ' + L.n);
      var codeEl = btn.querySelector('.ul-code');
      if (codeEl) codeEl.textContent = L.b;
    }
    if (menu) {
      menu.querySelectorAll('.ul-item').forEach(function (item) {
        var code = item.getAttribute('data-lang-code');
        var active = code === cur;
        item.setAttribute('aria-checked', active ? 'true' : 'false');
        var tick = item.querySelector('.ul-tick');
        if (active && !tick) {
          var span = document.createElement('span');
          span.className = 'ul-tick';
          span.setAttribute('aria-hidden', 'true');
          span.innerHTML = ICON_CHECK;
          item.appendChild(span);
        } else if (!active && tick) {
          tick.remove();
        }
      });
    }
  }

  function setLang(c) {
    var next = byCode(c).c;
    cur = next;
    try {
      localStorage.setItem('nihongo_ui_lang', next);
      localStorage.setItem('nihongo_lang', next === 'bn' ? 'bn' : 'en');
    } catch (e) {}

    closeMenu(true);
    updateSwitcherUI();

    return loadDict(next).then(function (loaded) {
      dict = loaded;
      var base = next === 'bn' ? 'bn' : 'en';
      if (window.I18n && typeof window.I18n.apply === 'function') {
        window.I18n.apply(base);
      }
      translate();
      document.dispatchEvent(new CustomEvent('ui:langchange', { detail: { lang: next } }));
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: base, uiLang: next } }));
    });
  }

  function closeMenu(focus) {
    if (!menu) return;
    menu.hidden = true;
    if (scrim) scrim.hidden = true;
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      if (focus) btn.focus();
    }
  }

  function openMenu() {
    if (!menu || !btn) return;
    var isMobile = window.innerWidth < 600;
    menu.hidden = false;
    if (scrim) scrim.hidden = !isMobile;
    btn.setAttribute('aria-expanded', 'true');

    if (!isMobile) {
      var r = btn.getBoundingClientRect();
      var w = Math.min(280, window.innerWidth - 16);
      menu.style.width = w + 'px';
      menu.style.top = Math.round(r.bottom + 8) + 'px';
      var left = cur === 'ur' ? r.right - w : r.left;
      menu.style.left = Math.max(8, Math.min(left, window.innerWidth - w - 8)) + 'px';
    } else {
      menu.style.width = '';
      menu.style.top = '';
      menu.style.left = '';
    }

    var sel = menu.querySelector('[aria-checked="true"]');
    if (sel) sel.focus();
  }

  function build() {
    if (document.querySelector('.ul-btn')) return;
    var header = document.querySelector('[data-shell-header]');
    if (!header) return;

    var L = byCode(cur);
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ul-btn';
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Language: ' + L.n);
    btn.innerHTML =
      ICON_GLOBE +
      '<span class="ul-code">' + L.b + '</span>' +
      '<span class="ul-caret" aria-hidden="true">' + ICON_CHEVRON + '</span>';

    scrim = document.createElement('div');
    scrim.className = 'ul-scrim';
    scrim.hidden = true;
    scrim.addEventListener('click', function () { closeMenu(true); });

    menu = document.createElement('div');
    menu.className = 'ul-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Language');

    var handle = document.createElement('div');
    handle.className = 'ul-sheet-handle';
    handle.setAttribute('aria-hidden', 'true');
    menu.appendChild(handle);

    var head = document.createElement('div');
    head.className = 'ul-sheet-head';
    head.innerHTML =
      '<h2 class="ul-sheet-title" data-en="Language" data-bn="\u09AD\u09BE\u09B7\u09BE">' +
        (cur === 'bn' ? '\u09AD\u09BE\u09B7\u09BE' : 'Language') +
      '</h2>' +
      '<button type="button" class="ul-sheet-close" aria-label="Close language menu">' + ICON_CLOSE + '</button>';
    head.querySelector('.ul-sheet-close').addEventListener('click', function () { closeMenu(true); });
    menu.appendChild(head);

    LANGS.forEach(function (x) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'ul-item';
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('data-lang-code', x.c);
      item.setAttribute('aria-checked', x.c === cur ? 'true' : 'false');
      item.setAttribute('lang', x.html);
      item.innerHTML =
        '<span class="ul-badge">' + x.b + '</span>' +
        '<span class="ul-name">' + x.n + '</span>' +
        (x.c === cur ? '<span class="ul-tick" aria-hidden="true">' + ICON_CHECK + '</span>' : '');
      item.addEventListener('click', function () {
        if (x.c === cur) closeMenu(true);
        else setLang(x.c);
      });
      menu.appendChild(item);
    });

    var old = null;
    header.querySelectorAll('button').forEach(function (b) {
      if (!old && b.textContent.trim() === OLD_BN_LABEL && b.parentNode) old = b.parentNode;
    });
    if (old) {
      old.style.display = 'none';
      old.parentNode.insertBefore(btn, old);
    } else {
      header.appendChild(btn);
    }

    document.body.appendChild(scrim);
    document.body.appendChild(menu);

    btn.addEventListener('click', function () {
      if (menu.hidden) openMenu();
      else closeMenu(false);
    });

    menu.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('.ul-item'));
      var k = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
    });

    document.addEventListener('click', function (e) {
      if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) closeMenu(false);
    });
    window.addEventListener('resize', function () { closeMenu(false); });
  }

  function start() {
    build();
    translate();
    var timer = null;
    var observer = new MutationObserver(function () {
      if (isApplying) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        build();
        translate();
      }, 80);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  loadDict(cur).then(function (loaded) {
    dict = loaded;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  });

  window.UILang = {
    get: current,
    set: setLang,
    apply: translate
  };
})();
