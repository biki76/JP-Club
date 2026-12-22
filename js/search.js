/* Phase 10 — global search.
 * Builds a flat index from every lesson (vocab, grammar, kanji) plus one
 * lesson-level row per lesson. Searches kana / romaji / English / Bengali
 * with field-weighted scoring, mobile IME event handling, and romaji folding.
 */
(function () {
  'use strict';

  var state = {
    index: [],
    building: true,
    results: [],
    q: ''
  };

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isBn() {
    var raw = (document.documentElement.getAttribute('data-lang') ||
      document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('nihongo_lang') ||
      localStorage.getItem('ui_lang') || 'en').toLowerCase();
    return raw.indexOf('bn') === 0;
  }
  function txt(en, bn) {
    return '<span data-en="' + esc(en) + '" data-bn="' + esc(bn) + '">' + esc(isBn() ? bn : en) + '</span>';
  }
  function ruby(base, furi) {
    if (!base) return esc(furi || '');
    if (!furi) return esc(base);
    return '<ruby>' + esc(base) + '<rt>' + esc(furi) + '</rt></ruby>';
  }
  function norm(s) {
    return String(s == null ? '' : s)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }
  function foldRomaji(s) {
    return norm(s)
      .replace(/[āâ]/g, 'a')
      .replace(/[īî]/g, 'i')
      .replace(/[ūû]/g, 'u')
      .replace(/[ēê]/g, 'e')
      .replace(/[ōô]/g, 'o')
      .replace(/ou/g, 'o')
      .replace(/oo/g, 'o')
      .replace(/uu/g, 'u')
      .replace(/['’\-・\s]/g, '');
  }

  var ROMAJI_MAP = {
    kya:'きゃ',kyu:'きゅ',kyo:'きょ',sha:'しゃ',shu:'しゅ',sho:'しょ',
    cha:'ちゃ',chu:'ちゅ',cho:'ちょ',nya:'にゃ',nyu:'にゅ',nyo:'にょ',
    hya:'ひゃ',hyu:'ひゅ',hyo:'ひょ',mya:'みゃ',myu:'みゅ',myo:'みょ',
    rya:'りゃ',ryu:'りゅ',ryo:'りょ',gya:'ぎゃ',gyu:'ぎゅ',gyo:'ぎょ',
    ja:'じゃ',ju:'じゅ',jo:'じょ',bya:'びゃ',byu:'びゅ',byo:'びょ',
    pya:'ぴゃ',pyu:'ぴゅ',pyo:'ぴょ',shi:'し',chi:'ち',tsu:'つ',fu:'ふ',
    ka:'か',ki:'き',ku:'く',ke:'け',ko:'こ',
    sa:'さ',su:'す',se:'せ',so:'そ',
    ta:'た',te:'て',to:'と',
    na:'な',ni:'に',nu:'ぬ',ne:'ね',no:'の',
    ha:'は',hi:'ひ',he:'へ',ho:'ほ',
    ma:'ま',mi:'み',mu:'む',me:'め',mo:'も',
    ya:'や',yu:'ゆ',yo:'よ',
    ra:'ら',ri:'り',ru:'る',re:'れ',ro:'ろ',
    wa:'わ',wo:'を',
    ga:'が',gi:'ぎ',gu:'ぐ',ge:'げ',go:'ご',
    za:'ざ',ji:'じ',zu:'ず',ze:'ぜ',zo:'ぞ',
    da:'だ',di:'ぢ',du:'づ',de:'で',do:'ど',
    ba:'ば',bi:'び',bu:'ぶ',be:'べ',bo:'ぼ',
    pa:'ぱ',pi:'ぴ',pu:'ぷ',pe:'ぺ',po:'ぽ',
    a:'あ',i:'い',u:'う',e:'え',o:'お'
  };

  function romajiToHiragana(raw) {
    var s = norm(raw).replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu').replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'ou');
    if (!/^[a-z'\-\s]+$/.test(s)) return '';
    s = s.replace(/['\-\s]/g, '');
    var out = '';
    var idx = 0;
    while (idx < s.length) {
      var ch = s[idx];
      var next = s[idx + 1] || '';
      if (ch === 'n') {
        if (!next || (!'aiueoy'.includes(next) && next !== 'n')) {
          out += 'ん';
          idx += 1;
          continue;
        }
        if (next === 'n' && (!s[idx + 2] || !'aiueoy'.includes(s[idx + 2]))) {
          out += 'ん';
          idx += 2;
          continue;
        }
      }
      if (ch === next && 'kstpgzdbcrhfjmw'.includes(ch)) {
        out += 'っ';
        idx += 1;
        continue;
      }
      var tri = s.slice(idx, idx + 3);
      if (ROMAJI_MAP[tri]) { out += ROMAJI_MAP[tri]; idx += 3; continue; }
      var bi = s.slice(idx, idx + 2);
      if (ROMAJI_MAP[bi]) { out += ROMAJI_MAP[bi]; idx += 2; continue; }
      if (ROMAJI_MAP[ch]) { out += ROMAJI_MAP[ch]; idx += 1; continue; }
      return '';
    }
    return out;
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  // ---------- index build ----------
  function buildIndex() {
    if (!window.DataLoader) return Promise.resolve();
    return DataLoader.loadCourse().then(function (course) {
      var manifests = (course.lessons || []).slice().sort(function (a, b) {
        return (a.lessonNumber || 0) - (b.lessonNumber || 0);
      });

      var entries = [];

      manifests.forEach(function (m) {
        var hay = norm([
          m.title && m.title.en, m.title && m.title.bn,
          'lesson ' + m.lessonNumber, 'পাঠ ' + m.lessonNumber,
          m.slug, (m.tags || []).join(' ')
        ].join(' '));
        entries.push({
          type: 'lesson',
          slug: m.slug,
          number: m.lessonNumber,
          title: m.title || { en: m.slug, bn: m.slug },
          href: 'lesson.html?lesson=' + encodeURIComponent(m.slug),
          haystack: hay,
          romajiFold: foldRomaji(m.slug + ' lesson' + m.lessonNumber)
        });
      });

      return Promise.all(manifests.map(function (m) {
        return DataLoader.loadLesson(m.slug).then(function (lesson) {
          return { manifest: m, lesson: lesson };
        }).catch(function () {
          return { manifest: m, lesson: null };
        });
      })).then(function (loaded) {
        loaded.forEach(function (row) {
          var m = row.manifest, lesson = row.lesson;
          if (!lesson) return;

          (lesson.vocabulary || []).forEach(function (v) {
            var jp = v.kanji || v.furigana || '';
            var furi = v.furigana || '';
            var rom = v.romaji || '';
            entries.push({
              type: 'vocab',
              slug: m.slug,
              number: m.lessonNumber,
              id: v.id,
              jp: jp, furigana: furi,
              romaji: rom,
              romajiFold: foldRomaji(rom),
              en: v.english_meaning || '',
              bn: v.bengali_meaning || '',
              href: 'lesson.html?lesson=' + encodeURIComponent(m.slug) + '#vocabulary',
              haystack: norm([
                v.kanji, furi, rom, v.english_meaning, v.bengali_meaning,
                (v.tags || []).join(' ')
              ].join(' '))
            });
          });

          (lesson.grammar || []).forEach(function (g) {
            entries.push({
              type: 'grammar',
              slug: m.slug,
              number: m.lessonNumber,
              id: g.id,
              jp: g.pattern || '',
              furigana: '',
              romaji: '',
              romajiFold: '',
              en: g.meaning_en || '',
              bn: g.meaning_bn || '',
              href: 'lesson.html?lesson=' + encodeURIComponent(m.slug) + '#grammar',
              haystack: norm([
                g.pattern, g.meaning_en, g.meaning_bn, (g.tags || []).join(' ')
              ].join(' '))
            });
          });

          (lesson.kanji || []).forEach(function (k) {
            var on = (k.onyomi || []).join('・');
            var kun = (k.kunyomi || []).join('・');
            var en = (k.meanings && k.meanings.en || []).join(', ');
            var bn = (k.meanings && k.meanings.bn || []).join(', ');
            entries.push({
              type: 'kanji',
              slug: m.slug,
              number: m.lessonNumber,
              id: k.character,
              jp: k.character || '',
              furigana: [on, kun].filter(Boolean).join(' · '),
              romaji: '',
              romajiFold: '',
              en: en,
              bn: bn,
              href: 'kanji.html?char=' + encodeURIComponent(k.character || ''),
              haystack: norm([k.character, on, kun, en, bn].join(' '))
            });
          });
        });

        var seenKanji = {};
        state.index = entries.filter(function (e) {
          if (e.type !== 'kanji') return true;
          if (seenKanji[e.jp]) return false;
          seenKanji[e.jp] = 1;
          return true;
        });
      });
    }).catch(function (err) {
      console.warn('[search] index build failed', err);
    }).then(function () {
      state.building = false;
    });
  }

  // ---------- scoring ----------
  function search(q) {
    var nq = norm(q);
    if (!nq) return [];
    var fq = foldRomaji(nq);
    var hiraQ = romajiToHiragana(nq);
    var scored = [];

    for (var i = 0; i < state.index.length; i++) {
      var e = state.index[i];
      var score = 0;
      var fields = [e.jp, e.furigana, e.romaji, e.en, e.bn];

      for (var j = 0; j < fields.length; j++) {
        var f = norm(fields[j]);
        if (!f) continue;
        if (f === nq) score = Math.max(score, 100);
        else if (f.indexOf(nq) === 0) score = Math.max(score, 60);
        else if (f.indexOf(nq) !== -1) score = Math.max(score, 30);
      }

      if (fq && e.romajiFold) {
        if (e.romajiFold === fq) score = Math.max(score, 95);
        else if (e.romajiFold.indexOf(fq) === 0) score = Math.max(score, 58);
        else if (e.romajiFold.indexOf(fq) !== -1) score = Math.max(score, 28);
      }

      if (hiraQ && e.furigana) {
        var nf = norm(e.furigana);
        if (nf === hiraQ) score = Math.max(score, 90);
        else if (nf.indexOf(hiraQ) === 0) score = Math.max(score, 55);
        else if (nf.indexOf(hiraQ) !== -1) score = Math.max(score, 25);
      }

      if (score === 0 && e.haystack.indexOf(nq) !== -1) score = 10;
      if (score > 0) scored.push({ e: e, score: score });
    }

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return (a.e.number || 0) - (b.e.number || 0);
    });
    return scored.map(function (s) { return s.e; });
  }

  // ---------- render ----------
  function render(q) {
    var statusEl = document.getElementById('search-status');
    var resultsEl = document.getElementById('search-results');
    if (!statusEl || !resultsEl) return;

    if (state.building) {
      statusEl.innerHTML = txt('Building search index…', 'অনুসন্ধান ইনডেক্স তৈরি হচ্ছে…');
      resultsEl.innerHTML = '';
      return;
    }
    if (!q) {
      statusEl.innerHTML = txt(
        'Type to search lessons, vocabulary, grammar, and kanji.',
        'পাঠ, শব্দভাণ্ডার, ব্যাকরণ এবং কাঞ্জি অনুসন্ধান করতে টাইপ করুন।'
      );
      resultsEl.innerHTML = '';
      return;
    }

    state.results = search(q);
    resultsEl.setAttribute('aria-busy', 'false');

    if (!state.results.length) {
      statusEl.innerHTML = txt('No matches for ', 'কোনও ফলাফল নেই: ') + '“<strong>' + esc(q) + '</strong>”';
      resultsEl.innerHTML = '';
      return;
    }

    statusEl.innerHTML = state.results.length + ' ' + txt(
      state.results.length === 1 ? 'result' : 'results',
      'ফলাফল'
    );

    var groups = { lesson: [], vocab: [], grammar: [], kanji: [] };
    state.results.forEach(function (r) { groups[r.type].push(r); });
    var labels = {
      lesson: { en: 'Lessons', bn: 'পাঠ' },
      vocab: { en: 'Vocabulary', bn: 'শব্দভাণ্ডার' },
      grammar: { en: 'Grammar', bn: 'ব্যাকরণ' },
      kanji: { en: 'Kanji', bn: 'কাঞ্জি' }
    };

    var html = '';
    ['lesson', 'vocab', 'grammar', 'kanji'].forEach(function (type) {
      var list = groups[type];
      if (!list.length) return;
      html += '<section class="search-group"><h2 class="search-group__title">';
      html += txt(labels[type].en, labels[type].bn);
      html += '<span class="search-group__count">' + list.length + '</span>';
      html += '</h2><ul class="search-group__list">';

      list.forEach(function (r) {
        html += '<li><a class="search-result" href="' + esc(r.href) + '">';
        html += '<div class="search-result__main">';
        if (r.type === 'vocab') {
          html += '<span class="search-result__jp">' + ruby(r.jp, r.furigana) + '</span>';
        } else if (r.type === 'kanji') {
          html += '<span class="search-result__kanji">' + esc(r.jp) + '</span>';
        } else if (r.type === 'grammar') {
          html += '<span class="search-result__grammar">' + esc(r.jp) + '</span>';
        } else {
          html += '<span class="search-result__lesson">' + txt('Lesson ' + r.number, 'পাঠ ' + r.number) + '</span>';
          html += '<span class="search-result__lesson-title">' + txt(r.title.en, r.title.bn) + '</span>';
        }
        html += '</div>';

        html += '<div class="search-result__meta">';
        if (r.type !== 'lesson') {
          html += '<span class="search-result__meaning">' + txt(r.en, r.bn) + '</span>';
          if (r.romaji) html += '<span class="search-result__romaji">' + esc(r.romaji) + '</span>';
        }
        html += '</div>';

        html += '<div class="search-result__lesson-tag"><span class="badge badge--outline">L' + r.number + '</span></div>';
        html += '</a></li>';
      });
      html += '</ul></section>';
    });
    resultsEl.innerHTML = html;

    if (window.I18n && typeof window.I18n.apply === 'function') {
      try { window.I18n.apply(window.I18n.get ? window.I18n.get() : undefined); } catch (e) {}
    }
  }

  // ---------- init ----------
  function init() {
    var input = document.getElementById('search-input');
    var clearBtn = document.getElementById('search-clear');
    if (!input) return;

    var q0 = new URLSearchParams(location.search).get('q') || '';
    if (q0) input.value = q0;
    clearBtn.hidden = !input.value;

    var syncNow = function () {
      var q = input.value.trim();
      if (q === state.q && !state.building) return;
      state.q = q;
      clearBtn.hidden = !q;
      render(q);
      try {
        var u = new URL(location.href);
        if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
        history.replaceState(null, '', u.toString());
      } catch (e) {}
    };
    var run = debounce(syncNow, 90);

    ['input', 'compositionend', 'change', 'search', 'keyup'].forEach(function (ev) {
      input.addEventListener(ev, run);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && input.value) {
        e.preventDefault();
        input.value = '';
        syncNow();
      }
    });
    clearBtn.addEventListener('click', function () {
      input.value = '';
      input.focus();
      syncNow();
    });

    document.addEventListener('shell:search', function (e) {
      if (e.detail && typeof e.detail.q === 'string' && e.detail.q !== input.value) {
        input.value = e.detail.q;
        syncNow();
      }
    });

    window.addEventListener('languageChanged', function () {
      render(input.value.trim());
    });

    input.focus();

    render(input.value.trim());
    buildIndex().then(function () {
      render(input.value.trim());
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
