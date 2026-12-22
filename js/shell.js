/* Phase 2 — layout shell. Renders header, sidebar, bottom nav, footer, drawer.
 * Config via window.SHELL_CONFIG (set before this file loads).
 * Events: shell:search (detail.q) · shell:langchange (detail.lang)
 */
(function () {
  'use strict';

  var ICONS = {
    menu: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    home: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    kana: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h10"/><path d="M10 4v4c0 5-2.5 9-6 11"/><path d="M7 12c1.5 2.5 4.2 5 7.5 6.5"/><path d="M15 20l3.5-9 3.5 9"/><path d="M16.2 17h4.6"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h5a3 3 0 0 1 3 3v14a2.5 2.5 0 0 0-2.5-2.5H6a2 2 0 0 1-2-2V5z"/><path d="M20 5a2 2 0 0 0-2-2h-5a3 3 0 0 0-3 3v14a2.5 2.5 0 0 1 2.5-2.5H18a2 2 0 0 0 2-2V5z"/></svg>',
    tutor: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>',
    cards: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 7V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.7-5.1"/></svg>',
    kanji: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 3v18M3 12h18" stroke-dasharray="2 2" opacity="0.45"/><path d="M7.5 8h9M12 8v8.5M8.5 16h7"/></svg>',
    lab: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7 6.82 21.18a2.83 2.83 0 0 1-3.99-.01a2.83 2.83 0 0 1 0-4L17 3"/><path d="m16 2 6 6"/><path d="M12 16H4"/></svg>',
    progress: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><rect x="6" y="12" width="3" height="8" rx="1"/><rect x="11" y="8" width="3" height="12" rx="1"/><rect x="16" y="4" width="3" height="16" rx="1"/></svg>',
    placement: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/></svg>',
    offline: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    credits: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9.5 12.2l1.8 1.8 3.5-3.8"/></svg>',
    speaking: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>',
    exam: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="9" y1="12" x2="15" y2="12"/><path d="M9 16l2 2 4-4"/></svg>',
    readers: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    dict: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="20" y1="20" x2="15.2" y2="15.2"/><path d="M8 10.5h5M10.5 8v5"/></svg>',
    practice: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><polyline points="3 4 3 9 8 9"/></svg>'
  };

  var DEFAULT_CONFIG = {
    navGroups: [
      { title: { en: 'Learn', bn: 'শিখুন' }, items: [
        { key: 'home', icon: 'home', href: 'home.html', label: { en: 'Home', bn: 'হোম' } },
        { key: 'kana', icon: 'kana', href: 'kana.html', label: { en: 'Kana & Basics', bn: 'কানা ও বেসিকস' } },
        { key: 'lesson', icon: 'book', href: 'lesson.html?lesson=minna-001', label: { en: 'Lessons', bn: 'পাঠ' } },
        { key: 'tutor', icon: 'tutor', href: 'tutor.html', label: { en: 'AI Tutor', bn: 'এআই টিউটর' } },
        { key: 'flashcards', icon: 'cards', href: 'flashcards.html', label: { en: 'Flashcards', bn: 'ফ্ল্যাশকার্ড' } },
        { key: 'quiz', icon: 'quiz', href: 'quiz.html', label: { en: 'Quiz', bn: 'কুইজ' } },
        { key: 'kanji', icon: 'kanji', href: 'kanji.html', label: { en: 'Kanji', bn: 'কাঞ্জি' } },
        { key: 'kanji-lab', icon: 'lab', href: 'kanji-lab.html', label: { en: 'Kanji Lab', bn: 'কাঞ্জি ল্যাব' } },
      { key: 'readers', icon: 'readers', href: 'readers.html', label: { en: 'Readers & Bridge', bn: 'রিডার ও ব্রিজ' } },
      { key: 'jlpt-exam', icon: 'exam', href: 'jlpt-exam.html', label: { en: 'JLPT Simulator', bn: 'JLPT সিমুলেটর' } },
      { key: 'shadowing', icon: 'speaking', href: 'shadowing.html', label: { en: 'Speaking Lab', bn: 'স্পিকিং ল্যাব' } }
      ]},
      { title: { en: 'Explore', bn: 'অন্বেষণ' }, items: [
        { key: 'search', icon: 'search', href: 'search.html', label: { en: 'Search', bn: 'অনুসন্ধান' } },
        { key: 'dictionary', icon: 'dict', href: 'dictionary.html', label: { en: 'Dictionary', bn: 'অভিধান' } },
        { key: 'progress', icon: 'progress', href: 'progress.html', label: { en: 'Progress', bn: 'অগ্রগতি' } },
        { key: 'placement', icon: 'placement', href: 'placement.html', label: { en: 'Placement', bn: 'প্লেসমেন্ট' } },
        { key: 'offline-packs', icon: 'offline', href: 'offline-packs.html', label: { en: 'Offline Packs', bn: 'অফলাইন প্যাক' } },
        { key: 'credits', icon: 'credits', href: 'credits.html', label: { en: 'Credits', bn: 'লাইসেন্স' } }
      ]}
    ],
    bottomNav: [
      { href: 'home.html', icon: 'home', label: { en: 'Home', bn: 'হোম' } },
      { href: 'flashcards.html', icon: 'practice', label: { en: 'Cards', bn: 'কার্ড' } },
      { href: 'search.html', icon: 'search', label: { en: 'Search', bn: 'অনুসন্ধান' } },
      { href: 'progress.html', icon: 'practice', label: { en: 'Progress', bn: 'অগ্রগতি' } }
    ],
    searchEnabled: true
  };

  var cfg = Object.assign({}, DEFAULT_CONFIG, window.SHELL_CONFIG || {});

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isBnLang() {
    try {
      var ui = localStorage.getItem('nihongo_ui_lang');
      if (ui === 'bn') return true;
      if (ui && ui !== 'bn') return false;
      return localStorage.getItem('nihongo_lang') === 'bn';
    } catch (e) { return false; }
  }
  function txt(o) {
    var val = isBnLang() ? (o.bn || o.en) : o.en;
    return '<span data-en="' + esc(o.en) + '" data-bn="' + esc(o.bn) + '">' + esc(val) + '</span>';
  }
  function currentPage() {
    var p = location.pathname.split('/').pop() || 'home.html';
    return p || 'home.html';
  }
  function isCurrent(href) {
    return href.split('?')[0] === currentPage();
  }

  /* ---------- header ---------- */
  function renderHeader(host) {
    var html = '';
    html += '<button class="ctrl shell-header__menu" type="button" data-drawer-open '
      + 'data-aria-label-en="Open menu" data-aria-label-bn="মেনু খুলুন" aria-label="Open menu">' + ICONS.menu + '</button>';
    html += '<a class="shell-header__brand" href="home.html">'
      + '<span class="shell-header__mark" aria-hidden="true">日</span>'
      + '<span>JP-Club</span></a>';
    html += '<span class="shell-header__spacer"></span>';

    if (cfg.searchEnabled) {
      html += '<form class="shell-search" role="search" data-shell-search>'
        + ICONS.search
        + '<input type="search" name="q" autocomplete="off" spellcheck="false" '
        + 'data-placeholder-en="Search lessons, words, kanji…" data-placeholder-bn="পাঠ, শব্দ, কাঞ্জি খুঁজুন…" '
        + 'placeholder="Search lessons, words, kanji…" '
        + 'data-aria-label-en="Search" data-aria-label-bn="অনুসন্ধান" aria-label="Search" />'
        + '</form>';
    }

    html += '<div class="shell-header__actions">';
    html += '<div class="lang-toggle" role="group" data-aria-label-en="Language" data-aria-label-bn="ভাষা" aria-label="Language">'
      + '<button type="button" data-lang-btn="en" aria-pressed="true">EN</button>'
      + '<button type="button" data-lang-btn="bn" aria-pressed="false">বাং</button></div>';
    html += '<button class="ctrl ctrl--desktop" type="button" data-furigana-toggle aria-pressed="true" '
      + 'data-aria-label-en="Toggle furigana" data-aria-label-bn="ফুরিগানা চালু/বন্ধ" aria-label="Toggle furigana">'
      + '<span style="font-family:var(--font-jp);font-weight:700">あ</span></button>';
    html += '<button class="ctrl" type="button" data-theme-toggle aria-pressed="false" '
      + 'data-aria-label-en="Switch to dark mode" data-aria-label-bn="ডার্ক মোডে যান" aria-label="Switch to dark mode">'
      + ICONS.moon + '</button>';
    html += '</div>';

    host.className = 'shell-header';
    host.innerHTML = html;

    host.querySelector('[data-drawer-open]').addEventListener('click', function () { openDrawer(true); });
    host.querySelectorAll('[data-lang-btn]').forEach(function (b) {
      b.addEventListener('click', function () { window.I18n && window.I18n.set(b.getAttribute('data-lang-btn')); });
    });
    host.querySelector('[data-theme-toggle]').addEventListener('click', function () {
      window.Theme && window.Theme.toggle();
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      this.innerHTML = dark ? ICONS.sun : ICONS.moon;
    });
    var furi = host.querySelector('[data-furigana-toggle]');
    if (furi) furi.addEventListener('click', function () { window.Theme && window.Theme.toggleFurigana(); });

    var form = host.querySelector('[data-shell-search]');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = form.querySelector('input').value.trim();
        document.dispatchEvent(new CustomEvent('shell:search', { detail: { q: q } }));
        if (!q) return;
        if (currentPage() !== 'search.html') {
          location.href = 'search.html?q=' + encodeURIComponent(q);
        }
      });
    }
  }

  /* ---------- nav ---------- */
  function navHTML() {
    return cfg.navGroups.map(function (g) {
      return '<div class="shell-nav__group">'
        + '<div class="shell-nav__title">' + txt(g.title) + '</div>'
        + g.items.map(function (it) {
            return '<a class="shell-nav__item" href="' + esc(it.href) + '"'
              + (isCurrent(it.href) ? ' aria-current="page"' : '') + '>'
              + '<span class="shell-nav__icon" aria-hidden="true">' + (ICONS[it.icon] || '') + '</span>'
              + txt(it.label) + '</a>';
          }).join('')
        + '</div>';
    }).join('');
  }

  function renderSidebar(host) {
    host.innerHTML = navHTML();
  }

  function renderBottomNav(host) {
    host.innerHTML = cfg.bottomNav.map(function (it) {
      return '<a href="' + esc(it.href) + '"' + (isCurrent(it.href) ? ' aria-current="page"' : '') + '>'
        + '<span aria-hidden="true">' + (ICONS[it.icon] || '') + '</span>'
        + txt(it.label) + '</a>';
    }).join('');
  }

  function renderFooter(host) {
    host.innerHTML = '<div class="shell-footer__inner">'
      + '<span>' + txt({ en: '© JP-Club — Japanese for Bengali speakers', bn: '© জেপি-ক্লাব — বাংলাভাষীদের জন্য জাপানিজ' }) + '</span>'
      + '<span>' + txt({ en: 'JLPT N5–N3', bn: 'JLPT N5–N3' }) + '</span>'
      + '</div>';
  }

  /* ---------- drawer ---------- */
  var lastFocus = null;

  function openDrawer(open) {
    var drawer = document.querySelector('[data-shell-drawer]');
    var scrim = document.querySelector('.shell-scrim');
    if (!drawer) return;
    drawer.setAttribute('data-open', String(!!open));
    if (scrim) scrim.setAttribute('data-open', String(!!open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      lastFocus = document.activeElement;
      var first = drawer.querySelector('a, button');
      if (first) first.focus();
    } else if (lastFocus) {
      lastFocus.focus();
      lastFocus = null;
    }
  }

  function renderDrawer(host) {
    host.innerHTML = '<div class="shell-drawer__head">'
      + '<strong>' + txt({ en: 'Menu', bn: 'মেনু' }) + '</strong>'
      + '<button class="ctrl" type="button" data-drawer-close '
      + 'data-aria-label-en="Close menu" data-aria-label-bn="মেনু বন্ধ করুন" aria-label="Close menu">'
      + ICONS.close + '</button></div>' + navHTML();

    host.querySelector('[data-drawer-close]').addEventListener('click', function () { openDrawer(false); });

    // scrim
    var scrim = document.createElement('div');
    scrim.className = 'shell-scrim';
    scrim.setAttribute('data-open', 'false');
    scrim.addEventListener('click', function () { openDrawer(false); });
    document.body.appendChild(scrim);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && host.getAttribute('data-open') === 'true') openDrawer(false);
      if (e.key !== 'Tab' || host.getAttribute('data-open') !== 'true') return;
      var f = host.querySelectorAll('a[href], button:not([disabled])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- boot ---------- */
  function init() {
    var header = document.querySelector('[data-shell-header]');
    var sidebar = document.querySelector('[data-shell-sidebar]');
    var bottom = document.querySelector('[data-shell-bottomnav]');
    var footer = document.querySelector('[data-shell-footer]');
    var drawer = document.querySelector('[data-shell-drawer]');

    if (header) renderHeader(header);
    if (sidebar) renderSidebar(sidebar);
    if (bottom) renderBottomNav(bottom);
    if (footer) renderFooter(footer);
    if (drawer) renderDrawer(drawer);

    if (window.I18n) window.I18n.apply(window.I18n.get());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
