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
    const blob = ((q.prompt || '') + ' ' + (q.script || '') + ' ' + (q.options || []).join(' '));
    if (/ボールペン|えんぴつ|けしゴム|じしょ|ノート|テスト/.test(blob)) {
      return {
        kind: 'stationery',
        en: 'Exam kit reference (pen, eraser, dictionary)',
        bn: 'পরীক্ষার উপকরণ রেফারেন্স (কলম, ইরেজার, অভিধান)',
        svg: '<rect x="18" y="16" width="58" height="44" rx="6"/><line x1="28" y1="28" x2="66" y2="28"/><line x1="28" y1="40" x2="58" y2="40"/><path d="M108 54l32-32 8 8-32 32-12 4z"/><rect x="176" y="24" width="46" height="28" rx="5"/><line x1="196" y1="24" x2="196" y2="52"/>'
      };
    }
    if (/スーパー|たまご|ぎゅうにゅう|パン|さとう|買/.test(blob)) {
      return {
        kind: 'grocery',
        en: 'Shopping list reference',
        bn: 'কেনাকাটার তালিকা রেফারেন্স',
        svg: '<path d="M34 24h76l-8 36H42z"/><path d="M54 24v-6a18 18 0 0 1 36 0v6"/><circle cx="152" cy="42" r="14"/><rect x="184" y="22" width="30" height="38" rx="4"/>'
      };
    }
    if (/よやく|レストラン|四人|五人|テーブル/.test(blob)) {
      return {
        kind: 'restaurant',
        en: 'Restaurant reservation reference',
        bn: 'রেস্তোরাঁ বুকিং রেফারেন্স',
        svg: '<rect x="34" y="34" width="84" height="14" rx="4"/><line x1="46" y1="48" x2="46" y2="62"/><line x1="106" y1="48" x2="106" y2="62"/><circle cx="164" cy="30" r="8"/><circle cx="192" cy="30" r="8"/><path d="M150 56c0-8 6-12 14-12s14 4 14 12M178 56c0-8 6-12 14-12s14 4 14 12"/>'
      };
    }
    if (/パーティー|そうじ|いす|おさら|のみもの/.test(blob)) {
      return {
        kind: 'party',
        en: 'Room & party preparation reference',
        bn: 'কক্ষ ও পার্টি প্রস্তুতি রেফারেন্স',
        svg: '<rect x="26" y="24" width="52" height="36" rx="6"/><line x1="36" y1="60" x2="36" y2="68"/><line x1="68" y1="60" x2="68" y2="68"/><circle cx="122" cy="42" r="18"/><path d="M168 22h28l-4 38h-20z"/>'
      };
    }
    if (/かさ|傘/.test(blob)) {
      return {
        kind: 'umbrella',
        en: 'Umbrella comparison reference',
        bn: 'ছাতার তুলনা রেফারেন্স',
        svg: '<path d="M36 42a24 24 0 0 1 48 0z"/><path d="M60 42v18a4 4 0 0 1-8 0"/><path d="M108 42a24 24 0 0 1 48 0z"/><path d="M132 42v18a4 4 0 0 1-8 0"/><path d="M180 42a20 20 0 0 1 40 0z"/><path d="M200 42v16a4 4 0 0 1-8 0"/>'
      };
    }
    if (/えき|駅|五時|六時|時|しんかんせん|切符/.test(blob)) {
      return {
        kind: 'schedule',
        en: 'Time & station meetup reference',
        bn: 'সময় ও স্টেশন সাক্ষাৎ রেফারেন্স',
        svg: '<circle cx="62" cy="40" r="22"/><path d="M62 28v12l9 6"/><rect x="122" y="22" width="96" height="36" rx="8"/><line x1="138" y1="36" x2="202" y2="36"/><line x1="138" y1="46" x2="178" y2="46"/>'
      };
    }
    return {
      kind: 'dialogue',
      en: 'Listening conversation scene',
      bn: 'শ্রবণ কথোপকথন দৃশ্য',
      svg: '<circle cx="64" cy="30" r="10"/><path d="M46 58c0-10 8-16 18-16s18 6 18 16"/><circle cx="176" cy="30" r="10"/><path d="M158 58c0-10 8-16 18-16s18 6 18 16"/><path d="M98 32h44M106 42h28"/>'
    };
  }

  function renderIllustration(q, bn) {
    if (!q || (q.section !== 'listening' && !q.illustration)) return null;
    const scene = inferSceneFromQuestion(q);
    const fig = document.createElement('figure');
    fig.className = 'ex-figure';
    fig.innerHTML =
      '<svg viewBox="0 0 240 76" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' +
      (bn ? scene.bn : scene.en) + '">' + scene.svg + '</svg>' +
      '<figcaption>' + (bn ? scene.bn : scene.en) + '</figcaption>';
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
          bus.speakTTS(line.text || '', baseRate, token, next);
        });
      } else {
        bus.speakTTS(line.text || '', baseRate, token, next);
      }
    }
    next();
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
      state.answers = {};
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
      state.answers = {};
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
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'ex-btn ex-btn-primary';
        playBtn.textContent = bn ? '🔊 শ্রবণ অডিও শুনুন' : '🔊 Play Listening Audio';
        const linesBox = document.createElement('div');
        linesBox.className = 'ex-lines';
        const rawLines = Array.isArray(q.lines) && q.lines.length ? q.lines : [{ speaker: '', text: q.script }];
        rawLines.forEach(function (ln) {
          const d = document.createElement('div');
          d.className = 'ex-line';
          d.textContent = (ln.speaker ? ln.speaker + '：' : '') + ln.text;
          linesBox.appendChild(d);
        });
        playBtn.addEventListener('click', function () { speakRoleLines(q, linesBox, playBtn, bn); });
        card.appendChild(playBtn);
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
