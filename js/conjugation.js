(function () {
  'use strict';

  var STATS_KEY = 'jpclub_conjugation_stats';
  var state = {
    data: null,
    mode: 'drill',
    group: 'all',
    current: null,
    selectedAnswer: null,
    stats: { correct: 0, total: 0, streak: 0 }
  };

  function isBn() {
    var l = document.documentElement.getAttribute('lang') || '';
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

  function loadStats() {
    try {
      var raw = localStorage.getItem(STATS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.total === 'number') state.stats = parsed;
      }
    } catch (_) {}
  }

  function saveStats() {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(state.stats));
    } catch (_) {}
  }

  function speak(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = 0.95;
      try {
        var rate = Number(localStorage.getItem('nihongo_audio_rate'));
        if (rate >= 0.1 && rate <= 10) u.rate = rate;
      } catch (_) {}
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function filteredItems() {
    if (!state.data) return [];
    if (state.group === 'all') return state.data.items;
    return state.data.items.filter(function (it) { return it.group === state.group; });
  }

  function shuffle(arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function pickQuestion() {
    var items = filteredItems();
    if (!items.length || !state.data.forms.length) return null;
    var item = items[Math.floor(Math.random() * items.length)];
    var form = state.data.forms[Math.floor(Math.random() * state.data.forms.length)];
    var answer = item.forms[form.id];
    var pool = [];
    Object.keys(item.forms).forEach(function (fid) {
      var val = item.forms[fid];
      if (val && val !== answer && pool.indexOf(val) === -1) pool.push(val);
    });
    var distractors = shuffle(pool).slice(0, 3);
    var options = shuffle([answer].concat(distractors));
    return { item: item, form: form, answer: answer, options: options };
  }

  function speakerSvg() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
  }

  function render() {
    var root = document.getElementById('conj-root');
    if (!root || !state.data) return;
    var bn = isBn();

    if (state.mode === 'table') {
      var rows = filteredItems().map(function (it) {
        return '<tr>' +
          '<td><span class="conj-jp-cell" lang="ja" dir="ltr">' + esc(it.dict) + '</span>' +
          '<div class="conj-reading" lang="ja" dir="ltr">' + esc(it.reading) + '</div>' +
          '<div>' + esc(bn ? it.bn : it.en) + '</div></td>' +
          '<td class="conj-jp-cell" lang="ja" dir="ltr">' + esc(it.forms.masu) + '</td>' +
          '<td class="conj-jp-cell" lang="ja" dir="ltr">' + esc(it.forms.te) + '</td>' +
          '<td class="conj-jp-cell" lang="ja" dir="ltr">' + esc(it.forms.nai) + '</td>' +
          '<td class="conj-jp-cell" lang="ja" dir="ltr">' + esc(it.forms.ta) + '</td>' +
          '<td><button type="button" class="conj-speak-btn" data-speak="' + esc(it.dict) + '" aria-label="' + esc(bn ? 'উচ্চারণ শুনুন' : 'Listen') + '">' + speakerSvg() + '</button></td>' +
        '</tr>';
      }).join('');

      root.innerHTML =
        '<div class="conj-card">' +
          '<div class="conj-table-wrap">' +
            '<table class="conj-table">' +
              '<thead><tr>' +
                '<th>' + esc(bn ? 'শব্দ ও অর্থ' : 'Word & Meaning') + '</th>' +
                '<th>' + esc(bn ? 'ます রূপ' : 'Polite') + '</th>' +
                '<th>' + esc(bn ? 'て রূপ' : 'Te-form') + '</th>' +
                '<th>' + esc(bn ? 'ない রূপ' : 'Negative') + '</th>' +
                '<th>' + esc(bn ? 'た রূপ' : 'Past') + '</th>' +
                '<th>' + esc(bn ? 'অডিও' : 'Audio') + '</th>' +
              '</tr></thead>' +
              '<tbody>' + rows + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';

      root.querySelectorAll('[data-speak]').forEach(function (btn) {
        btn.addEventListener('click', function () { speak(btn.getAttribute('data-speak')); });
      });
      return;
    }

    if (!state.current) state.current = pickQuestion();
    var q = state.current;
    if (!q) {
      root.innerHTML = '<div class="conj-card"><p class="conj-lead">' + esc(bn ? 'কোনো আইটেম পাওয়া যায়নি।' : 'No items found for this group.') + '</p></div>';
      return;
    }

    var optsHtml = q.options.map(function (opt) {
      return '<button type="button" class="conj-opt" lang="ja" dir="ltr" data-opt="' + esc(opt) + '">' + esc(opt) + '</button>';
    }).join('');

    root.innerHTML =
      '<div class="conj-card">' +
        '<div class="conj-stats">' +
          '<span id="conj-score"></span>' +
          '<span id="conj-streak"></span>' +
        '</div>' +
        '<div class="conj-prompt">' +
          '<span class="conj-target-badge">' + esc(bn ? q.form.label_bn : q.form.label_en) + '</span>' +
          '<p class="conj-jp-lg" lang="ja" dir="ltr">' + esc(q.item.dict) + '</p>' +
          '<p class="conj-reading" lang="ja" dir="ltr">' + esc(q.item.reading) + ' · ' + esc(q.item.romaji) + '</p>' +
          '<p class="conj-lead">' + esc(bn ? q.item.bn : q.item.en) + '</p>' +
          '<button type="button" class="conj-speak-btn" id="conj-listen-prompt">' + speakerSvg() + '<span>' + esc(bn ? 'শুনুন' : 'Listen') + '</span></button>' +
        '</div>' +
        '<div class="conj-options">' + optsHtml + '</div>' +
        '<p class="conj-feedback" id="conj-feedback" hidden aria-live="polite"></p>' +
        '<div class="conj-actions">' +
          '<button type="button" class="btn btn--primary" id="conj-next" style="min-height:var(--touch-min)" hidden>' + esc(bn ? 'পরবর্তী প্রশ্ন' : 'Next question') + '</button>' +
        '</div>' +
      '</div>';

    var listenBtn = document.getElementById('conj-listen-prompt');
    if (listenBtn) listenBtn.addEventListener('click', function () { speak(q.item.dict); });

    var options = root.querySelectorAll('[data-opt]');
    var feedback = root.querySelector('#conj-feedback');
    var nextBtn = root.querySelector('#conj-next');

    function updateStats() {
      root.querySelector('#conj-score').textContent = (bn ? 'সঠিক: ' : 'Correct: ') + state.stats.correct + '/' + state.stats.total;
      root.querySelector('#conj-streak').textContent = (bn ? 'ধারাবাহিকতা: ' : 'Streak: ') + state.stats.streak;
    }

    function showAnswer() {
      var ok = state.selectedAnswer === q.answer;
      options.forEach(function (btn) {
        var option = btn.getAttribute('data-opt');
        if (option === q.answer) btn.setAttribute('data-state', 'correct');
        else if (option === state.selectedAnswer) btn.setAttribute('data-state', 'wrong');
      });
      feedback.textContent = (ok ? (bn ? 'সঠিক! ' : 'Correct! ') : (bn ? 'সঠিক উত্তর: ' + q.answer + ' — ' : 'Answer: ' + q.answer + ' — ')) +
        (bn ? q.form.rule_bn : q.form.rule_en);
      feedback.hidden = false;
      nextBtn.hidden = false;
    }

    updateStats();
    if (state.selectedAnswer !== null) showAnswer();

    options.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (state.selectedAnswer !== null) return;
        state.selectedAnswer = btn.getAttribute('data-opt');
        state.stats.total += 1;
        if (state.selectedAnswer === q.answer) {
          state.stats.correct += 1;
          state.stats.streak += 1;
        } else {
          state.stats.streak = 0;
        }
        saveStats();
        updateStats();
        showAnswer();
        speak(q.answer);
      });
    });

    nextBtn.addEventListener('click', function () {
      state.selectedAnswer = null;
      state.current = pickQuestion();
      render();
    });
  }

  function bindToolbar() {
    document.querySelectorAll('[data-conj-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mode = btn.getAttribute('data-conj-mode');
        document.querySelectorAll('[data-conj-mode]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        render();
      });
    });
    document.querySelectorAll('[data-conj-group]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.group = btn.getAttribute('data-conj-group');
        state.current = null;
        state.selectedAnswer = null;
        document.querySelectorAll('[data-conj-group]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        render();
      });
    });
  }

  async function init() {
    loadStats();
    bindToolbar();
    try {
      var res = await fetch('data/conjugation/core.json');
      state.data = await res.json();
      render();
    } catch (err) {
      var root = document.getElementById('conj-root');
      if (root) root.innerHTML = '<div class="conj-card"><p class="conj-lead">Failed to load conjugation dataset.</p></div>';
    }
    var obs = new MutationObserver(function () { render(); });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
