/* Moon AI Voice Tutor v2.1 — Animated Portrait, 5-Band Equalizer, Accurate Preparing->Speaking State, TTS Cache */
(function () {
  'use strict';

  var PREFS_KEY = 'jpclub_tutor_prefs';
  var SPEAK_LOG_KEY = 'nihongo_speak_log';
  var SPEAK_META_KEY = 'nihongo_speak_meta';
  var LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
  var MODES = [
    { id: 'partner', en: 'Speaking Partner', bn: '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u09AA\u09BE\u09B0\u09CD\u099F\u09A8\u09BE\u09B0' },
    { id: 'coach',   en: 'JLPT Grammar Coach', bn: 'JLPT \u09AC\u09CD\u09AF\u09BE\u0995\u09B0\u09A3 \u0995\u09CB\u099A' }
  ];

  var SCENARIO_PROFILES = {
    interview: { temp: 0.45, tempo: 0.95, tone: 'polite_manager',     labelEn: 'Polite Manager',     labelBn: '\u09AD\u09A6\u09CD\u09B0 \u09AE\u09CD\u09AF\u09BE\u09A8\u09C7\u099C\u09BE\u09B0' },
    free:      { temp: 0.78, tempo: 1.00, tone: 'warm_conversational', labelEn: 'Warm Natural',      labelBn: '\u09B8\u09CD\u09AC\u09BE\u09AD\u09BE\u09AC\u09BF\u0995 \u0986\u09B2\u09BE\u09AA' },
    intro:     { temp: 0.55, tempo: 0.92, tone: 'friendly_clear',     labelEn: 'Clear & Friendly',   labelBn: '\u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u0993 \u09AC\u09A8\u09CD\u09A7\u09C1\u09B8\u09C1\u09B2\u09AD' },
    hobby:     { temp: 0.78, tempo: 1.02, tone: 'lively_friend',      labelEn: 'Lively & Casual',    labelBn: '\u09AA\u09CD\u09B0\u09BE\u09A3\u09AC\u09A8\u09CD\u09A4' },
    food:      { temp: 0.65, tempo: 0.96, tone: 'friendly_clerk',     labelEn: 'Restaurant / Cafe',  labelBn: '\u09B0\u09C7\u09B8\u09CD\u09A4\u09CB\u09B0\u09BE\u0981' },
    daily:     { temp: 0.62, tempo: 0.95, tone: 'helpful_clerk',      labelEn: 'Everyday Life',      labelBn: '\u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u099C\u09C0\u09AC\u09A8' },
    weather:   { temp: 0.72, tempo: 0.98, tone: 'gentle_chat',        labelEn: 'Light Small Talk',   labelBn: '\u09B9\u09BE\u09B2\u0995\u09BE \u0986\u09B2\u09BE\u09AA' }
  };

  var DEFAULT_TOPICS = {
    interview: { en: 'Part-time interview', bn: '\u09AA\u09BE\u09B0\u09CD\u099F-\u099F\u09BE\u0987\u09AE \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09AD\u09BF\u0989' },
    free:      { en: 'Free talk',           bn: '\u09AB\u09CD\u09B0\u09BF \u0986\u09B2\u09BE\u09AA' },
    intro:     { en: 'Self-introduction',   bn: '\u09A8\u09BF\u099C\u09C7\u09B0 \u09AA\u09B0\u09BF\u099A\u09AF\u09BC' },
    hobby:     { en: 'Hobbies',             bn: '\u09B6\u0996' },
    food:      { en: 'Food',                bn: '\u0996\u09BE\u09AC\u09BE\u09B0' },
    daily:     { en: 'Daily needs',         bn: '\u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8' },
    weather:   { en: 'Weather',             bn: '\u0986\u09AC\u09B9\u09BE\u0993\u09AF\u09BC\u09BE' }
  };

  var OPENING_TURN = {
    reply: '\u3053\u3093\u306B\u3061\u306F\u3001\u30E0\u30FC\u30F3\u3067\u3059\u3002\n\u4ECA\u65E5\u306F\u3069\u3093\u306A\u65E5\u672C\u8A9E\u3092\u7DF4\u7FD2\u3057\u305F\u3044\u3067\u3059\u304B\uFF1F',
    replyRuby: '\u3053\u3093\u306B\u3061\u306F\u3001\u30E0\u30FC\u30F3\u3067\u3059\u3002\n<ruby>\u4ECA\u65E5<rt>\u304D\u3087\u3046</rt></ruby>\u306F\u3069\u3093\u306A<ruby>\u65E5\u672C\u8A9E<rt>\u306B\u307B\u3093\u3054</rt></ruby>\u3092<ruby>\u7DF4\u7FD2<rt>\u308C\u3093\u3057\u3085\u3046</rt></ruby>\u3057\u305F\u3044\u3067\u3059\u304B\uFF1F',
    en: "Hello, I'm Moon. What kind of Japanese would you like to practice today?",
    bn: '\u09B9\u09CD\u09AF\u09BE\u09B2\u09CB, \u0986\u09AE\u09BF \u09AE\u09C1\u09A8\u0964 \u0986\u099C \u0986\u09AA\u09A8\u09BF \u0995\u09C0 \u09A7\u09B0\u09A8\u09C7\u09B0 \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09A4\u09C7 \u099A\u09BE\u09A8?',
    patterns: [
      {
        pattern: '\u301C\u305F\u3044\u3067\u3059',
        level: 'N5',
        formation: 'Verb \u307E\u3059-stem + \u305F\u3044\u3067\u3059',
        en: 'Expresses wanting to do an action ("want to practice"). Acts like an \u3044-adjective.',
        bn: '\u0995\u09CB\u09A8\u09CB \u0995\u09BE\u099C \u0995\u09B0\u09A4\u09C7 \u099A\u09BE\u0993\u09AF\u09BC\u09BE \u09AC\u09CB\u099D\u09BE\u09A4\u09C7 \u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4 \u09B9\u09AF\u09BC ("want to...")\u0964 \u09AC\u09BE\u0982\u09B2\u09BE\u09AF\u09BC \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09BE\u09B0 \u09B6\u09C7\u09B7\u09C7 "-\u09A4\u09C7 \u099A\u09BE\u0987" \u09AF\u09CB\u0997 \u0995\u09B0\u09BE\u09B0 \u09AE\u09A4\u09CB\u0964',
        example: '\u65E5\u672C\u306B\u884C\u304D\u305F\u3044\u3067\u3059\u3002'
      },
      {
        pattern: '\u3069\u3093\u306A + Noun',
        level: 'N5',
        formation: '\u3069\u3093\u306A + Noun',
        en: 'Asks "what kind of [noun]?" to invite a descriptive answer.',
        bn: '"\u0995\u09C0 \u09A7\u09B0\u09A8\u09C7\u09B0 [Noun]?" \u099C\u09BF\u099C\u09CD\u099E\u09BE\u09B8\u09BE \u0995\u09B0\u09A4\u09C7 \u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4 \u09B9\u09AF\u09BC\u0964',
        example: '\u3069\u3093\u306A\u98DF\u3079\u7269\u304C\u597D\u304D\u3067\u3059\u304B\uFF1F'
      }
    ],
    candidates: [
      { jp: '\u30A2\u30EB\u30D0\u30A4\u30C8\u306E\u9762\u63A5\u3092\u7DF4\u7FD2\u3057\u305F\u3044\u3067\u3059\u3002', en: 'I want to practice a part-time interview.', bn: '\u0986\u09AE\u09BF \u09AA\u09BE\u09B0\u09CD\u099F-\u099F\u09BE\u0987\u09AE \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09AD\u09BF\u0989 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09A4\u09C7 \u099A\u09BE\u0987\u0964' },
      { jp: '\u65E5\u5E38\u4F1A\u8A71\u3092\u81EA\u7136\u306B\u8A71\u305B\u308B\u3088\u3046\u306B\u306A\u308A\u305F\u3044\u3067\u3059\u3002', en: 'I want to speak everyday conversation naturally.', bn: '\u0986\u09AE\u09BF \u09B8\u09CD\u09AC\u09BE\u09AD\u09BE\u09AC\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09A6\u09C8\u09A8\u09A8\u09CD\u09A6\u09BF\u09A8 \u0995\u09A5\u09CB\u09AA\u0995\u09A5\u09A8 \u09AC\u09B2\u09A4\u09C7 \u099A\u09BE\u0987\u0964' },
      { jp: '\u3066\u5F62\u306E\u4F7F\u3044\u65B9\u3092\u6559\u3048\u3066\u304F\u3060\u3055\u3044\u3002', en: 'Please teach me how to use te-form.', bn: '\u09A6\u09AF\u09BC\u09BE \u0995\u09B0\u09C7 \u3066-\u09AB\u09B0\u09CD\u09AE \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u09B6\u09C7\u0996\u09BE\u09A8\u0964' }
    ]
  };

  var ttsCache = new Map();

  var state = {
    phase: 'idle',
    level: detectDefaultLevel(),
    mode: 'partner',
    topic: 'interview',
    voiceEngine: 'neural',
    voiceKey: '',
    speed: 1.0,
    handsFree: true,
    micEnabled: true,
    showTranslation: true,
    turnEpoch: 0,
    utteranceSeq: 0,
    abortCtrl: null,
    history: [],
    lastTurn: null,
    spokenPrefix: '',
    sessionStartMs: Date.now(),
    loggedSeconds: 0,
    audioEl: null,
    audioCtx: null,
    audioAnalyser: null,
    audioSourceBound: false,
    currentBlobUrl: null,
    lipRaf: null,
    synthLipTimer: null,
    blinkTimer: null,
    recStream: null,
    recorder: null,
    recChunks: [],
    recCtx: null,
    recAnalyser: null,
    recRaf: null,
    recStartMs: 0,
    recHeardSpeech: false,
    recSilentSince: 0,
    recognition: null,
    interimText: '',
    silenceTimer: null
  };

  var els = {};

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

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
      if (p.voiceEngine === 'neural' || p.voiceEngine === 'device') state.voiceEngine = p.voiceEngine;
      if (typeof p.voiceKey === 'string') state.voiceKey = p.voiceKey;
      if (isFinite(Number(p.speed))) state.speed = Math.max(0.75, Math.min(1.25, Number(p.speed)));
      if (typeof p.handsFree === 'boolean') state.handsFree = p.handsFree;
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        level: state.level,
        mode: state.mode,
        topic: state.topic,
        voiceEngine: state.voiceEngine,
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

  function getScenarioProfile() {
    var base = SCENARIO_PROFILES[state.topic] || SCENARIO_PROFILES.free;
    if (state.mode === 'coach') {
      return {
        temp: 0.50,
        tempo: Math.min(base.tempo, 0.92),
        tone: 'patient_teacher',
        labelEn: 'Patient Coach',
        labelBn: '\u09AC\u09CD\u09AF\u09BE\u0995\u09B0\u09A3 \u0995\u09CB\u099A'
      };
    }
    return base;
  }

  function effectivePlaybackRate() {
    var prof = getScenarioProfile();
    return Math.max(0.72, Math.min(1.30, +(state.speed * prof.tempo).toFixed(2)));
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

  /* ---------- Animated Portrait + 5-Band Voice Wave ---------- */
  function setMouth(shape) {
    if (els.avatar) els.avatar.setAttribute('data-mouth', shape || 'closed');
  }

  function setVoiceVisuals(level, bars, tiltDeg) {
    if (!els.root) return;
    if (prefersReducedMotion()) {
      els.root.style.setProperty('--orb-level', '0');
      els.root.style.setProperty('--orb-tilt', '0deg');
      return;
    }
    els.root.style.setProperty('--orb-level', Math.max(0, Math.min(1, level)).toFixed(2));
    els.root.style.setProperty('--orb-tilt', (tiltDeg || 0).toFixed(2) + 'deg');
    var b = bars || [0.25, 0.35, 0.45, 0.35, 0.25];
    for (var i = 0; i < 5; i++) {
      var val = Math.max(0.22, Math.min(1.25, Number(b[i]) || 0.25));
      els.root.style.setProperty('--bar-' + (i + 1), val.toFixed(2));
    }
  }

  function scheduleBlink() {
    clearTimeout(state.blinkTimer);
    var delay = 3200 + Math.floor(Math.random() * 2600);
    state.blinkTimer = setTimeout(function () {
      if (els.avatar && state.phase !== 'thinking' && state.phase !== 'preparing') {
        els.avatar.classList.add('is-blinking');
        setTimeout(function () {
          if (els.avatar) els.avatar.classList.remove('is-blinking');
          scheduleBlink();
        }, 145);
      } else {
        scheduleBlink();
      }
    }, delay);
  }

  function stopLipSync() {
    if (state.lipRaf) { cancelAnimationFrame(state.lipRaf); state.lipRaf = null; }
    if (state.synthLipTimer) { clearInterval(state.synthLipTimer); state.synthLipTimer = null; }
    setMouth('closed');
    setVoiceVisuals(0, [0.25, 0.35, 0.45, 0.35, 0.25], 0);
  }

  function startAudioLipSync() {
    stopLipSync();
    if (prefersReducedMotion()) return;
    if (!state.audioAnalyser) {
      startSyntheticLipSync();
      return;
    }
    var timeBuf = new Uint8Array(state.audioAnalyser.fftSize);
    var freqBuf = new Uint8Array(state.audioAnalyser.frequencyBinCount);
    var startMs = performance.now();

    function frame() {
      if (state.phase !== 'speaking' || !state.audioAnalyser) {
        stopLipSync();
        return;
      }
      state.audioAnalyser.getByteTimeDomainData(timeBuf);
      state.audioAnalyser.getByteFrequencyData(freqBuf);

      var sum = 0;
      for (var i = 0; i < timeBuf.length; i++) {
        var v = (timeBuf[i] - 128) / 128;
        sum += v * v;
      }
      var rms = Math.sqrt(sum / timeBuf.length);
      var level = Math.min(1, rms * 5.2);

      var idxMap = [2, 5, 10, 18, 28];
      var bars = [];
      for (var k = 0; k < 5; k++) {
        var bin = freqBuf[Math.min(freqBuf.length - 1, idxMap[k])] || 0;
        bars.push(0.24 + (bin / 255) * 0.98);
      }
      var sway = Math.sin((performance.now() - startMs) / 420) * (1.8 * Math.max(0.25, level));
      setVoiceVisuals(level, bars, sway);

      if (rms > 0.12) setMouth('open');
      else if (rms > 0.065) setMouth('med');
      else if (rms > 0.025) setMouth('small');
      else setMouth('closed');

      state.lipRaf = requestAnimationFrame(frame);
    }
    state.lipRaf = requestAnimationFrame(frame);
  }

  function startSyntheticLipSync() {
    stopLipSync();
    if (prefersReducedMotion()) return;
    var seq = ['small', 'med', 'open', 'med', 'small', 'closed', 'med', 'small'];
    var idx = 0;
    state.synthLipTimer = setInterval(function () {
      if (state.phase !== 'speaking') { stopLipSync(); return; }
      var shape = seq[idx % seq.length];
      idx += 1;
      setMouth(shape);
      var lvl = shape === 'open' ? 0.78 : shape === 'med' ? 0.52 : shape === 'small' ? 0.28 : 0.08;
      var bars = [
        0.26 + lvl * 0.55,
        0.34 + lvl * 0.85,
        0.42 + lvl * 0.95,
        0.32 + lvl * 0.78,
        0.24 + lvl * 0.48
      ];
      var tilt = Math.sin(idx * 0.7) * 1.4;
      setVoiceVisuals(lvl, bars, tilt);
    }, 110);
  }

  /* ---------- Safe <ruby>/<rt> Renderer ---------- */
  function renderRubyLines(container, rubyHtml, plainText) {
    container.innerHTML = '';
    var raw = String(rubyHtml || plainText || '').trim().replace(/<\/ruby>\s*(<rt>[\s\S]*?<\/rt>)/gi, '$1</ruby>');
    if (!raw) return;

    raw.split(/\n+/).forEach(function (line) {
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

  function updateContextHeader() {
    var topics = getTopics();
    var t = topics[state.topic] || DEFAULT_TOPICS.interview;
    var prof = getScenarioProfile();
    var bn = isBn();
    if (els.levelBadge) els.levelBadge.textContent = state.level;
    if (els.subtitle) els.subtitle.textContent = bn ? (t.bn || t.en) : t.en;
    if (els.profileChip) {
      var modeLabel = state.mode === 'coach'
        ? (bn ? '\u09AC\u09CD\u09AF\u09BE\u0995\u09B0\u09A3 \u0995\u09CB\u099A' : 'Grammar Coach')
        : (bn ? prof.labelBn : prof.labelEn);
      els.profileChip.textContent = 'Moon \u00B7 ' + modeLabel + ' \u00B7 ' + effectivePlaybackRate() + '\u00D7';
    }
  }

  function setPhase(next) {
    state.phase = next;
    if (els.root) els.root.setAttribute('data-state', next);
    if (next !== 'speaking') stopLipSync();

    var bn = isBn();
    var map = {
      speaking:  { en: 'Speaking...',        bn: '\u09AC\u09B2\u099B\u09C7...',             pillEn: 'Tap to interrupt', pillBn: '\u09A5\u09BE\u09AE\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      preparing: { en: 'Preparing voice...', bn: '\u0995\u09A3\u09CD\u09A0 \u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4 \u09B9\u099A\u09CD\u099B\u09C7...', pillEn: 'Tap to interrupt', pillBn: '\u09A5\u09BE\u09AE\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      listening: { en: 'Listening...',       bn: '\u09B6\u09C1\u09A8\u099B\u09C7...',       pillEn: 'Listening\u2026 tap to send', pillBn: '\u09B6\u09C1\u09A8\u099B\u09C7\u2026 \u09AA\u09BE\u09A0\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      thinking:  { en: 'Thinking...',        bn: '\u09AD\u09BE\u09AC\u099B\u09C7...',       pillEn: 'Tap to interrupt', pillBn: '\u09A5\u09BE\u09AE\u09BE\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' },
      idle:      { en: 'Ready',              bn: '\u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4', pillEn: 'Tap to speak', pillBn: '\u0995\u09A5\u09BE \u09AC\u09B2\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' }
    };
    var cfg = map[next] || map.idle;
    if (els.status) {
      els.status.setAttribute('data-state', next);
      els.status.textContent = bn ? cfg.bn : cfg.en;
    }
    if (els.pill) els.pill.textContent = bn ? cfg.pillBn : cfg.pillEn;
  }

  function showNotice(en, bn) {
    if (!els.notice) return;
    var msg = isBn() ? (bn || en) : en;
    els.notice.textContent = msg;
    els.notice.hidden = !msg;
  }

  function renderTurn(turn) {
    state.lastTurn = turn;
    renderRubyLines(els.moonJp, turn.replyRuby || turn.ruby || '', turn.reply || turn.jp || '');

    var bn = isBn();
    var tr = bn ? (turn.bn || turn.en || '') : (turn.en || turn.bn || '');
    if (els.moonTr) {
      els.moonTr.textContent = state.showTranslation
        ? tr
        : (bn ? '\u0985\u09A8\u09C1\u09AC\u09BE\u09A6 \u09A6\u09C7\u0996\u09A4\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8' : 'Tap to show translation');
      els.moonTr.classList.toggle('is-masked', !state.showTranslation);
      els.moonTr.setAttribute('aria-pressed', String(state.showTranslation));
    }

    var tip = bn ? (turn.coachNoteBn || turn.coachNoteEn || '') : (turn.coachNoteEn || turn.coachNoteBn || '');
    if (els.coachNote) {
      els.coachNote.textContent = tip;
      els.coachNote.hidden = !tip;
    }

    var patterns = Array.isArray(turn.patterns) ? turn.patterns : [];
    if (els.btnGrammar) {
      els.btnGrammar.hidden = patterns.length === 0;
      if (els.btnGrammarLabel) {
        els.btnGrammarLabel.textContent = bn
          ? '\u09AC\u09CD\u09AF\u09BE\u0995\u09B0\u09A3 \u09AC\u09BF\u09B6\u09CD\u09B2\u09C7\u09B7\u09A3 (' + patterns.length + ')'
          : 'Grammar Breakdown (' + patterns.length + ')';
      }
    }

    renderCandidates(turn.candidates || []);
  }

  function renderGrammarSheet() {
    if (!els.grammarList) return;
    els.grammarList.innerHTML = '';
    var patterns = (state.lastTurn && Array.isArray(state.lastTurn.patterns)) ? state.lastTurn.patterns : [];
    var bn = isBn();
    if (!patterns.length) {
      var empty = document.createElement('p');
      empty.className = 'grammar-card__desc';
      empty.textContent = bn ? '\u098F\u0987 \u0989\u09A4\u09CD\u09A4\u09B0\u09C7 \u0995\u09CB\u09A8\u09CB \u09AC\u09CD\u09AF\u09BE\u0995\u09B0\u09A3 \u09A8\u09CB\u099F \u09A8\u09C7\u0987\u0964' : 'No grammar breakdown for this line yet.';
      els.grammarList.appendChild(empty);
      return;
    }

    patterns.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'grammar-card';

      var top = document.createElement('div');
      top.className = 'grammar-card__top';
      var pat = document.createElement('span');
      pat.className = 'grammar-card__pat notranslate';
      pat.setAttribute('dir', 'ltr');
      pat.setAttribute('lang', 'ja');
      pat.setAttribute('translate', 'no');
      pat.textContent = item.pattern || '';

      var lvl = document.createElement('span');
      lvl.className = 'grammar-card__lvl';
      lvl.textContent = item.level || state.level;
      top.appendChild(pat);
      top.appendChild(lvl);
      card.appendChild(top);

      if (item.formation) {
        var form = document.createElement('div');
        form.className = 'grammar-card__form notranslate';
        form.setAttribute('translate', 'no');
        form.textContent = item.formation;
        card.appendChild(form);
      }

      var desc = document.createElement('p');
      desc.className = 'grammar-card__desc';
      desc.textContent = bn ? (item.bn || item.en || '') : (item.en || item.bn || '');
      card.appendChild(desc);

      if (item.example) {
        var ex = document.createElement('p');
        ex.className = 'grammar-card__ex notranslate';
        ex.setAttribute('dir', 'ltr');
        ex.setAttribute('lang', 'ja');
        ex.setAttribute('translate', 'no');
        ex.textContent = item.example;
        card.appendChild(ex);
      }

      els.grammarList.appendChild(card);
    });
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
      jp.className = 'candidate-chip__jp notranslate';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
      jp.setAttribute('translate', 'no');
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

  /* ---------- Auth & Edge Endpoint Helpers ---------- */
  function edgeUrl(slug) {
    var cfg = window.SUPABASE_CONFIG || {};
    return cfg.url ? (cfg.url.replace(/\/$/, '') + '/functions/v1/' + slug) : ('/functions/v1/' + slug);
  }

  async function resolveAuthHeaders(contentType) {
    var cfg = window.SUPABASE_CONFIG || {};
    var anon = cfg.anonKey || '';
    var token = anon;
    try {
      var client = window.__sb || (window.CloudSync && window.CloudSync.client) || window.supabase;
      if (client && client.auth) {
        var s = await client.auth.getSession();
        if (s && s.data && s.data.session && s.data.session.access_token) {
          token = s.data.session.access_token;
        }
      }
    } catch (_) {}
    var headers = {};
    if (contentType) headers['content-type'] = contentType;
    if (anon) headers.apikey = anon;
    if (token) headers.authorization = 'Bearer ' + token;
    return headers;
  }

  /* ---------- Serialized Anti-Skip Audio Engine + Pre-Warm Cache ---------- */
  function ensureAudioEl() {
    if (!state.audioEl) {
      state.audioEl = new Audio();
      state.audioEl.preload = 'auto';
      state.audioEl.crossOrigin = 'anonymous';
    }
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx && !state.audioCtx) {
      try { state.audioCtx = new AudioCtx(); } catch (_) {}
    }
    if (state.audioCtx && state.audioCtx.state === 'suspended') {
      try { state.audioCtx.resume(); } catch (_) {}
    }
    if (state.audioCtx && !state.audioSourceBound) {
      try {
        var src = state.audioCtx.createMediaElementSource(state.audioEl);
        var an = state.audioCtx.createAnalyser();
        an.fftSize = 256;
        an.smoothingTimeConstant = 0.72;
        src.connect(an);
        an.connect(state.audioCtx.destination);
        state.audioAnalyser = an;
        state.audioSourceBound = true;
      } catch (_) {}
    }
    return state.audioEl;
  }

  function stopAudioNow() {
    state.utteranceSeq += 1;
    stopLipSync();
    if (window.JPClubAudioBus && typeof window.JPClubAudioBus.stopAll === 'function') {
      window.JPClubAudioBus.stopAll();
    }
    if (state.audioEl) {
      try {
        state.audioEl.onended = null;
        state.audioEl.onerror = null;
        state.audioEl.pause();
        state.audioEl.currentTime = 0;
      } catch (_) {}
    }
    if (state.currentBlobUrl) {
      try { URL.revokeObjectURL(state.currentBlobUrl); } catch (_) {}
      state.currentBlobUrl = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function splitSpeechChunks(text) {
    var cleaned = String(text || '')
      .replace(/\u30E0\u30FC\u30F3/g, '\u3080\u30FC\u3093')
      .replace(/[*_`#]/g, '')
      .trim();
    if (!cleaned) return [];
    var parts = cleaned.split(/(?<=[\u3002\uFF01\uFF1F!?])|\n+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var s = parts[i].trim();
      if (s) out.push(s);
    }
    return out.length ? out : [cleaned];
  }

  function base64ToBlob(b64, mime) {
    var bin = atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'audio/mpeg' });
  }

  async function fetchNeuralChunk(text, epoch, silentPrewarm) {
    if (state.voiceEngine !== 'neural' || !navigator.onLine) return null;
    var tone = getScenarioProfile().tone;
    var cacheKey = text + '|' + tone;
    if (ttsCache.has(cacheKey)) return ttsCache.get(cacheKey);

    try {
      var headers = await resolveAuthHeaders('application/json');
      var res = await fetch(edgeUrl('voice-speak'), {
        method: 'POST',
        headers: headers,
        signal: (!silentPrewarm && state.abortCtrl) ? state.abortCtrl.signal : undefined,
        body: JSON.stringify({ text: text, speed: effectivePlaybackRate(), tone: tone })
      });
      if (!res.ok) return null;
      if (!silentPrewarm && epoch !== state.turnEpoch) return null;
      var data = await res.json();
      if (data && data.audio) {
        var blob = base64ToBlob(data.audio, data.mime || 'audio/mpeg');
        if (ttsCache.size >= 24) {
          var firstKey = ttsCache.keys().next().value;
          ttsCache.delete(firstKey);
        }
        ttsCache.set(cacheKey, blob);
        return blob;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function prewarmOpeningAudio() {
    if (state.voiceEngine !== 'neural' || !navigator.onLine) return;
    splitSpeechChunks(OPENING_TURN.reply).forEach(function (chunk) {
      fetchNeuralChunk(chunk, state.turnEpoch, true);
    });
  }

  function playBlobChunk(blob, epoch) {
    return new Promise(function (resolve) {
      if (epoch !== state.turnEpoch) { resolve(false); return; }
      var audio = ensureAudioEl();
      if (state.currentBlobUrl) {
        try { URL.revokeObjectURL(state.currentBlobUrl); } catch (_) {}
      }
      var url = URL.createObjectURL(blob);
      state.currentBlobUrl = url;
      audio.src = url;
      audio.playbackRate = effectivePlaybackRate();

      var settled = false;
      function done(ok) {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        stopLipSync();
        resolve(ok);
      }

      audio.onended = function () { done(true); };
      audio.onerror = function () { done(false); };

      var playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(function () {
          if (epoch !== state.turnEpoch) { done(false); return; }
          /* Switch to Speaking ONLY when audio actually starts playing */
          setPhase('speaking');
          startAudioLipSync();
        }).catch(function () {
          done(false);
        });
      } else {
        setPhase('speaking');
        startAudioLipSync();
      }
    });
  }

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

  function speakDeviceChunk(chunk, epoch, isFirst) {
    return new Promise(function (resolve) {
      if (epoch !== state.turnEpoch || !('speechSynthesis' in window)) { resolve(); return; }
      var seq = ++state.utteranceSeq;
      var settleDelay = isFirst ? 180 : 60;

      setTimeout(function () {
        if (epoch !== state.turnEpoch || seq !== state.utteranceSeq) { resolve(); return; }
        try {
          var u = new SpeechSynthesisUtterance(chunk);
          u.lang = 'ja-JP';
          u.rate = effectivePlaybackRate();
          var v = getSelectedVoice();
          if (v) u.voice = v;

          var finished = false;
          var done = function () {
            if (finished) return;
            finished = true;
            stopLipSync();
            resolve();
          };

          u.onstart = function () {
            if (epoch === state.turnEpoch && seq === state.utteranceSeq) {
              setPhase('speaking');
              startSyntheticLipSync();
            }
          };
          u.onend = done;
          u.onerror = done;
          window.speechSynthesis.speak(u);
        } catch (_) {
          resolve();
        }
      }, settleDelay);
    });
  }

  async function speakMoonSerialized(text, epoch) {
    var chunks = splitSpeechChunks(text);
    state.spokenPrefix = '';
    if (!chunks.length) {
      if (epoch === state.turnEpoch) setPhase('idle');
      return;
    }

    stopAudioNow();
    var tone = getScenarioProfile().tone;
    var firstCached = ttsCache.has(chunks[0] + '|' + tone);
    if (!firstCached && state.voiceEngine === 'neural') {
      setPhase('preparing');
    }

    var nextFetch = state.voiceEngine === 'neural' ? fetchNeuralChunk(chunks[0], epoch, false) : Promise.resolve(null);

    for (var i = 0; i < chunks.length; i++) {
      if (epoch !== state.turnEpoch) return;
      var blob = await nextFetch;
      if (epoch !== state.turnEpoch) return;

      if (i + 1 < chunks.length && state.voiceEngine === 'neural') {
        nextFetch = fetchNeuralChunk(chunks[i + 1], epoch, false);
      } else {
        nextFetch = Promise.resolve(null);
      }

      var playedNeural = false;
      if (blob) {
        playedNeural = await playBlobChunk(blob, epoch);
      }
      if (!playedNeural && epoch === state.turnEpoch) {
        await speakDeviceChunk(chunks[i], epoch, i === 0);
      }
      if (epoch !== state.turnEpoch) return;
      state.spokenPrefix += (state.spokenPrefix ? ' ' : '') + chunks[i];
    }

    if (epoch !== state.turnEpoch) return;
    stopLipSync();
    setPhase('idle');
    flushSpeakingLog();

    if (state.handsFree && state.micEnabled) {
      setTimeout(function () {
        if (epoch === state.turnEpoch && state.phase === 'idle') startListening(false);
      }, 360);
    }
  }

  /* ---------- Free OpenAI Whisper STT (MediaRecorder -> voice-transcribe) ---------- */
  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    var list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < list.length; i++) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i];
    }
    return '';
  }

  function cleanupRecorder() {
    if (state.recRaf) { cancelAnimationFrame(state.recRaf); state.recRaf = null; }
    state.recAnalyser = null;
    if (state.recStream) {
      try { state.recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      state.recStream = null;
    }
    if (state.recCtx) {
      try { state.recCtx.close(); } catch (_) {}
      state.recCtx = null;
    }
    state.recorder = null;
    setVoiceVisuals(0, [0.25, 0.35, 0.45, 0.35, 0.25], 0);
  }

  function stopListening(commit) {
    if (state.silenceTimer) { clearTimeout(state.silenceTimer); state.silenceTimer = null; }

    if (state.recorder && state.recorder.state === 'recording') {
      var rec = state.recorder;
      rec._shouldCommit = !!commit;
      try { rec.stop(); } catch (_) { cleanupRecorder(); }
      if (!commit) setPhase('idle');
      return;
    }

    var captured = state.interimText.trim();
    state.interimText = '';
    if (state.recognition) {
      var sr = state.recognition;
      state.recognition = null;
      try { sr.onend = null; sr.onerror = null; sr.onresult = null; sr.stop(); } catch (_) {}
    }
    if (commit && captured) {
      handleUserInput(captured, false);
    } else if (state.phase === 'listening') {
      setPhase('idle');
    }
  }

  async function transcribeWithWhisper(blob, epoch, wasInterrupted) {
    setPhase('thinking');
    try {
      var fd = new FormData();
      var ext = blob.type.indexOf('mp4') !== -1 ? 'mp4' : blob.type.indexOf('ogg') !== -1 ? 'ogg' : 'webm';
      fd.append('file', blob, 'speech.' + ext);
      fd.append('language', 'ja');
      if (state.lastTurn && state.lastTurn.reply) {
        fd.append('prompt', state.lastTurn.reply.slice(0, 120));
      }

      var headers = await resolveAuthHeaders(null);
      var res = await fetch(edgeUrl('voice-transcribe'), {
        method: 'POST',
        headers: headers,
        signal: state.abortCtrl ? state.abortCtrl.signal : undefined,
        body: fd
      });
      if (!res.ok) throw new Error('STT HTTP ' + res.status);
      var data = await res.json();
      if (epoch !== state.turnEpoch) return;

      var transcript = String((data && data.text) || '').trim();
      if (!transcript) {
        showNotice('Could not hear speech clearly. Tap to try again.', '\u0995\u09A5\u09BE \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u09B6\u09CB\u09A8\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 \u0986\u09AC\u09BE\u09B0 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C7 \u09AC\u09B2\u09C1\u09A8\u0964');
        setPhase('idle');
        return;
      }
      await handleUserInput(transcript, wasInterrupted);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (epoch !== state.turnEpoch) return;
      showNotice(
        'Whisper voice service unavailable — switching to browser voice or keyboard.',
        '\u09B9\u09C1\u0987\u09B8\u09AA\u09BE\u09B0 \u09AD\u09AF\u09BC\u09C7\u09B8 \u09B8\u09C7\u09AC\u09BE \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0 \u09AD\u09AF\u09BC\u09C7\u09B8 \u09AC\u09BE \u0995\u09BF\u09AC\u09CB\u09B0\u09CD\u09A1 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0 \u0995\u09B0\u09C1\u09A8\u0964'
      );
      setPhase('idle');
      openKeyboardDrawer(true);
    }
  }

  function startBrowserSpeechFallback(wasInterrupted) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setPhase('idle');
      openKeyboardDrawer(true);
      return;
    }
    var epoch = state.turnEpoch;
    var rec = new SR();
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.continuous = false;
    state.recognition = rec;
    state.interimText = '';
    setPhase('listening');

    rec.onresult = function (ev) {
      if (epoch !== state.turnEpoch) return;
      var fin = '';
      var intr = '';
      for (var i = 0; i < ev.results.length; i++) {
        var s = (ev.results[i][0] && ev.results[i][0].transcript) || '';
        if (ev.results[i].isFinal) fin += s;
        else intr += s;
      }
      state.interimText = (fin + intr).trim();
      if (els.userEcho && state.interimText) {
        els.userEcho.textContent = '\u201C' + state.interimText + '\u201D';
        els.userEcho.hidden = false;
      }
      if (state.silenceTimer) clearTimeout(state.silenceTimer);
      if (fin.trim()) stopListening(true);
      else if (state.interimText) {
        state.silenceTimer = setTimeout(function () {
          if (epoch === state.turnEpoch) stopListening(true);
        }, 1500);
      }
    };

    rec.onerror = function () {
      if (epoch !== state.turnEpoch) return;
      state.recognition = null;
      setPhase('idle');
    };
    rec.onend = function () {
      if (epoch !== state.turnEpoch) return;
      var txt = state.interimText.trim();
      state.recognition = null;
      state.interimText = '';
      if (txt) handleUserInput(txt, wasInterrupted);
      else if (state.phase === 'listening') setPhase('idle');
    };

    try { rec.start(); } catch (_) { setPhase('idle'); }
  }

  async function startListening(wasInterrupted) {
    stopAudioNow();
    stopListening(false);
    state.micEnabled = true;
    syncMicButton();
    showNotice('', '');

    if (!navigator.onLine || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      startBrowserSpeechFallback(wasInterrupted);
      return;
    }

    var epoch = state.turnEpoch;
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (epoch !== state.turnEpoch) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }

      var mime = pickRecorderMime();
      var recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorder._shouldCommit = true;
      state.recStream = stream;
      state.recorder = recorder;
      state.recChunks = [];
      state.recStartMs = performance.now();
      state.recHeardSpeech = false;
      state.recSilentSince = 0;

      recorder.ondataavailable = function (ev) {
        if (ev.data && ev.data.size > 0) state.recChunks.push(ev.data);
      };

      recorder.onstop = function () {
        var shouldCommit = recorder._shouldCommit;
        var chunks = state.recChunks.slice();
        var recMime = recorder.mimeType || mime || 'audio/webm';
        var durMs = performance.now() - state.recStartMs;
        var heard = state.recHeardSpeech;
        cleanupRecorder();

        if (!shouldCommit || epoch !== state.turnEpoch) return;
        if (!chunks.length || durMs < 350 || (!heard && durMs < 1100)) {
          setPhase('idle');
          return;
        }
        var blob = new Blob(chunks, { type: recMime });
        transcribeWithWhisper(blob, epoch, wasInterrupted);
      };

      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        state.recCtx = new AudioCtx();
        var src = state.recCtx.createMediaStreamSource(stream);
        var an = state.recCtx.createAnalyser();
        an.fftSize = 256;
        src.connect(an);
        state.recAnalyser = an;
        var buf = new Uint8Array(an.fftSize);
        var freq = new Uint8Array(an.frequencyBinCount);

        var monitor = function () {
          if (!state.recAnalyser || !state.recorder || state.recorder.state !== 'recording') return;
          an.getByteTimeDomainData(buf);
          an.getByteFrequencyData(freq);
          var sum = 0;
          for (var i = 0; i < buf.length; i++) {
            var v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          var rms = Math.sqrt(sum / buf.length);
          var lvl = Math.min(1, rms * 6);
          var bars = [
            0.24 + (freq[2] / 255) * 0.9,
            0.28 + (freq[5] / 255) * 0.95,
            0.34 + (freq[10] / 255) * 1.0,
            0.28 + (freq[16] / 255) * 0.95,
            0.24 + (freq[24] / 255) * 0.85
          ];
          setVoiceVisuals(lvl, bars, 0);

          var now = performance.now();
          if (rms > 0.028) {
            state.recHeardSpeech = true;
            state.recSilentSince = 0;
          } else if (state.recHeardSpeech) {
            if (!state.recSilentSince) state.recSilentSince = now;
            else if (now - state.recSilentSince >= 1350 && now - state.recStartMs >= 900) {
              stopListening(true);
              return;
            }
          }
          if (now - state.recStartMs >= 20000) {
            stopListening(true);
            return;
          }
          state.recRaf = requestAnimationFrame(monitor);
        };
        state.recRaf = requestAnimationFrame(monitor);
      }

      setPhase('listening');
      recorder.start(250);
    } catch (err) {
      cleanupRecorder();
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        state.micEnabled = false;
        syncMicButton();
        showNotice(
          'Microphone permission blocked. Type your reply using the keyboard icon.',
          '\u09AE\u09BE\u0987\u0995\u09CD\u09B0\u09CB\u09AB\u09CB\u09A8 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09AC\u09A8\u09CD\u09A7 \u0986\u099B\u09C7\u0964 \u0995\u09BF\u09AC\u09CB\u09B0\u09CD\u09A1 \u09A6\u09BF\u09AF\u09BC\u09C7 \u0989\u09A4\u09CD\u09A4\u09B0 \u09B2\u09BF\u0996\u09C1\u09A8\u0964'
        );
        setPhase('idle');
        openKeyboardDrawer(true);
      } else {
        startBrowserSpeechFallback(wasInterrupted);
      }
    }
  }

  /* ---------- Instant Tap-to-Interrupt Barge-In ---------- */
  function triggerBargeIn() {
    var wasActive = state.phase === 'speaking' || state.phase === 'thinking' || state.phase === 'preparing';
    state.turnEpoch += 1;
    if (state.abortCtrl) { try { state.abortCtrl.abort(); } catch (_) {} state.abortCtrl = null; }
    stopAudioNow();

    if (wasActive && state.spokenPrefix && state.history.length) {
      var last = state.history[state.history.length - 1];
      if (last && last.role === 'assistant') {
        last.text = state.spokenPrefix + '\u2026 [interrupted]';
      }
    }
    startListening(wasActive);
  }

  /* ---------- Offline / Network Fallback Brain ---------- */
  function buildLocalFallbackReply(userText, interrupted) {
    var lvl = state.level;
    return {
      reply: (interrupted ? '\u3042\u3001\u3059\u307F\u307E\u305B\u3093\u3002' : '\u306A\u308B\u307B\u3069\u3001\u3044\u3044\u3067\u3059\u306D\u3002') + '\n\u3082\u3046\u5C11\u3057\u8A73\u3057\u304F\u6559\u3048\u3066\u304F\u3060\u3055\u3044\u3002',
      replyRuby: (interrupted ? '\u3042\u3001\u3059\u307F\u307E\u305B\u3093\u3002' : '\u306A\u308B\u307B\u3069\u3001\u3044\u3044\u3067\u3059\u306D\u3002') + '\n\u3082\u3046<ruby>\u5C11<rt>\u3059\u3053</rt></ruby>\u3057<ruby>\u8A73<rt>\u304F\u308F</rt></ruby>\u3057\u304F<ruby>\u6559<rt>\u304A\u3057</rt></ruby>\u3048\u3066\u304F\u3060\u3055\u3044\u3002',
      en: 'I see, that sounds great. Please tell me a little more.',
      bn: '\u09AC\u09C1\u099D\u09B2\u09BE\u09AE, \u0996\u09C1\u09AC \u09AD\u09BE\u09B2\u09CB\u0964 \u0986\u09B0\u09C7\u0995\u099F\u09C1 \u09AC\u09BF\u09B8\u09CD\u09A4\u09BE\u09B0\u09BF\u09A4 \u09AC\u09B2\u09C1\u09A8\u0964',
      patterns: [{
        pattern: '\u301C\u3066\u304F\u3060\u3055\u3044',
        level: lvl,
        formation: 'Verb \u3066-form + \u304F\u3060\u3055\u3044',
        en: 'Polite request ("please tell me").',
        bn: '\u09AD\u09A6\u09CD\u09B0 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7 ("\u09A6\u09AF\u09BC\u09BE \u0995\u09B0\u09C7 \u09AC\u09B2\u09C1\u09A8")\u0964',
        example: '\u3086\u3063\u304F\u308A\u8A71\u3057\u3066\u304F\u3060\u3055\u3044\u3002'
      }]
    };
  }

  async function handleUserInput(userText, wasInterrupted) {
    var clean = String(userText || '').trim();
    if (!clean) return;

    var epoch = ++state.turnEpoch;
    if (state.abortCtrl) { try { state.abortCtrl.abort(); } catch (_) {} }
    state.abortCtrl = new AbortController();

    stopAudioNow();
    setPhase('thinking');

    if (els.userEcho) {
      els.userEcho.textContent = '\u201C' + clean + '\u201D';
      els.userEcho.hidden = false;
    }

    state.history.push({ role: 'user', text: clean });
    if (state.history.length > 16) state.history = state.history.slice(-16);

    var topics = getTopics();
    var topicLabel = (topics[state.topic] && topics[state.topic].en) || state.topic;
    var prof = getScenarioProfile();
    var result = null;

    try {
      var headers = await resolveAuthHeaders('application/json');
      var res = await fetch(edgeUrl('voice-tutor'), {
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
          tone: prof.tone,
          temperature: prof.temp,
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
          patterns: Array.isArray(data.patterns) ? data.patterns : [],
          candidates: Array.isArray(data.candidates) ? data.candidates : []
        };
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    if (epoch !== state.turnEpoch) return;
    if (!result) {
      result = buildLocalFallbackReply(clean, wasInterrupted);
      showNotice('Offline partner mode active.', '\u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u09AA\u09BE\u09B0\u09CD\u099F\u09A8\u09BE\u09B0 \u09AE\u09CB\u09A1 \u099A\u09BE\u09B2\u09C1 \u0986\u099B\u09C7\u0964');
    } else {
      showNotice('', '');
    }

    state.history.push({ role: 'assistant', text: result.reply });
    renderTurn(result);
    await speakMoonSerialized(result.reply, epoch);
  }

  /* ---------- Sheets & Controls ---------- */
  function closeAllSheets() {
    if (els.sheet) els.sheet.hidden = true;
    if (els.grammarSheet) els.grammarSheet.hidden = true;
    if (els.scrim) els.scrim.hidden = true;
  }

  function openSettingsSheet() {
    closeAllSheets();
    buildSettingsUI();
    if (els.sheet) els.sheet.hidden = false;
    if (els.scrim) els.scrim.hidden = false;
    if (els.sheetClose) els.sheetClose.focus();
  }

  function openGrammarSheet() {
    closeAllSheets();
    renderGrammarSheet();
    if (els.grammarSheet) els.grammarSheet.hidden = false;
    if (els.scrim) els.scrim.hidden = false;
    if (els.grammarClose) els.grammarClose.focus();
  }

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
          updateContextHeader();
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
          updateContextHeader();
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
        var p = SCENARIO_PROFILES[k];
        var tName = bn2 ? (topics[k].bn || topics[k].en) : topics[k].en;
        var toneName = p ? (bn2 ? p.labelBn : p.labelEn) : '';
        opt.textContent = toneName ? (tName + ' \u2014 ' + toneName) : tName;
        if (k === state.topic) opt.selected = true;
        els.topicSelect.appendChild(opt);
      });
    }

    if (els.voiceEngine) els.voiceEngine.value = state.voiceEngine;
    if (els.speedInput) els.speedInput.value = String(state.speed);
    if (els.speedValue) els.speedValue.textContent = state.speed.toFixed(2).replace(/0$/, '') + '\u00D7';
    if (els.handsFree) els.handsFree.checked = state.handsFree;
  }

  function startOpeningTurn(autoSpeak) {
    state.turnEpoch += 1;
    state.history = [{ role: 'assistant', text: OPENING_TURN.reply }];
    if (els.userEcho) els.userEcho.hidden = true;
    renderTurn(OPENING_TURN);
    if (autoSpeak) speakMoonSerialized(OPENING_TURN.reply, state.turnEpoch);
    else {
      setPhase('idle');
      prewarmOpeningAudio();
    }
  }

  function bindElements() {
    els.root = document.getElementById('tutor-root');
    els.avatar = document.getElementById('moon-avatar');
    els.photo = document.getElementById('moon-photo');
    els.svgFallback = document.getElementById('moon-svg-fallback');
    els.status = document.getElementById('tutor-status');
    els.timer = document.getElementById('tutor-timer');
    els.profileChip = document.getElementById('tutor-profile-chip');
    els.contextBtn = document.getElementById('tutor-context-btn');
    els.levelBadge = document.getElementById('tutor-level-badge');
    els.subtitle = document.getElementById('tutor-subtitle');
    els.btnTheme = document.getElementById('btn-theme');
    els.btnSettings = document.getElementById('btn-settings');
    els.moonJp = document.getElementById('moon-jp');
    els.moonTr = document.getElementById('moon-tr');
    els.coachNote = document.getElementById('coach-note');
    els.btnGrammar = document.getElementById('btn-grammar');
    els.btnGrammarLabel = document.getElementById('btn-grammar-label');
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
    els.grammarSheet = document.getElementById('grammar-sheet');
    els.grammarClose = document.getElementById('grammar-close');
    els.grammarList = document.getElementById('grammar-list');
    els.levelPills = document.getElementById('level-pills');
    els.modePills = document.getElementById('mode-pills');
    els.topicSelect = document.getElementById('topic-select');
    els.voiceEngine = document.getElementById('voice-engine');
    els.voiceSelect = document.getElementById('voice-select');
    els.speedInput = document.getElementById('speed-input');
    els.speedValue = document.getElementById('speed-value');
    els.handsFree = document.getElementById('handsfree-toggle');
    els.btnReset = document.getElementById('btn-reset-chat');
  }

  function init() {
    bindElements();

    if (els.photo && els.svgFallback) {
      els.photo.addEventListener('error', function () {
        els.photo.hidden = true;
        els.svgFallback.hidden = false;
      });
      if (els.photo.complete && els.photo.naturalWidth === 0) {
        els.photo.hidden = true;
        els.svgFallback.hidden = false;
      }
    }

    loadPrefs();
    updateContextHeader();
    buildSettingsUI();
    syncMicButton();
    scheduleBlink();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
    }

    setInterval(function () {
      if (els.timer) els.timer.textContent = formatMMSS((Date.now() - state.sessionStartMs) / 1000);
    }, 1000);

    if (els.btnTheme) {
      els.btnTheme.addEventListener('click', function () {
        if (window.Theme && typeof window.Theme.toggle === 'function') window.Theme.toggle();
      });
    }
    if (els.btnSettings) els.btnSettings.addEventListener('click', openSettingsSheet);
    if (els.contextBtn) els.contextBtn.addEventListener('click', openSettingsSheet);
    if (els.btnGrammar) els.btnGrammar.addEventListener('click', openGrammarSheet);
    if (els.sheetClose) els.sheetClose.addEventListener('click', closeAllSheets);
    if (els.grammarClose) els.grammarClose.addEventListener('click', closeAllSheets);
    if (els.scrim) els.scrim.addEventListener('click', closeAllSheets);

    if (els.moonTr) {
      els.moonTr.addEventListener('click', function () {
        state.showTranslation = !state.showTranslation;
        if (state.lastTurn) renderTurn(state.lastTurn);
      });
    }

    function onPrimaryTrigger() {
      ensureAudioEl();
      if (state.phase === 'speaking' || state.phase === 'thinking' || state.phase === 'preparing') {
        triggerBargeIn();
      } else if (state.phase === 'listening') {
        stopListening(true);
      } else {
        startListening(false);
      }
    }
    if (els.pill) els.pill.addEventListener('click', onPrimaryTrigger);
    if (els.btnOrb) els.btnOrb.addEventListener('click', onPrimaryTrigger);

    if (els.btnKbd) {
      els.btnKbd.addEventListener('click', function () {
        openKeyboardDrawer(els.kbdDrawer.hidden);
      });
    }
    if (els.kbdForm) {
      els.kbdForm.addEventListener('submit', function (e) {
        e.preventDefault();
        ensureAudioEl();
        var val = (els.kbdInput && els.kbdInput.value || '').trim();
        if (!val) return;
        els.kbdInput.value = '';
        handleUserInput(val, state.phase === 'speaking' || state.phase === 'thinking' || state.phase === 'preparing');
      });
    }

    if (els.btnReplay) {
      els.btnReplay.addEventListener('click', function () {
        if (!state.lastTurn) return;
        ensureAudioEl();
        state.turnEpoch += 1;
        stopListening(false);
        speakMoonSerialized(state.lastTurn.reply || state.lastTurn.jp || '', state.turnEpoch);
      });
    }

    if (els.btnMic) {
      els.btnMic.addEventListener('click', function () {
        state.micEnabled = !state.micEnabled;
        syncMicButton();
        if (!state.micEnabled) {
          stopListening(false);
        } else if (state.phase === 'idle') {
          startListening(false);
        }
      });
    }

    if (els.btnClose) {
      els.btnClose.addEventListener('click', function () {
        state.turnEpoch += 1;
        stopAudioNow();
        stopListening(false);
        flushSpeakingLog();
        location.href = 'home.html';
      });
    }

    if (els.topicSelect) {
      els.topicSelect.addEventListener('change', function () {
        state.topic = els.topicSelect.value;
        savePrefs();
        updateContextHeader();
        if (state.lastTurn) renderCandidates([]);
      });
    }
    if (els.voiceEngine) {
      els.voiceEngine.addEventListener('change', function () {
        state.voiceEngine = els.voiceEngine.value === 'device' ? 'device' : 'neural';
        savePrefs();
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
        updateContextHeader();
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
        ensureAudioEl();
        closeAllSheets();
        startOpeningTurn(true);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllSheets();
    });

    window.addEventListener('pagehide', function () {
      stopAudioNow();
      stopListening(false);
      flushSpeakingLog();
    });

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
    speak: function (txt) { state.turnEpoch += 1; return speakMoonSerialized(txt, state.turnEpoch); },
    getState: function () { return state.phase; }
  };
})();
