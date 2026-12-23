/* Phase 4 — Moon Live Voice Partner & JLPT N5-N1 Coach
 * Full-duplex barge-in (tap + hands-free VAD), live SpeechRecognition,
 * Supabase Edge Function + smart offline N5-N1 fallback, unified speaking log.
 */
(function () {
  'use strict';

  var PREFS_KEY = 'jpclub_tutor_prefs';
  var SPEAK_LOG_KEY = 'nihongo_speak_log';
  var SPEAK_META_KEY = 'nihongo_speak_meta';
  var LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
  var MODES = [
    { id: 'partner', en: 'Speaking Partner', bn: '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u09AA\u09BE\u09B0\u09CD\u099F\u09A8\u09BE\u09B0' },
    { id: 'coach',   en: 'JLPT Level Coach', bn: 'JLPT \u09B2\u09C7\u09AD\u09C7\u09B2 \u0995\u09CB\u099A' }
  ];

  var DEFAULT_TOPICS = {
    interview: { en: 'Part-time interview', bn: '\u09AA\u09BE\u09B0\u09CD\u099F-\u099F\u09BE\u0987\u09AE \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09AD\u09BF\u0989' },
    free:      { en: 'Free talk',           bn: '\u09AB\u09CD\u09B0\u09BF \u0986\u09B2\u09BE\u09AA' },
    intro:     { en: 'Self-introduction',   bn: '\u09A8\u09BF\u099C\u09C7\u09B0 \u09AA\u09B0\u09BF\u099A\u09AF\u09BC' },
    hobby:     { en: 'Hobbies',             bn: '\u09B6\u0996' },
    food:      { en: 'Food',                bn: '\u0996\u09BE\u09AC\u09BE\u09B0' },
    daily:     { en: 'Daily needs',         bn: '\u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8' },
    weather:   { en: 'Weather',             bn: '\u0986\u09AC\u09B9\u09BE\u0993\u09AF\u09BC\u09BE' }
  };

  var OPENERS = {
    interview: {
      N5: {
        jp: '\u3053\u3093\u306B\u3061\u306F\u3001\u79C1\u306F\u30E0\u30FC\u30F3\u3067\u3059\u3002\n\u4ECA\u65E5\u306F\u4F55\u3092\u3057\u307E\u3057\u305F\u304B\uFF1F',
        ruby: '\u3053\u3093\u306B\u3061\u306F\u3001<ruby>\u79C1<rt>\u308F\u305F\u3057</rt></ruby>\u306F\u30E0\u30FC\u30F3\u3067\u3059\u3002\n<ruby>\u4ECA\u65E5<rt>\u304D\u3087\u3046</rt></ruby>\u306F<ruby>\u4F55<rt>\u306A\u306B</rt></ruby>\u3092\u3057\u307E\u3057\u305F\u304B\uFF1F',
        en: "Hello, I'm Moon. What did you do today?",
        bn: '\u09B9\u09CD\u09AF\u09BE\u09B2\u09CB, \u0986\u09AE\u09BF \u09AE\u09C1\u09A8\u0964 \u0986\u099C \u0986\u09AA\u09A8\u09BF \u0995\u09C0 \u0995\u09B0\u09C7\u099B\u09C7\u09A8?',
        candidates: [
          { jp: '\u306F\u3058\u3081\u307E\u3057\u3066\u3001\u30D3\u30AD\u3067\u3059\u3002\u65E5\u672C\u8A9E\u3092\u52C9\u5F37\u3057\u307E\u3057\u305F\u3002', en: 'Nice to meet you. I studied Japanese.', bn: '\u09AA\u09B0\u09BF\u099A\u09BF\u09A4 \u09B9\u09AF\u09BC\u09C7 \u09AD\u09BE\u09B2\u09CB \u09B2\u09BE\u0997\u09B2\u0964 \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u09AA\u09A1\u09BC\u09C7\u099B\u09BF\u0964' },
          { jp: '\u30A2\u30EB\u30D0\u30A4\u30C8\u306E\u9762\u63A5\u3092\u7DF4\u7FD2\u3057\u305F\u3044\u3067\u3059\u3002', en: 'I want to practice a part-time interview.', bn: '\u0986\u09AE\u09BF \u09AA\u09BE\u09B0\u09CD\u099F-\u099F\u09BE\u0987\u09AE \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09AD\u09BF\u0989 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09A4\u09C7 \u099A\u09BE\u0987\u0964' },
          { jp: '\u9031\u306B\u4E09\u65E5\u50CD\u3051\u307E\u3059\u3002', en: 'I can work three days a week.', bn: '\u0986\u09AE\u09BF \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9\u09C7 \u09A4\u09BF\u09A8 \u09A6\u09BF\u09A8 \u0995\u09BE\u099C \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09BF\u0964' }
        ]
      }
    }
  };

  var state = {
    phase: 'idle',
    level: detectDefaultLevel(),
    mode: 'partner',
    topic: 'interview',
    voiceKey: '',
    speed: 1.0,
    handsFree: true,
    micEnabled: true,
    showTranslation: true,
    turnEpoch: 0,
    abortCtrl: null,
    history: [],
    lastTurn: null,
    spokenPrefix: '',
    sessionStartMs: Date.now(),
    loggedSeconds: 0,
    timerId: null,
    recognition: null,
    recognizing: false,
    interimText: '',
    silenceTimer: null,
    vadStream: null,
    vadCtx: null,
    vadAnalyser: null,
    vadRaf: null,
    vadHighSince: 0
  };

  var els = {};

  function detectDefaultLevel() {
    try {
      var saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (saved && LEVELS.indexOf(saved.level) !== -1) return saved.level;
      var pl = JSON.parse(localStorage.getItem('jpclub_placement') || localStorage.getItem('nihongo_placement') || 'null');
      if (pl && LEVELS.indexOf(pl.level) !== -1) return pl.level;
    } catch (_) {}
    return 'N5';
  }

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (!p || typeof p !== 'object') return;
      if (LEVELS.indexOf(p.level) !== -1) state.level = p.level;
      if (p.mode === 'partner' || p.mode === 'coach') state.mode = p.mode;
      if (p.topic && getTopics()[p.topic]) state.topic = p.topic;
      if (typeof p.voiceKey === 'string') state.voiceKey = p.voiceKey;
      if (isFinite(Number(p.speed))) state.speed = Math.max(0.7, Math.min(1.3, Number(p.speed)));
      if (typeof p.handsFree === 'boolean') state.handsFree = p.handsFree;
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        level: state.level,
        mode: state.mode,
        topic: state.topic,
        voiceKey: state.voiceKey,
        speed: state.speed,
        handsFree: state.handsFree,
        updatedAt: Date.now()
      }));
    } catch (_) {}
  }

  function isBn() {
    try {
      var ui = localStorage.getItem('nihongo_ui_lang') || localStorage.getItem('nihongo_lang') || document.documentElement.lang || 'en';
      return String(ui).toLowerCase().indexOf('bn') === 0;
    } catch (_) {
      return false;
    }
  }

  function getTopics() {
    return (window.TUTOR_DATA && window.TUTOR_DATA.topics) || DEFAULT_TOPICS;
  }

  function formatMMSS(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function flushSpeakingLog() {
    var totalElapsed = Math.floor((Date.now() - state.sessionStartMs) / 1000);
    var delta = totalElapsed - state.loggedSeconds;
    if (delta < 3) return;
    state.loggedSeconds = totalElapsed;

    if (window.JPClubSpeakingLog && typeof window.JPClubSpeakingLog.addSeconds === 'function') {
      window.JPClubSpeakingLog.addSeconds(delta);
      return;
    }

    try {
      var now = new Date();
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
      var yD = new Date(now.getTime()); yD.setDate(yD.getDate() - 1);
      var yest = yD.getFullYear() + '-' + pad(yD.getMonth() + 1) + '-' + pad(yD.getDate());
      var lg = JSON.parse(localStorage.getItem(SPEAK_LOG_KEY) || '{}') || {};
      var meta = JSON.parse(localStorage.getItem(SPEAK_META_KEY) || '{}') || {};
      lg[today] = (Number(lg[today]) || 0) + delta;
      if (meta.streakLastDay !== today) {
        meta.streakCurrent = meta.streakLastDay === yest ? (Number(meta.streakCurrent) || 0) + 1 : 1;
        meta.streakLastDay = today;
        meta.streakLongest = Math.max(Number(meta.streakLongest) || 0, meta.streakCurrent);
      }
      localStorage.setItem(SPEAK_LOG_KEY, JSON.stringify(lg));
      localStorage.setItem(SPEAK_META_KEY, JSON.stringify(meta));
    } catch (_) {}
  }

  /* Safe <ruby>/<rt>/<br> renderer (strips any unexpected HTML tags) */
  function renderRubyLines(container, rubyHtml, plainText) {
    container.innerHTML = '';
    var raw = String(rubyHtml || plainText || '').trim();
    if (!raw) return;

    var lines = raw.split(/\n+/);
    lines.forEach(function (line) {
      var p = document.createElement('div');
      p.className = 'jp-line';
      var doc = new DOMParser().parseFromString('<div>' + line + '</div>', 'text/html');
      var srcRoot = doc.body.firstChild;

      function cloneSafe(node, dest) {
        if (node.nodeType === 3) {
          dest.appendChild(document.createTextNode(node.nodeValue || ''));
          return;
        }
        if (node.nodeType !== 1) return;
        var tag = node.tagName.toLowerCase();
        if (tag === 'ruby' || tag === 'rt' || tag === 'rp') {
          var el = document.createElement(tag);
          for (var i = 0; i < node.childNodes.length; i++) cloneSafe(node.childNodes[i], el);
          dest.appendChild(el);
        } else {
          for (var j = 0; j < node.childNodes.length; j++) cloneSafe(node.childNodes[j], dest);
        }
      }

      if (srcRoot) {
        for (var k = 0; k < srcRoot.childNodes.length; k++) cloneSafe(srcRoot.childNodes[k], p);
      } else {
        p.textContent = plainText || line;
      }
      container.appendChild(p);
    });
  }

  function updateSubtitle() {
    if (!els.subtitle) return;
    var topics = getTopics();
    var t = topics[state.topic] || DEFAULT_TOPICS.interview;
    var label = isBn() ? (t.bn || t.en) : t.en;
    var modeSuffix = state.mode === 'coach' ? (' \u00B7 ' + state.level + ' Coach') : (' \u00B7 ' + state.level);
    els.subtitle.textContent = 'Moon \u00B7 ' + label + (state.level === 'N5' && state.mode === 'partner' ? '' : modeSuffix);
  }

  function setPhase(next) {
    state.phase = next;
    if (els.root) els.root.setAttribute('data-state', next);
    var bn = isBn();
    var map = {
      speaking:  { en: 'Speaking...',  bn: '\u09AC\u09B2\u099B\u09C7...',     pillEn: 'Tap to interrupt', pillBn: '\u09A5\u09BE\u09AE\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      listening: { en: 'Listening...', bn: '\u09B6\u09C1\u09A8\u099B\u09C7...', pillEn: 'Listening\u2026 tap when done', pillBn: '\u09B6\u09C1\u09A8\u099B\u09C7\u2026 \u09B6\u09C7\u09B7 \u09B9\u09B2\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      thinking:  { en: 'Thinking...',  bn: '\u09AD\u09BE\u09AC\u099B\u09C7...', pillEn: 'Tap to interrupt', pillBn: '\u09A5\u09BE\u09AE\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      idle:      { en: 'Ready',        bn: '\u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4', pillEn: 'Tap to speak', pillBn: '\u0995\u09A5\u09BE \u09AC\u09B2\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' }
    };
    var cfg = map[next] || map.idle;
    if (els.status) {
      els.status.setAttribute('data-state', next);
      els.status.textContent = bn ? cfg.bn : cfg.en;
    }
    if (els.pill) {
      els.pill.textContent = bn ? cfg.pillBn : cfg.pillEn;
    }
  }

  function showNotice(en, bn) {
    if (!els.notice) return;
    var msg = isBn() ? (bn || en) : en;
    els.notice.textContent = msg;
    els.notice.hidden = !msg;
  }

  function renderTurn(turn) {
    state.lastTurn = turn;
    renderRubyLines(els.moonJp, turn.ruby || turn.replyRuby || '', turn.jp || turn.reply || '');
    var tr = isBn() ? (turn.bn || turn.en || '') : (turn.en || turn.bn || '');
    if (els.moonTr) {
      els.moonTr.textContent = state.showTranslation ? tr : (isBn() ? '\u0985\u09A8\u09C1\u09AC\u09BE\u09A6 \u09A6\u09C7\u0996\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' : 'Tap to show translation');
      els.moonTr.classList.toggle('is-masked', !state.showTranslation);
      els.moonTr.setAttribute('aria-pressed', String(state.showTranslation));
    }
    var tip = isBn() ? (turn.coachNoteBn || turn.coachNoteEn || '') : (turn.coachNoteEn || turn.coachNoteBn || '');
    if (els.coachNote) {
      els.coachNote.textContent = tip;
      els.coachNote.hidden = !tip;
    }
    renderCandidates(turn.candidates || []);
  }

  function renderCandidates(list) {
    if (!els.candidates) return;
    els.candidates.innerHTML = '';
    var items = Array.isArray(list) ? list : [];
    if (!items.length) {
      var topics = getTopics();
      var tp = topics[state.topic];
      if (tp && Array.isArray(tp.phrases)) {
        items = tp.phrases.slice(0, 3).map(function (p) {
          return { jp: p.say || p.jp, en: p.en, bn: p.bn || p.en };
        });
      }
    }
    var bn = isBn();
    items.slice(0, 4).forEach(function (c) {
      if (!c || !c.jp) return;
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'candidate-chip';
      var jp = document.createElement('span');
      jp.className = 'candidate-chip__jp';
      jp.textContent = c.jp;
      var tr = document.createElement('span');
      tr.className = 'candidate-chip__tr';
      tr.textContent = bn ? (c.bn || c.en || '') : (c.en || c.bn || '');
      chip.appendChild(jp);
      chip.appendChild(tr);
      chip.addEventListener('click', function () {
        handleUserInput(c.jp, false);
      });
      els.candidates.appendChild(chip);
    });
  }

  /* ---------- Japanese-Only Speech Synthesis ---------- */
  function isJapaneseVoice(v) {
    if (!v) return false;
    var lang = String(v.lang || '').toLowerCase();
    var name = String(v.name || '').toLowerCase();
    return lang === 'ja' || lang.indexOf('ja-') === 0 || lang.indexOf('ja_') === 0 || name.indexOf('japanese') !== -1 || name.indexOf('\u65E5\u672C\u8A9E') !== -1;
  }

  function getJapaneseVoices() {
    var all = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
    return all.filter(isJapaneseVoice);
  }

  function getSelectedVoice() {
    var list = getJapaneseVoices();
    if (!list.length) return null;
    if (state.voiceKey) {
      for (var i = 0; i < list.length; i++) {
        if ((list[i].voiceURI || list[i].name) === state.voiceKey) return list[i];
      }
    }
    return list[0];
  }

  function populateVoices() {
    if (!els.voiceSelect) return;
    var list = getJapaneseVoices();
    els.voiceSelect.innerHTML = '';
    if (!list.length) {
      var opt = document.createElement('option');
      opt.value = '';
      opt.textContent = isBn() ? '\u09A1\u09BF\u09AD\u09BE\u0987\u09B8 \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u0995\u09A3\u09CD\u09A0' : 'Device Japanese voice';
      els.voiceSelect.appendChild(opt);
      return;
    }
    list.forEach(function (v) {
      var opt = document.createElement('option');
      var key = v.voiceURI || v.name;
      opt.value = key;
      opt.textContent = v.name + ' (' + v.lang + ')';
      if (state.voiceKey && state.voiceKey === key) opt.selected = true;
      els.voiceSelect.appendChild(opt);
    });
  }

  function prepareForSpeech(text) {
    return String(text || '')
      .replace(/\u30E0\u30FC\u30F3/g, '\u3080\u30FC\u3093')
      .replace(/\n+/g, '\u3002')
      .replace(/\u3002{2,}/g, '\u3002')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stopAudioNow() {
    if (window.JPClubAudioBus && typeof window.JPClubAudioBus.stopAll === 'function') {
      window.JPClubAudioBus.stopAll();
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function speakMoon(text, epoch) {
    var clean = prepareForSpeech(text);
    state.spokenPrefix = '';
    if (!clean || !('speechSynthesis' in window)) {
      if (epoch === state.turnEpoch) {
        setPhase('idle');
        if (state.handsFree && state.micEnabled) startListening();
      }
      return Promise.resolve();
    }

    stopAudioNow();
    setPhase('speaking');
    startVadMonitor();

    return new Promise(function (resolve) {
      /* Short Chrome post-cancel guard prevents dropped first syllable */
      setTimeout(function () {
        if (epoch !== state.turnEpoch) { resolve(); return; }
        try {
          var u = new SpeechSynthesisUtterance(clean);
          u.lang = 'ja-JP';
          u.rate = state.speed;
          var voice = getSelectedVoice();
          if (voice) u.voice = voice;

          u.onboundary = function (ev) {
            if (epoch === state.turnEpoch && typeof ev.charIndex === 'number') {
              state.spokenPrefix = clean.slice(0, ev.charIndex);
            }
          };

          var done = function () {
            if (epoch !== state.turnEpoch) { resolve(); return; }
            state.spokenPrefix = clean;
            stopVadMonitor();
            setPhase('idle');
            flushSpeakingLog();
            if (state.handsFree && state.micEnabled) {
              setTimeout(function () {
                if (epoch === state.turnEpoch && state.phase === 'idle') startListening();
              }, 220);
            }
            resolve();
          };

          u.onend = done;
          u.onerror = done;
          window.speechSynthesis.speak(u);
        } catch (_) {
          stopVadMonitor();
          setPhase('idle');
          resolve();
        }
      }, 75);
    });
  }

  /* ---------- Two-Stage Voice Activity Detection (Hands-Free Barge-In) ---------- */
  function startVadMonitor() {
    if (!state.handsFree || !state.micEnabled) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || state.vadStream) return;

    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    }).then(function (stream) {
      if (state.phase !== 'speaking') {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      state.vadStream = stream;
      state.vadCtx = new AudioCtx();
      var src = state.vadCtx.createMediaStreamSource(stream);
      var analyser = state.vadCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      state.vadAnalyser = analyser;
      state.vadHighSince = 0;

      var buf = new Uint8Array(analyser.fftSize);
      function tick() {
        if (!state.vadAnalyser || state.phase !== 'speaking') {
          stopVadMonitor();
          return;
        }
        analyser.getByteTimeDomainData(buf);
        var sum = 0;
        for (var i = 0; i < buf.length; i++) {
          var v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        var rms = Math.sqrt(sum / buf.length);
        if (els.root) els.root.style.setProperty('--orb-level', Math.min(1, rms * 5).toFixed(2));

        /* Require sustained voice energy >= 260ms above echo-safe threshold */
        if (rms > 0.085) {
          if (!state.vadHighSince) state.vadHighSince = performance.now();
          else if (performance.now() - state.vadHighSince >= 260) {
            triggerBargeIn(true);
            return;
          }
        } else {
          state.vadHighSince = 0;
        }
        state.vadRaf = requestAnimationFrame(tick);
      }
      state.vadRaf = requestAnimationFrame(tick);
    }).catch(function () {
      /* Ignore mic contention on devices where TTS + getUserMedia cannot coexist; Tap to interrupt remains instant */
    });
  }

  function stopVadMonitor() {
    if (state.vadRaf) { cancelAnimationFrame(state.vadRaf); state.vadRaf = null; }
    state.vadAnalyser = null;
    state.vadHighSince = 0;
    if (state.vadStream) {
      try { state.vadStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      state.vadStream = null;
    }
    if (state.vadCtx) {
      try { state.vadCtx.close(); } catch (_) {}
      state.vadCtx = null;
    }
    if (els.root) els.root.style.setProperty('--orb-level', '0');
  }

  /* ---------- Instant Gemini-Live Barge-In ---------- */
  function triggerBargeIn(fromVoice) {
    var wasSpeakingOrThinking = state.phase === 'speaking' || state.phase === 'thinking';
    state.turnEpoch += 1;

    if (state.abortCtrl) {
      try { state.abortCtrl.abort(); } catch (_) {}
      state.abortCtrl = null;
    }
    stopVadMonitor();
    stopAudioNow();

    /* Trim Moon's last assistant turn in history to what was actually spoken before cutoff */
    if (wasSpeakingOrThinking && state.spokenPrefix && state.history.length) {
      var last = state.history[state.history.length - 1];
      if (last && last.role === 'assistant') {
        last.text = state.spokenPrefix + '\u2026 [interrupted]';
      }
    }

    if (state.micEnabled) {
      startListening(fromVoice);
    } else {
      setPhase('idle');
      openKeyboardDrawer(true);
    }
  }

  /* ---------- Live Speech Recognition (Japanese + Auto-Commit) ---------- */
  function stopListening(commit) {
    if (state.silenceTimer) { clearTimeout(state.silenceTimer); state.silenceTimer = null; }
    var captured = state.interimText.trim();
    state.interimText = '';
    state.recognizing = false;
    if (state.recognition) {
      var rec = state.recognition;
      state.recognition = null;
      try { rec.onend = null; rec.onerror = null; rec.onresult = null; rec.stop(); } catch (_) {}
    }
    if (commit && captured) {
      handleUserInput(captured, true);
    } else if (state.phase === 'listening') {
      setPhase('idle');
    }
  }

  function startListening(afterInterrupt) {
    stopAudioNow();
    stopVadMonitor();
    stopListening(false);

    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setPhase('idle');
      showNotice(
        'Voice recognition is unavailable in this browser. Use the keyboard below to chat.',
        '\u098F\u0987 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7 \u09AD\u09AF\u09BC\u09C7\u09B8 \u09B0\u09BF\u0995\u0997\u09A8\u09BF\u09B6\u09A8 \u09A8\u09C7\u0987\u0964 \u09A8\u09BF\u099A\u09C7\u09B0 \u0995\u09BF\u09AC\u09CB\u09B0\u09CD\u09A1 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u0995\u09B0\u09C1\u09A8\u0964'
      );
      openKeyboardDrawer(true);
      return;
    }

    var epoch = state.turnEpoch;
    var rec = new SR();
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    state.recognition = rec;
    state.recognizing = true;
    state.interimText = '';
    setPhase('listening');
    showNotice('', '');

    rec.onresult = function (ev) {
      if (epoch !== state.turnEpoch) return;
      var finalStr = '';
      var interimStr = '';
      for (var i = 0; i < ev.results.length; i++) {
        var chunk = (ev.results[i][0] && ev.results[i][0].transcript) || '';
        if (ev.results[i].isFinal) finalStr += chunk;
        else interimStr += chunk;
      }
      state.interimText = (finalStr + interimStr).trim();
      if (els.userEcho && state.interimText) {
        els.userEcho.textContent = '\u201C' + state.interimText + '\u201D';
        els.userEcho.hidden = false;
      }
      if (els.root) els.root.style.setProperty('--orb-level', interimStr ? '0.65' : '0.35');

      if (state.silenceTimer) clearTimeout(state.silenceTimer);
      if (finalStr.trim()) {
        stopListening(true);
      } else if (state.interimText) {
        state.silenceTimer = setTimeout(function () {
          if (epoch === state.turnEpoch && state.recognizing) stopListening(true);
        }, 1450);
      }
    };

    rec.onerror = function (ev) {
      if (epoch !== state.turnEpoch) return;
      state.recognizing = false;
      state.recognition = null;
      if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) {
        state.micEnabled = false;
        syncMicButton();
        showNotice(
          'Microphone permission blocked. Type your reply using the keyboard icon.',
          '\u09AE\u09BE\u0987\u0995\u09CD\u09B0\u09CB\u09AB\u09CB\u09A8 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09AC\u09A8\u09CD\u09A7 \u0986\u099B\u09C7\u0964 \u0995\u09BF\u09AC\u09CB\u09B0\u09CD\u09A1 \u09A6\u09BF\u09AF\u09BC\u09C7 \u0989\u09A4\u09CD\u09A4\u09B0 \u09B2\u09BF\u0996\u09C1\u09A8\u0964'
        );
        openKeyboardDrawer(true);
      }
      setPhase('idle');
    };

    rec.onend = function () {
      if (epoch !== state.turnEpoch) return;
      var txt = state.interimText.trim();
      state.recognizing = false;
      state.recognition = null;
      if (txt) {
        state.interimText = '';
        handleUserInput(txt, !!afterInterrupt);
      } else if (state.phase === 'listening') {
        setPhase('idle');
      }
    };

    try {
      rec.start();
    } catch (_) {
      setPhase('idle');
    }
  }

  /* ---------- Smart Offline / Fallback N5-N1 Conversational Brain ---------- */
  function buildLocalFallbackReply(userText, interrupted) {
    var u = String(userText || '').trim();
    var lvl = state.level;

    if (/ゆっくり|slower|slow|আস্তে/i.test(u)) {
      state.speed = Math.max(0.75, +(state.speed - 0.1).toFixed(2));
      savePrefs();
      if (els.speedInput) els.speedInput.value = String(state.speed);
      if (els.speedValue) els.speedValue.textContent = state.speed.toFixed(2).replace(/0$/, '') + '\u00D7';
      return {
        reply: '\u308F\u304B\u308A\u307E\u3057\u305F\u3002\u3086\u3063\u304F\u308A\u8A71\u3057\u307E\u3059\u306D\u3002\n\u4ECA\u3001\u3069\u3093\u306A\u3053\u3068\u3092\u52C9\u5F37\u3057\u3066\u3044\u307E\u3059\u304B\uFF1F',
        replyRuby: '\u308F\u304B\u308A\u307E\u3057\u305F\u3002\u3086\u3063\u304F\u308A<ruby>\u8A71<rt>\u306F\u306A</rt></ruby>\u3057\u307E\u3059\u306D\u3002\n<ruby>\u4ECA<rt>\u3044\u307E</rt></ruby>\u3001\u3069\u3093\u306A\u3053\u3068\u3092<ruby>\u52C9\u5F37<rt>\u3079\u3093\u304D\u3087\u3046</rt></ruby>\u3057\u3066\u3044\u307E\u3059\u304B\uFF1F',
        en: "Got it, I'll speak more slowly. What are you studying right now?",
        bn: '\u09A0\u09BF\u0995 \u0986\u099B\u09C7, \u0986\u09AE\u09BF \u0986\u09B0\u0993 \u09A7\u09C0\u09B0\u09C7 \u09AC\u09B2\u09AC\u0964 \u098F\u0996\u09A8 \u0986\u09AA\u09A8\u09BF \u0995\u09C0 \u09AA\u09A1\u09BC\u099B\u09C7\u09A8?',
        coachNoteEn: 'Speed adjusted to ' + state.speed + '\u00D7.',
        coachNoteBn: '\u0995\u09A5\u09BE\u09B0 \u0997\u09A4\u09BF ' + state.speed + '\u00D7 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964'
      };
    }

    if (/もう一|repeat|again|আবার/i.test(u) && state.lastTurn) {
      return state.lastTurn;
    }

    var nameM = u.match(/(?:わたしは|私は|ぼくは|名前は)\s*([^\s。、ですだ]{1,12})/u);
    if (nameM && nameM[1]) {
      var nm = nameM[1].replace(/(さん|です|と申します)$/u, '');
      return {
        reply: '\u306F\u3058\u3081\u307E\u3057\u3066\u3001' + nm + '\u3055\u3093\u3002\n' + lvl + '\u306E\u7DF4\u7FD2\u3092\u4E00\u7DD2\u306B\u9811\u5F35\u308A\u307E\u3057\u3087\u3046\u3002\u304A\u4ED5\u4E8B\u3084\u52C9\u5F37\u306F\u4F55\u3092\u3057\u3066\u3044\u307E\u3059\u304B\uFF1F',
        replyRuby: '\u306F\u3058\u3081\u307E\u3057\u3066\u3001' + nm + '\u3055\u3093\u3002\n' + lvl + '\u306E<ruby>\u7DF4\u7FD2<rt>\u308C\u3093\u3057\u3085\u3046</rt></ruby>\u3092<ruby>\u4E00\u7DD2<rt>\u3044\u3063\u3057\u3087</rt></ruby>\u306B<ruby>\u9811\u5F35<rt>\u304C\u3093\u3070</rt></ruby>\u308A\u307E\u3057\u3087\u3046\u3002\u304A<ruby>\u4ED5\u4E8B<rt>\u3057\u3054\u3068</rt></ruby>\u3084<ruby>\u52C9\u5F37<rt>\u3079\u3093\u304D\u3087\u3046</rt></ruby>\u306F<ruby>\u4F55<rt>\u306A\u306B</rt></ruby>\u3092\u3057\u3066\u3044\u307E\u3059\u304B\uFF1F',
        en: 'Nice to meet you, ' + nm + '. Let us practice ' + lvl + ' together! What work or study are you doing?',
        bn: '\u09AA\u09B0\u09BF\u099A\u09BF\u09A4 \u09B9\u09AF\u09BC\u09C7 \u09AD\u09BE\u09B2\u09CB \u09B2\u09BE\u0997\u09B2, ' + nm + '\u0964 \u099A\u09B2\u09C1\u09A8 \u098F\u0995\u09B8\u09BE\u09A5\u09C7 ' + lvl + ' \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09BF\u0964 \u0986\u09AA\u09A8\u09BF \u0995\u09C0 \u0995\u09BE\u099C \u09AC\u09BE \u09AA\u09A1\u09BC\u09BE\u09B6\u09CB\u09A8\u09BE \u0995\u09B0\u099B\u09C7\u09A8?'
      };
    }

    if (state.topic === 'interview') {
      return {
        reply: (interrupted ? '\u3042\u3001\u3059\u307F\u307E\u305B\u3093\u3002' : '\u306A\u308B\u307B\u3069\u3001\u3044\u3044\u3067\u3059\u306D\u3002') + '\n\u9031\u306B\u4F55\u65E5\u3050\u3089\u3044\u50CD\u3051\u307E\u3059\u304B\uFF1F',
        replyRuby: (interrupted ? '\u3042\u3001\u3059\u307F\u307E\u305B\u3093\u3002' : '\u306A\u308B\u307B\u3069\u3001\u3044\u3044\u3067\u3059\u306D\u3002') + '\n<ruby>\u9031<rt>\u3057\u3085\u3046</rt></ruby>\u306B<ruby>\u4F55\u65E5<rt>\u306A\u3093\u306B\u3061</rt></ruby>\u3050\u3089\u3044<ruby>\u50CD<rt>\u306F\u305F\u3089</rt></ruby>\u3051\u307E\u3059\u304B\uFF1F',
        en: (interrupted ? 'Oh, excuse me. ' : 'I see, that sounds good. ') + 'About how many days a week can you work?',
        bn: (interrupted ? '\u0993\u09B9, \u09A6\u09C1\u0983\u0996\u09BF\u09A4\u0964 ' : '\u09AC\u09C1\u099D\u09B2\u09BE\u09AE, \u0996\u09C1\u09AC \u09AD\u09BE\u09B2\u09CB\u0964 ') + '\u0986\u09AA\u09A8\u09BF \u09B8\u09AA\u09CD\u09A4\u09BE\u09B9\u09C7 \u09AA\u09CD\u09B0\u09BE\u09AF\u09BC \u0995\u09A4 \u09A6\u09BF\u09A8 \u0995\u09BE\u099C \u0995\u09B0\u09A4\u09C7 \u09AA\u09BE\u09B0\u09AC\u09C7\u09A8?'
      };
    }

    return {
      reply: '\u305D\u3046\u3067\u3059\u304B\uFF01\u3082\u3046\u5C11\u3057\u8A73\u3057\u304F\u6559\u3048\u3066\u304F\u3060\u3055\u3044\u3002\n\u305D\u308C\u306F\u3069\u3046\u3067\u3057\u305F\u304B\uFF1F',
      replyRuby: '\u305D\u3046\u3067\u3059\u304B\uFF01\u3082\u3046<ruby>\u5C11<rt>\u3059\u3053</rt></ruby>\u3057<ruby>\u8A73<rt>\u304F\u308F</rt></ruby>\u3057\u304F<ruby>\u6559<rt>\u304A\u3057</rt></ruby>\u3048\u3066\u304F\u3060\u3055\u3044\u3002\n\u305D\u308C\u306F\u3069\u3046\u3067\u3057\u305F\u304B\uFF1F',
      en: 'Is that so! Please tell me a bit more. How was it?',
      bn: '\u09A4\u09BE\u0987 \u09A8\u09BE\u0995\u09BF! \u0986\u09B0\u09C7\u0995\u099F\u09C1 \u09AC\u09BF\u09B8\u09CD\u09A4\u09BE\u09B0\u09BF\u09A4 \u09AC\u09B2\u09C1\u09A8\u0964 \u0993\u099F\u09BE \u0995\u09C7\u09AE\u09A8 \u099B\u09BF\u09B2?'
    };
  }

  async function resolveAuthHeaders() {
    var cfg = window.SUPABASE_CONFIG || {};
    var anon = cfg.anonKey || '';
    var token = anon;
    try {
      if (window.supabase && window.supabase.auth && typeof window.supabase.auth.getSession === 'function') {
        var s = await window.supabase.auth.getSession();
        if (s && s.data && s.data.session && s.data.session.access_token) {
          token = s.data.session.access_token;
        }
      }
    } catch (_) {}
    var headers = { 'content-type': 'application/json' };
    if (anon) headers.apikey = anon;
    if (token) headers.authorization = 'Bearer ' + token;
    return headers;
  }

  async function handleUserInput(userText, wasInterrupted) {
    var clean = String(userText || '').trim();
    if (!clean) return;

    var epoch = ++state.turnEpoch;
    if (state.abortCtrl) { try { state.abortCtrl.abort(); } catch (_) {} }
    state.abortCtrl = new AbortController();

    stopAudioNow();
    stopVadMonitor();
    setPhase('thinking');

    if (els.userEcho) {
      els.userEcho.textContent = '\u201C' + clean + '\u201D';
      els.userEcho.hidden = false;
    }

    state.history.push({ role: 'user', text: clean });
    if (state.history.length > 16) state.history = state.history.slice(-16);

    var cfg = window.SUPABASE_CONFIG || {};
    var endpoint = cfg.url ? (cfg.url.replace(/\/$/, '') + '/functions/v1/voice-tutor') : '/functions/v1/voice-tutor';
    var topics = getTopics();
    var topicLabel = (topics[state.topic] && topics[state.topic].en) || state.topic;

    var result = null;
    try {
      var headers = await resolveAuthHeaders();
      var res = await fetch(endpoint, {
        method: 'POST',
        headers: headers,
        signal: state.abortCtrl.signal,
        body: JSON.stringify({
          text: clean,
          history: state.history.slice(-10),
          interrupted: !!wasInterrupted,
          spokenPrefix: state.spokenPrefix || '',
          jlptLevel: state.level,
          mode: state.mode,
          topic: topicLabel,
          uiLang: isBn() ? 'bn' : 'en'
        })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (epoch !== state.turnEpoch) return;
      if (data && data.reply) {
        result = {
          reply: String(data.reply),
          replyRuby: String(data.replyRuby || data.reply),
          en: String(data.en || ''),
          bn: String(data.bn || ''),
          coachNoteEn: String(data.coachNoteEn || ''),
          coachNoteBn: String(data.coachNoteBn || ''),
          candidates: Array.isArray(data.candidates) ? data.candidates : []
        };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    if (epoch !== state.turnEpoch) return;

    if (!result) {
      result = buildLocalFallbackReply(clean, wasInterrupted);
      showNotice(
        'Offline smart-partner mode active.',
        '\u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u09B8\u09CD\u09AE\u09BE\u09B0\u09CD\u099F-\u09AA\u09BE\u09B0\u09CD\u099F\u09A8\u09BE\u09B0 \u09AE\u09CB\u09A1 \u099A\u09BE\u09B2\u09C1 \u0986\u099B\u09C7\u0964'
      );
    } else {
      showNotice('', '');
    }

    state.history.push({ role: 'assistant', text: result.reply });
    renderTurn(result);
    await speakMoon(result.reply, epoch);
  }

  /* ---------- UI Controls & Settings Sheet ---------- */
  function openKeyboardDrawer(open) {
    if (!els.kbdDrawer || !els.btnKbd) return;
    els.kbdDrawer.hidden = !open;
    els.btnKbd.setAttribute('aria-expanded', String(!!open));
    if (open && els.kbdInput) els.kbdInput.focus();
  }

  function syncMicButton() {
    if (!els.btnMic) return;
    els.btnMic.setAttribute('aria-pressed', String(state.micEnabled));
    var onIco = els.btnMic.querySelector('.ico-mic-on');
    var offIco = els.btnMic.querySelector('.ico-mic-off');
    if (onIco) onIco.hidden = !state.micEnabled;
    if (offIco) offIco.hidden = state.micEnabled;
  }

  function openSheet(open) {
    if (!els.sheet || !els.scrim) return;
    els.sheet.hidden = !open;
    els.scrim.hidden = !open;
    if (open && els.sheetClose) els.sheetClose.focus();
  }

  function buildSettingsUI() {
    if (els.levelPills) {
      els.levelPills.innerHTML = '';
      LEVELS.forEach(function (lv) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sheet-pill';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(state.level === lv));
        b.textContent = lv;
        b.addEventListener('click', function () {
          state.level = lv;
          savePrefs();
          buildSettingsUI();
          updateSubtitle();
        });
        els.levelPills.appendChild(b);
      });
    }

    if (els.modePills) {
      els.modePills.innerHTML = '';
      var bn = isBn();
      MODES.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sheet-pill';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(state.mode === m.id));
        b.textContent = bn ? m.bn : m.en;
        b.addEventListener('click', function () {
          state.mode = m.id;
          savePrefs();
          buildSettingsUI();
          updateSubtitle();
        });
        els.modePills.appendChild(b);
      });
    }

    if (els.topicSelect) {
      var topics = getTopics();
      var bn2 = isBn();
      els.topicSelect.innerHTML = '';
      Object.keys(topics).forEach(function (k) {
        var opt = document.createElement('option');
        opt.value = k;
        opt.textContent = bn2 ? (topics[k].bn || topics[k].en) : topics[k].en;
        if (k === state.topic) opt.selected = true;
        els.topicSelect.appendChild(opt);
      });
    }

    if (els.speedInput) els.speedInput.value = String(state.speed);
    if (els.speedValue) els.speedValue.textContent = state.speed.toFixed(2).replace(/0$/, '') + '\u00D7';
    if (els.handsFree) els.handsFree.checked = state.handsFree;
  }

  function startOpeningTurn(autoSpeak) {
    state.turnEpoch += 1;
    state.history = [];
    if (els.userEcho) els.userEcho.hidden = true;
    var openObj = OPENERS.interview.N5;
    state.history.push({ role: 'assistant', text: openObj.jp });
    renderTurn({
      reply: openObj.jp,
      replyRuby: openObj.ruby,
      en: openObj.en,
      bn: openObj.bn,
      candidates: openObj.candidates
    });
    if (autoSpeak) speakMoon(openObj.jp, state.turnEpoch);
    else setPhase('idle');
  }

  function bindElements() {
    els.root = document.getElementById('tutor-root');
    els.status = document.getElementById('tutor-status');
    els.timer = document.getElementById('tutor-timer');
    els.contextBtn = document.getElementById('tutor-context-btn');
    els.subtitle = document.getElementById('tutor-subtitle');
    els.moonJp = document.getElementById('moon-jp');
    els.moonTr = document.getElementById('moon-tr');
    els.coachNote = document.getElementById('coach-note');
    els.userEcho = document.getElementById('user-echo');
    els.notice = document.getElementById('tutor-notice');
    els.kbdDrawer = document.getElementById('kbd-drawer');
    els.candidates = document.getElementById('candidates');
    els.kbdForm = document.getElementById('kbd-form');
    els.kbdInput = document.getElementById('kbd-input');
    els.pill = document.getElementById('interrupt-pill');
    els.btnKbd = document.getElementById('btn-kbd');
    els.btnReplay = document.getElementById('btn-replay');
    els.btnOrb = document.getElementById('btn-orb');
    els.btnMic = document.getElementById('btn-mic');
    els.btnClose = document.getElementById('btn-close');
    els.scrim = document.getElementById('tutor-scrim');
    els.sheet = document.getElementById('tutor-sheet');
    els.sheetClose = document.getElementById('sheet-close');
    els.levelPills = document.getElementById('level-pills');
    els.modePills = document.getElementById('mode-pills');
    els.topicSelect = document.getElementById('topic-select');
    els.voiceSelect = document.getElementById('voice-select');
    els.speedInput = document.getElementById('speed-input');
    els.speedValue = document.getElementById('speed-value');
    els.handsFree = document.getElementById('handsfree-toggle');
    els.btnReset = document.getElementById('btn-reset-chat');
  }

  function init() {
    bindElements();
    loadPrefs();
    updateSubtitle();
    buildSettingsUI();
    syncMicButton();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
    }

    /* Live MM:SS session timer */
    state.timerId = setInterval(function () {
      if (els.timer) els.timer.textContent = formatMMSS((Date.now() - state.sessionStartMs) / 1000);
    }, 1000);

    /* Tap translation to hide/show for active listening practice */
    if (els.moonTr) {
      els.moonTr.addEventListener('click', function () {
        state.showTranslation = !state.showTranslation;
        if (state.lastTurn) renderTurn(state.lastTurn);
      });
    }

    /* Interrupt pill & Center Cyan Orb share the exact same Gemini-Live trigger */
    function onPrimaryTrigger() {
      if (state.phase === 'speaking' || state.phase === 'thinking') {
        triggerBargeIn(false);
      } else if (state.phase === 'listening') {
        stopListening(true);
      } else {
        if (state.micEnabled) startListening(false);
        else openKeyboardDrawer(true);
      }
    }
    if (els.pill) els.pill.addEventListener('click', onPrimaryTrigger);
    if (els.btnOrb) els.btnOrb.addEventListener('click', onPrimaryTrigger);

    /* Keyboard drawer */
    if (els.btnKbd) {
      els.btnKbd.addEventListener('click', function () {
        openKeyboardDrawer(els.kbdDrawer.hidden);
      });
    }
    if (els.kbdForm) {
      els.kbdForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var val = (els.kbdInput && els.kbdInput.value || '').trim();
        if (!val) return;
        els.kbdInput.value = '';
        handleUserInput(val, state.phase === 'speaking' || state.phase === 'thinking');
      });
    }

    /* Replay last Moon utterance */
    if (els.btnReplay) {
      els.btnReplay.addEventListener('click', function () {
        if (!state.lastTurn) return;
        state.turnEpoch += 1;
        stopListening(false);
        speakMoon(state.lastTurn.reply || state.lastTurn.jp || '', state.turnEpoch);
      });
    }

    /* Microphone mute / unmute */
    if (els.btnMic) {
      els.btnMic.addEventListener('click', function () {
        state.micEnabled = !state.micEnabled;
        syncMicButton();
        if (!state.micEnabled) {
          stopListening(false);
          stopVadMonitor();
        } else if (state.phase === 'idle') {
          startListening(false);
        }
      });
    }

    /* Close session -> log speaking minutes -> return to home.html */
    if (els.btnClose) {
      els.btnClose.addEventListener('click', function () {
        state.turnEpoch += 1;
        stopAudioNow();
        stopListening(false);
        stopVadMonitor();
        flushSpeakingLog();
        location.href = 'home.html';
      });
    }

    /* Settings sheet */
    if (els.contextBtn) els.contextBtn.addEventListener('click', function () { openSheet(true); });
    if (els.sheetClose) els.sheetClose.addEventListener('click', function () { openSheet(false); });
    if (els.scrim) els.scrim.addEventListener('click', function () { openSheet(false); });
    if (els.topicSelect) {
      els.topicSelect.addEventListener('change', function () {
        state.topic = els.topicSelect.value;
        savePrefs();
        updateSubtitle();
        if (state.lastTurn) renderCandidates([]);
      });
    }
    if (els.voiceSelect) {
      els.voiceSelect.addEventListener('change', function () {
        state.voiceKey = els.voiceSelect.value;
        savePrefs();
      });
    }
    if (els.speedInput) {
      els.speedInput.addEventListener('input', function () {
        state.speed = parseFloat(els.speedInput.value) || 1.0;
        if (els.speedValue) els.speedValue.textContent = state.speed.toFixed(2).replace(/0$/, '') + '\u00D7';
        savePrefs();
      });
    }
    if (els.handsFree) {
      els.handsFree.addEventListener('change', function () {
        state.handsFree = !!els.handsFree.checked;
        savePrefs();
      });
    }
    if (els.btnReset) {
      els.btnReset.addEventListener('click', function () {
        openSheet(false);
        startOpeningTurn(true);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && els.sheet && !els.sheet.hidden) openSheet(false);
    });

    window.addEventListener('pagehide', function () {
      stopAudioNow();
      stopListening(false);
      stopVadMonitor();
      flushSpeakingLog();
    });

    /* Display Moon's exact opening prompt immediately */
    startOpeningTurn(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.TutorVoice = {
    bargeIn: triggerBargeIn,
    send: handleUserInput,
    speak: function (txt) { state.turnEpoch += 1; return speakMoon(txt, state.turnEpoch); },
    getState: function () { return state.phase; }
  };
})();
