(function () {
  'use strict';

  var PARTS = [
    { n: 1, key: 'vocabulary', en: 'Vocabulary', bn: 'শব্দভাণ্ডার', kind: 'tab' },
    { n: 2, key: 'grammar', en: 'Grammar', bn: 'ব্যাকরণ', kind: 'tab' },
    { n: 3, key: 'kanji', en: 'Kanji', bn: 'কাঞ্জি', kind: 'tab' },
    { n: 4, key: 'listening', en: 'Audio', bn: 'অডিও', kind: 'tab' },
    { n: 5, key: 'practice', en: 'Practice', bn: 'অনুশীলন', kind: 'tab' },
    { n: 6, key: 'drill-a', en: 'Drill A', bn: 'ড্রিল A', kind: 'extra' },
    { n: 7, key: 'drill-b', en: 'Drill B', bn: 'ড্রিল B', kind: 'extra' },
    { n: 8, key: 'drill-c', en: 'Drill C', bn: 'ড্রিল C', kind: 'extra' },
    { n: 9, key: 'patterns', en: 'Sentence Patterns', bn: 'বাক্য কাঠামো', kind: 'extra' },
    { n: 10, key: 'roleplay', en: 'Role-Play', bn: 'রোল-প্লে', kind: 'extra' },
    { n: 11, key: 'culture', en: 'Culture Notes', bn: 'সংস্কৃতি নোট', kind: 'extra' },
    { n: 12, key: 'srs', en: 'Flashcards SRS', bn: 'ফ্ল্যাশকার্ড SRS', kind: 'link', href: 'flashcards.html?deck=lesson' },
    { n: 13, key: 'timed', en: 'Timed Test', bn: 'সময়সীমা পরীক্ষা', kind: 'link', href: 'quiz.html' }
  ];

  var cache = { vocab: [], grammar: [] };

  function isBn() {
    var l = document.documentElement.getAttribute('data-ui-lang') || document.documentElement.getAttribute('lang');
    if (l === 'en') return false;
    if (l === 'bn') return true;
    try {
      var k = localStorage.getItem('nihongo_ui_lang') || localStorage.getItem('nihongo_lang') || localStorage.getItem('jpclub_lang') || '';
      return k === 'bn';
    } catch (_) { return false; }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function ensureLessonData(lessonId) {
    if (cache.vocab.length || cache.grammar.length) return;
    try {
      var [vRes, gRes] = await Promise.all([
        fetch('data/lessons/' + lessonId + '/vocabulary.json'),
        fetch('data/lessons/' + lessonId + '/grammar.json')
      ]);
      if (vRes.ok) {
        var vd = await vRes.json();
        cache.vocab = Array.isArray(vd) ? vd : (vd.items || vd.vocab || []);
      }
      if (gRes.ok) {
        var gd = await gRes.json();
        cache.grammar = Array.isArray(gd) ? gd : (gd.items || gd.grammar || []);
      }
    } catch (_) {}
  }

  function activateExistingTab(key) {
    var tab = document.querySelector('#lv-tabs [data-tab="' + key + '"]');
    if (tab) {
      tab.click();
      tab.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function renderExtra(panel, key, bn) {
    if (key === 'patterns' || key === 'drill-a') {
      var items = cache.grammar.slice(0, 6);
      if (!items.length) {
        panel.innerHTML = '<p class="l13-muted">' + esc(bn ? 'এই পাঠের বাক্য কাঠামো ব্যাকরণ ট্যাবে দেখুন।' : 'Open the Grammar tab to review patterns for this lesson.') + '</p>';
        return;
      }
      panel.innerHTML = items.map(function (g, i) {
        var pat = g.pattern || g.title || g.ja || '';
        var desc = bn ? (g.meaning_bn || g.explanation_bn || g.bn || g.en || '') : (g.meaning_en || g.explanation_en || g.en || '');
        return '<div class="l13-row"><p class="l13-jp" lang="ja" dir="ltr">' + (i + 1) + '. ' + esc(pat) + '</p><p class="l13-muted">' + esc(desc) + '</p></div>';
      }).join('');
      return;
    }

    if (key === 'drill-b' || key === 'drill-c') {
      var words = cache.vocab.slice(0, 6);
      if (!words.length) {
        panel.innerHTML = '<p class="l13-muted">' + esc(bn ? 'দ্রুত রূপান্তরের জন্য কনজুগেশন পেজ ব্যবহার করুন।' : 'Open Conjugation Drills to practice forms.') + ' <a href="conjugation.html">' + esc(bn ? 'কনজুগেশন ড্রিল' : 'Open Conjugation Drills') + '</a></p>';
        return;
      }
      panel.innerHTML = words.map(function (w, i) {
        var jp = w.ja || w.jp || w.word || w.kanji || w.furigana || '';
        var rd = w.furigana || w.reading || w.kana || '';
        if (rd === jp) rd = '';
        var enMeaning = w.english_meaning || w.en || w.meaning_en || w.meaning || '';
        var mn = bn ? (w.bengali_meaning || w.bn || w.meaning_bn || enMeaning) : enMeaning;
        return '<div class="l13-row"><p class="l13-jp" lang="ja" dir="ltr">' + (i + 1) + '. ' + esc(jp) + (rd ? ' (' + esc(rd) + ')' : '') + '</p><p class="l13-muted">' + esc(bn ? 'এই শব্দটি দিয়ে নিজের একটি বাক্য বলুন — অর্থ: ' + mn : 'Say an original sentence using this word — meaning: ' + mn) + '</p></div>';
      }).join('') + '<p class="l13-muted"><a href="conjugation.html">' + esc(bn ? 'ক্রিয়া ও বিশেষণ কনজুগেশন ড্রিল খুলুন' : 'Open Verb & Adjective Conjugation Drills') + '</a></p>';
      return;
    }

    if (key === 'roleplay') {
      panel.innerHTML =
        '<div class="l13-row">' +
          '<p class="l13-jp" lang="ja" dir="ltr">A: はじめまして。おなまえは？</p>' +
          '<p class="l13-muted">' + esc(bn ? 'নতুন পরিচিত কারও সাথে ভদ্রভাবে নিজের পরিচয় দিন এবং এই পাঠের অন্তত ২টি শব্দ ব্যবহার করুন।' : 'Introduce yourself politely and try using at least 2 words from this lesson in a short dialogue.') + '</p>' +
        '</div>' +
        '<div class="l13-row">' +
          '<p class="l13-jp" lang="ja" dir="ltr">B: はじめまして。よろしくお願いします。</p>' +
          '<p class="l13-muted">' + esc(bn ? 'নিজে জোরে বলুন অথবা শ্যাডোয়িং অনুশীলনে যান।' : 'Practice aloud or continue in Shadowing.') + ' <a href="shadowing.html">' + esc(bn ? 'শ্যাডোয়িং' : 'Open Shadowing') + '</a></p>' +
        '</div>';
      return;
    }

    if (key === 'culture') {
      panel.innerHTML =
        '<div class="l13-row">' +
          '<strong>' + esc(bn ? 'ভদ্রতা ও সম্বোধন (Original Culture Note)' : 'Politeness & Register (Original Culture Note)') + '</strong>' +
          '<p class="l13-muted">' + esc(bn ? 'জাপানিতে অপরিচিত বা কর্মক্ষেত্রের মানুষের সাথে সর্বদা です/ます রূপ ব্যবহার করুন। প্রথম পরিচয়ে নাম শেষে さん যুক্ত করা সাধারণ শিষ্টাচার।' : 'In everyday Japanese with new acquaintances or coworkers, stick to です/ます polite forms and attach さん to others’ names (never your own).') + '</p>' +
        '</div>';
    }
  }

  function init() {
    var head = document.getElementById('lv-head');
    if (!head || !head.parentNode) return;
    // The lesson page resolves all supported URL forms before loading its data.
    var lessonId = window.state.slug;
    var bn = isBn();
    var section = document.createElement('section');
    section.className = 'l13-strip';
    section.setAttribute('data-aria-label-en', '13-part lesson roadmap');
    section.setAttribute('data-aria-label-bn', '১৩-অংশের পাঠ কাঠামো');
    section.setAttribute('aria-label', section.getAttribute(bn ? 'data-aria-label-bn' : 'data-aria-label-en'));

    var chips = PARTS.map(function (p) {
      var label = '<span class="l13-chip__num">' + p.n + '</span><span data-en="' + esc(p.en) + '" data-bn="' + esc(p.bn) + '">' + esc(bn ? p.bn : p.en) + '</span>';
      if (p.kind === 'link') {
        var href = p.href === 'flashcards.html?deck=lesson' ? ('flashcards.html?deck=lesson&lesson=' + encodeURIComponent(lessonId)) : p.href;
        return '<a class="l13-chip" href="' + esc(href) + '">' + label + '</a>';
      }
      return '<button type="button" class="l13-chip" data-l13-key="' + p.key + '" data-l13-kind="' + p.kind + '">' + label + '</button>';
    }).join('');

    section.innerHTML =
      '<div class="l13-strip__head">' +
        '<h2 class="l13-strip__title" data-en="13-Part Lesson Roadmap" data-bn="১৩-অংশের পাঠ পথনকশা">' + esc(bn ? '১৩-অংশের পাঠ পথনকশা' : '13-Part Lesson Roadmap') + '</h2>' +
      '</div>' +
      '<div class="l13-grid">' + chips + '</div>' +
      '<div class="l13-panel" id="l13-panel" hidden aria-live="polite"></div>';

    head.parentNode.insertBefore(section, head.nextSibling);

    var panel = section.querySelector('#l13-panel');
    var openKey = null;
    var generation = 0;

    async function showPanel(key) {
      var current = ++generation;
      var inBengali = bn;
      panel.hidden = false;
      panel.innerHTML = '<p class="l13-muted">' + esc(inBengali ? 'লোড হচ্ছে…' : 'Loading…') + '</p>';
      await ensureLessonData(lessonId);
      if (current === generation) renderExtra(panel, key, inBengali);
    }

    window.addEventListener('languageChanged', function (event) {
      var nextBn = event.detail ? event.detail.lang === 'bn' : isBn();
      if (bn === nextBn) return;
      bn = nextBn;
      if (openKey) showPanel(openKey);
    });

    section.querySelectorAll('[data-l13-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-l13-key');
        var kind = btn.getAttribute('data-l13-kind');
        if (kind === 'tab') {
          openKey = null;
          generation++;
          panel.hidden = true;
          activateExistingTab(key);
        } else {
          openKey = key;
          showPanel(key);
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
