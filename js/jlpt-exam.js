(function () {
  'use strict';

  const RESULTS_KEY = 'jpclub_exam_results';
  const TRACKS_KEY = 'jpclub_track_progress';
  const PREFS_KEY = 'jpclub_prefs';

  const SECTION_LABELS = {
    vocab: { en: 'Vocab (語彙)', bn: 'শব্দভান্ডার (語彙)' },
    grammar: { en: 'Grammar (文法)', bn: 'ব্যাকরণ (文法)' },
    reading: { en: 'Reading (読解)', bn: 'পাঠবোধ (読解)' },
    listening: { en: 'Listening (聴解)', bn: 'শ্রবণ (聴解)' }
  };

  const state = {
    mode: 'exams',
    level: 'N5',
    timed: true,
    levelIndexes: {},
    trackCatalog: null,
    activeExam: null,
    activeSection: 'all',
    answers: {},
    timerId: null,
    remainingSec: 0,
    results: loadJSON(RESULTS_KEY, {}),
    trackProgress: loadJSON(TRACKS_KEY, {})
  };

  const els = {
    tabs: Array.from(document.querySelectorAll('.ex-tab')),
    levelBar: document.getElementById('ex-level-bar'),
    chips: Array.from(document.querySelectorAll('.ex-chip')),
    timedToggle: document.getElementById('ex-timed-toggle'),
    timerPill: document.getElementById('ex-timer-pill'),
    passedPill: document.getElementById('ex-passed-pill'),
    lobby: document.getElementById('ex-lobby'),
    runner: document.getElementById('ex-runner'),
    result: document.getElementById('ex-result')
  };

  function loadJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function isBn() {
    return (document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') || 'en').startsWith('bn');
  }

  function getRate() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Number(p.audioRate) || 1.0;
    } catch (_) {
      return 1.0;
    }
  }


  const EX_SVG = {
    speaker: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
  };

  function inferSceneFromQuestion(q) {
    const prompt = String(q.prompt || '');
    const blob = (prompt + ' ' + (q.script || '') + ' ' + (q.options || []).join(' '));

    function matchRules(text) {
      if (/ごみ|ゴミ|もえる|燃える|プラスチック|分別|しげん/.test(text)) {
        return { img: 'assets/img/scenes/dialogue.jpg', en: 'Household rules & sorting reference', bn: 'বাসার নিয়ম ও ময়লা আলাদা করার রেফারেন্স' };
      }
      if (/えき|駅|待ち合わせ|あいますか|会いますか|しんかんせん|切符|でんしゃ|電車/.test(text)) {
        return { img: 'assets/img/scenes/schedule.jpg', en: 'Station & schedule reference', bn: 'স্টেশন ও সময়সূচি রেফারেন্স' };
      }
      if (/ボールペン|えんぴつ|けしゴム|じしょ|ノート|テスト/.test(text)) {
        return { img: 'assets/img/scenes/stationery.jpg', en: 'Exam kit reference', bn: 'পরীক্ষার উপকরণ রেফারেন্স' };
      }
      if (/スーパー|たまご|ぎゅうにゅう|パン|さとう|買/.test(text)) {
        return { img: 'assets/img/scenes/grocery.jpg', en: 'Shopping list reference', bn: 'কেনাকাটার তালিকা রেফারেন্স' };
      }
      if (/よやく|レストラン|テーブル|パーティー|ちゅうもん|注文/.test(text)) {
        return { img: 'assets/img/scenes/restaurant.jpg', en: 'Restaurant & seating reference', bn: 'রেস্তোরাঁ ও আসন রেফারেন্স' };
      }
      if (/かさ|傘/.test(text)) {
        return { img: 'assets/img/scenes/umbrella.jpg', en: 'Umbrella comparison reference', bn: 'ছাতার তুলনা রেফারেন্স' };
      }
      if (/病院|びょういん|くすり|薬|ねつ|熱/.test(text)) {
        return { img: 'assets/img/scenes/clinic.jpg', en: 'Clinic consultation reference', bn: 'ক্লিনিক পরামর্শ রেফারেন্স' };
      }
      if (/コンビニ|べんとう|弁当/.test(text)) {
        return { img: 'assets/img/scenes/store.jpg', en: 'Convenience store reference', bn: 'কনবিনি রেফারেন্স' };
      }
      if (/五時|六時|七時|八時|九時|なんじ|何時/.test(text)) {
        return { img: 'assets/img/scenes/schedule.jpg', en: 'Time & schedule reference', bn: 'সময় ও সময়সূচি রেফারেন্স' };
      }
      return null;
    }

    return matchRules(prompt) || matchRules(blob) || {
      img: 'assets/img/scenes/dialogue.jpg',
      en: 'Listening conversation scene',
      bn: 'শ্রবণ কথোপকথন দৃশ্য'
    };
  }

  function renderIllustration(q, bn) {
    if (!q || (q.section !== 'listening' && !q.illustration)) return null;
    const scene = inferSceneFromQuestion(q);
    const fig = document.createElement('figure');
    fig.className = 'ex-figure';
    const img = document.createElement('img');
    img.className = 'ex-scene-img';
    img.src = scene.img;
    img.alt = bn ? scene.bn : scene.en;
    img.loading = 'lazy';
    const cap = document.createElement('figcaption');
    cap.textContent = bn ? scene.bn : scene.en;
    fig.appendChild(img);
    fig.appendChild(cap);
    return fig;
  }

  function speakRoleLines(q, container, playBtn, bn) {
    const bus = window.JPClubAudioBus;
    if (!bus) return;
    if (playBtn && playBtn.dataset.playing === '1') {
      bus.stopAll();
      return;
    }

    const rowEls = container ? Array.from(container.querySelectorAll('.ex-line')) : [];
    const setIdle = function () {
      rowEls.forEach(function (el) { el.classList.remove('is-speaking'); });
      if (playBtn) {
        playBtn.dataset.playing = '0';
        playBtn.innerHTML = EX_SVG.speaker + '<span>' + (bn ? 'অডিও শুনুন' : 'Play Listening Audio') + '</span>';
      }
    };

    const token = bus.claim(setIdle);
    if (playBtn) {
      playBtn.dataset.playing = '1';
      playBtn.innerHTML = EX_SVG.stop + '<span>' + (bn ? 'থামান' : 'Stop Audio') + '</span>';
    }

    const lines = Array.isArray(q.lines) && q.lines.length
      ? q.lines
      : [{ role: 'narrator', speaker: '', text: q.script || '' }];
    const baseRate = getRate();

    let i = 0;
    function next() {
      if (!bus.isCurrent(token)) return;
      rowEls.forEach(function (el, idx) { el.classList.toggle('is-speaking', idx === i); });
      if (i >= lines.length) {
        setIdle();
        return;
      }
      const line = lines[i++];
      if (!line.text && !line.audio) return next();
      if (line.audio) {
        bus.playUrl(line.audio, baseRate, token, next, function () {
          bus.speakTTS(stripSpeakerPrefix(line.text || ''), baseRate, token, next);
        });
      } else {
        bus.speakTTS(stripSpeakerPrefix(line.text || ''), baseRate, token, next);
      }
    }
    next();
  }

  function stripSpeakerPrefix(txt) {
    return String(txt || '')
      .replace(/^\s*(?:[\(（][^\)）]{1,8}[\)）]\s*)?[^:\uFF1A\n]{1,10}[:\uFF1A]\s*/u, '')
      .trim();
  }

  function speak(text) {
    if (!window.JPClubAudioBus) return;
    const tok = window.JPClubAudioBus.claim();
    window.JPClubAudioBus.speakTTS(text, getRate(), tok);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    els.timerPill.hidden = true;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function startTimer(minutes) {
    stopTimer();
    if (!state.timed) return;
    state.remainingSec = minutes * 60;
    els.timerPill.hidden = false;
    els.timerPill.textContent = formatTime(state.remainingSec);
    state.timerId = setInterval(function () {
      state.remainingSec -= 1;
      if (state.remainingSec <= 0) {
        stopTimer();
        submitExam();
        return;
      }
      els.timerPill.textContent = formatTime(state.remainingSec);
    }, 1000);
  }

  function updatePassedPill() {
    const passed = Object.keys(state.results).filter(function (id) {
      return state.results[id] && state.results[id].passed;
    }).length;
    els.passedPill.textContent = passed + (isBn() ? 'টি পাস' : ' Passed');
  }

  async function fetchLevelIndex(level) {
    if (state.levelIndexes[level]) return state.levelIndexes[level];
    try {
      const r = await fetch('data/exams/' + level.toLowerCase() + '-index.json?v=' + Date.now());
      if (!r.ok) return { sets: [] };
      const d = await r.json();
      state.levelIndexes[level] = d;
      return d;
    } catch (_) {
      return { sets: [] };
    }
  }

  async function fetchTrackCatalog() {
    if (state.trackCatalog) return state.trackCatalog;
    try {
      const r = await fetch('data/tracks/index.json?v=' + Date.now());
      if (!r.ok) return null;
      state.trackCatalog = await r.json();
      return state.trackCatalog;
    } catch (_) {
      return null;
    }
  }

  function showLobby() {
    stopTimer();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    state.activeExam = null;
    els.runner.hidden = true;
    els.result.hidden = true;
    els.lobby.hidden = false;
    els.levelBar.hidden = false;
    renderLobby();
  }

  async function renderLobby() {
    const bn = isBn();
    els.lobby.innerHTML = '';

    if (state.mode === 'tracks') {
      const cat = await fetchTrackCatalog();
      const tracks = cat && Array.isArray(cat.tracks)
        ? cat.tracks.filter(function (t) { return t.level === state.level; })
        : [];
      if (!tracks.length) {
        const empty = document.createElement('div');
        empty.className = 'ex-card';
        empty.textContent = bn
          ? 'এই লেভেলের স্কিল ট্র্যাক (Part 2) এখনো যুক্ত হয়নি।'
          : 'Modular Skill Tracks for this level load in Part 2.';
        els.lobby.appendChild(empty);
        return;
      }
      tracks.forEach(function (tr) {
        const done = Boolean(state.trackProgress[tr.id] && state.trackProgress[tr.id].passed);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'ex-card' + (done ? ' is-passed' : '');
        card.innerHTML =
          '<div class="ex-card-top">' +
            '<span class="ex-badge">' + tr.level + ' · ' + (bn ? tr.skill_bn : tr.skill_en) + '</span>' +
            (done ? '<span class="ex-status">' + (bn ? '✓ সম্পন্ন' : '✓ Done') + '</span>' : '') +
          '</div>' +
          '<div class="ex-card-title"></div>' +
          '<div class="ex-card-meta"></div>';
        card.querySelector('.ex-card-title').textContent = bn ? tr.title_bn : tr.title_en;
        card.querySelector('.ex-card-meta').textContent = tr.questionCount + (bn ? 'টি অনুশীলন প্রশ্ন' : ' drill items');
        card.addEventListener('click', function () { startTrack(tr); });
        els.lobby.appendChild(card);
      });
      return;
    }

    const idxData = await fetchLevelIndex(state.level);
    const sets = idxData.sets || [];
    const frag = document.createDocumentFragment();
    sets.forEach(function (s) {
      const prev = state.results[s.id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ex-card' + (prev && prev.passed ? ' is-passed' : '');

      const top = document.createElement('div');
      top.className = 'ex-card-top';
      const badge = document.createElement('span');
      badge.className = 'ex-badge';
      badge.textContent = state.level + ' · ' + s.set.replace('_', ' ');
      top.appendChild(badge);

      if (prev) {
        const st = document.createElement('span');
        st.className = 'ex-status';
        st.textContent = (prev.passed ? '✓ ' : '') + prev.totalPct + '%';
        top.appendChild(st);
      }

      const title = document.createElement('div');
      title.className = 'ex-card-title';
      title.textContent = bn ? s.label_bn : s.label_en;

      const meta = document.createElement('div');
      meta.className = 'ex-card-meta';
      meta.textContent = s.questionCount + (bn ? 'টি প্রশ্ন · ' : ' questions · ') + s.minutes + (bn ? ' মিনিট' : ' min');

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(meta);
      card.addEventListener('click', function () { startExam(s); });
      frag.appendChild(card);
    });
    els.lobby.appendChild(frag);
  }

  async function startExam(meta) {
    try {
      const r = await fetch('data/exams/' + meta.file + '?v=' + Date.now());
      const exam = await r.json();
      exam._isTrack = false;
      state.activeExam = exam;
      state.activeSection = 'all';
      state.answers = {}; state.revealedScripts = {};
      els.lobby.hidden = true;
      els.levelBar.hidden = true;
      els.result.hidden = true;
      els.runner.hidden = false;
      startTimer(exam.minutes);
      renderRunner();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      showLobby();
    }
  }

  async function startTrack(meta) {
    try {
      const r = await fetch('data/tracks/' + meta.file + '?v=' + Date.now());
      const tr = await r.json();
      tr._isTrack = true;
      state.activeExam = tr;
      state.activeSection = 'all';
      state.answers = {}; state.revealedScripts = {};
      els.lobby.hidden = true;
      els.levelBar.hidden = true;
      els.result.hidden = true;
      els.runner.hidden = false;
      stopTimer();
      renderRunner();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      showLobby();
    }
  }

  function renderRunner() {
    const exam = state.activeExam;
    if (!exam) return;
    const bn = isBn();
    els.runner.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'ex-bar';

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'ex-btn';
    exitBtn.textContent = bn ? '← তালিকায় ফিরুন' : '← Back';
    exitBtn.addEventListener('click', showLobby);

    const answeredCount = Object.keys(state.answers).length;
    const subBtn = document.createElement('button');
    subBtn.type = 'button';
    subBtn.className = 'ex-btn ex-btn-primary';
    subBtn.textContent = (bn ? 'জমা দিন (' : 'Submit (') + answeredCount + '/' + exam.questions.length + ')';
    subBtn.addEventListener('click', submitExam);

    bar.appendChild(exitBtn);
    bar.appendChild(subBtn);
    els.runner.appendChild(bar);

    const sectionsPresent = [];
    exam.questions.forEach(function (q) {
      if (sectionsPresent.indexOf(q.section) === -1) sectionsPresent.push(q.section);
    });

    if (sectionsPresent.length > 1) {
      const stabs = document.createElement('div');
      stabs.className = 'ex-sec-tabs';
      ['all'].concat(sectionsPresent).forEach(function (sec) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ex-chip' + (state.activeSection === sec ? ' is-active' : '');
        b.textContent = sec === 'all'
          ? (bn ? 'সব বিভাগ' : 'All Sections')
          : (bn ? SECTION_LABELS[sec].bn : SECTION_LABELS[sec].en);
        b.addEventListener('click', function () {
          state.activeSection = sec;
          renderRunner();
        });
        stabs.appendChild(b);
      });
      els.runner.appendChild(stabs);
    }

    const list = state.activeSection === 'all'
      ? exam.questions
      : exam.questions.filter(function (q) { return q.section === state.activeSection; });

    list.forEach(function (q) {
      const card = document.createElement('article');
      card.className = 'ex-q-card';

      const head = document.createElement('div');
      head.className = 'ex-q-head';
      const secLbl = SECTION_LABELS[q.section] ? (bn ? SECTION_LABELS[q.section].bn : SECTION_LABELS[q.section].en) : q.section;
      head.textContent = 'Q' + q.num + ' · ' + secLbl;
      card.appendChild(head);

      if (q.section === 'listening' && q.script) {
        state.revealedScripts = state.revealedScripts || {};
        const isShown = Boolean(state.revealedScripts[q.num]);

        const controlsRow = document.createElement('div');
        controlsRow.className = 'ex-listening-controls';

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'ex-btn ex-btn-primary';
        playBtn.innerHTML = EX_SVG.speaker + '<span data-en="Play Listening Audio" data-bn="শ্রবণ অডিও শুনুন">' + (bn ? 'শ্রবণ অডিও শুনুন' : 'Play Listening Audio') + '</span>';

        const scriptBtn = document.createElement('button');
        scriptBtn.type = 'button';
        scriptBtn.className = 'ex-btn ex-script-toggle';
        const syncScriptBtn = function (open) {
          const curBn = isBn();
          const enTxt = open ? 'Hide Script' : 'Show Script';
          const bnTxt = open ? 'স্ক্রিপ্ট লুকান' : 'স্ক্রিপ্ট দেখুন';
          scriptBtn.setAttribute('aria-expanded', String(open));
          scriptBtn.innerHTML =
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' +
            '<span data-en="' + enTxt + '" data-bn="' + bnTxt + '">' + (curBn ? bnTxt : enTxt) + '</span>';
        };
        syncScriptBtn(isShown);

        const linesBox = document.createElement('div');
        linesBox.className = 'ex-lines';
        linesBox.hidden = !isShown;
        const rawLines = Array.isArray(q.lines) && q.lines.length ? q.lines : [{ speaker: '', text: q.script }];
        rawLines.forEach(function (ln) {
          const d = document.createElement('div');
          d.className = 'ex-line';
          d.textContent = (ln.speaker ? ln.speaker + '：' : '') + ln.text;
          linesBox.appendChild(d);
        });

        playBtn.addEventListener('click', function () { speakRoleLines(q, linesBox, playBtn, isBn()); });
        scriptBtn.addEventListener('click', function () {
          const nextOpen = !Boolean(state.revealedScripts[q.num]);
          state.revealedScripts[q.num] = nextOpen;
          linesBox.hidden = !nextOpen;
          syncScriptBtn(nextOpen);
        });

        controlsRow.appendChild(playBtn);
        controlsRow.appendChild(scriptBtn);
        card.appendChild(controlsRow);

        const fig = renderIllustration(q, bn);
        if (fig) card.appendChild(fig);
        card.appendChild(linesBox);
      }

      const pr = document.createElement('div');
      pr.className = 'ex-q-prompt';
      pr.textContent = q.prompt;
      card.appendChild(pr);

      const opts = document.createElement('div');
      opts.className = 'ex-opts';
      q.options.forEach(function (optText, idx) {
        const ob = document.createElement('button');
        ob.type = 'button';
        ob.className = 'ex-opt' + (state.answers[q.num] === idx ? ' is-selected' : '');
        ob.textContent = 'ABCD'[idx] + '. ' + optText;
        ob.addEventListener('click', function () {
          state.answers[q.num] = idx;
          renderRunner();
        });
        opts.appendChild(ob);
      });
      card.appendChild(opts);
      els.runner.appendChild(card);
    });
  }

  function submitExam() {
    const exam = state.activeExam;
    if (!exam) return;
    stopTimer();
    const bn = isBn();

    const secStats = {};
    let totalRight = 0;
    exam.questions.forEach(function (q) {
      if (!secStats[q.section]) secStats[q.section] = { right: 0, total: 0 };
      secStats[q.section].total += 1;
      if (state.answers[q.num] === q.answer) {
        secStats[q.section].right += 1;
        totalRight += 1;
      }
    });

    const totalPct = Math.round((totalRight / exam.questions.length) * 100);
    const minTotal = exam.passTotalPct || 50;
    const minSec = exam.passSectionPct || 32;
    let allSecPass = true;
    Object.keys(secStats).forEach(function (sec) {
      const pct = Math.round((secStats[sec].right / secStats[sec].total) * 100);
      secStats[sec].pct = pct;
      if (pct < minSec) allSecPass = false;
    });

    const passed = totalPct >= minTotal && (exam._isTrack ? true : allSecPass);
    const record = {
      id: exam.id,
      level: exam.level,
      totalRight: totalRight,
      totalQuestions: exam.questions.length,
      totalPct: totalPct,
      passed: passed,
      updatedAt: Date.now()
    };

    if (exam._isTrack) {
      state.trackProgress[exam.id] = record;
      localStorage.setItem(TRACKS_KEY, JSON.stringify(state.trackProgress));
    } else {
      state.results[exam.id] = record;
      localStorage.setItem(RESULTS_KEY, JSON.stringify(state.results));
      updatePassedPill();
    }

    els.runner.hidden = true;
    els.result.hidden = false;
    els.result.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = 'ex-score-banner ' + (passed ? 'is-pass' : 'is-fail');
    banner.innerHTML =
      '<h2>' + (passed ? (bn ? '🎉 উত্তীর্ণ (PASS)' : '🎉 PASS') : (bn ? 'অনুশীলন চালিয়ে যান (NOT PASSED)' : 'KEEP PRACTICING (NOT PASSED)')) + '</h2>' +
      '<p>' + totalRight + ' / ' + exam.questions.length + ' (' + totalPct + '%) · ' +
        (bn ? 'পাস থ্রেশহোল্ড: মোট ' + minTotal + '% এবং প্রতিটি বিভাগে ' + minSec + '%' : 'Pass cutoff: ' + minTotal + '% total & ' + minSec + '% per section') +
      '</p>';
    els.result.appendChild(banner);

    const bGrid = document.createElement('div');
    bGrid.className = 'ex-breakdown';
    Object.keys(secStats).forEach(function (sec) {
      const st = secStats[sec];
      const box = document.createElement('div');
      box.className = 'ex-stat';
      const lbl = SECTION_LABELS[sec] ? (bn ? SECTION_LABELS[sec].bn : SECTION_LABELS[sec].en) : sec;
      box.innerHTML = '<span>' + lbl + '</span><strong>' + st.right + '/' + st.total + ' (' + st.pct + '%)</strong>';
      bGrid.appendChild(box);
    });
    els.result.appendChild(bGrid);

    const bar = document.createElement('div');
    bar.className = 'ex-bar';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'ex-btn ex-btn-primary';
    backBtn.textContent = bn ? '← সব পরীক্ষায় ফিরুন' : '← Back to Lobby';
    backBtn.addEventListener('click', showLobby);
    bar.appendChild(backBtn);
    els.result.appendChild(bar);

    exam.questions.forEach(function (q) {
      const card = document.createElement('article');
      card.className = 'ex-q-card';
      const chosen = state.answers[q.num];

      const head = document.createElement('div');
      head.className = 'ex-q-head';
      head.textContent = 'Q' + q.num + ' · ' + (chosen === q.answer ? '✓' : '✕');
      card.appendChild(head);

      const pr = document.createElement('div');
      pr.className = 'ex-q-prompt';
      pr.textContent = q.prompt;
      card.appendChild(pr);

      if (q.script) {
        const sc = document.createElement('div');
        sc.className = 'ex-exp';
        sc.textContent = (bn ? 'শ্রবণ স্ক্রিপ্ট: ' : 'Transcript: ') + q.script;
        card.appendChild(sc);
      }

      const opts = document.createElement('div');
      opts.className = 'ex-opts';
      q.options.forEach(function (optText, idx) {
        const ob = document.createElement('div');
        ob.className = 'ex-opt';
        if (idx === q.answer) ob.classList.add('is-right');
        else if (idx === chosen) ob.classList.add('is-wrong');
        ob.textContent = 'ABCD'[idx] + '. ' + optText;
        opts.appendChild(ob);
      });
      card.appendChild(opts);

      if (q.explanation) {
        const exp = document.createElement('div');
        exp.className = 'ex-exp';
        exp.textContent = q.explanation;
        card.appendChild(exp);
      }
      els.result.appendChild(card);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  els.tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.mode = btn.dataset.mode;
      els.tabs.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      showLobby();
    });
  });

  els.chips.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.level = btn.dataset.level;
      els.chips.forEach(function (c) { c.classList.toggle('is-active', c === btn); });
      renderLobby();
    });
  });

  els.timedToggle.addEventListener('change', function () {
    state.timed = els.timedToggle.checked;
  });

  window.addEventListener('languageChanged', function () {
    updatePassedPill();
    if (!els.lobby.hidden) renderLobby();
    else if (!els.runner.hidden) renderRunner();
  });

  window.addEventListener('pagehide', stopTimer);

  document.addEventListener('DOMContentLoaded', function () {
    updatePassedPill();
    showLobby();
  });
})();
