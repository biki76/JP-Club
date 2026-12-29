/* Commit 3 — Shadowing & Speaking Lab with Per-Line Whisper Speak & Check (localStorage -> cloud.js) */
(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_shadowing_progress';
  const CHECKS_KEY = 'jpclub_shadowing_checks';
  const PREFS_KEY = 'jpclub_prefs';
  const SPEAK_LOG_KEY = 'nihongo_speak_log';
  const SPEAK_META_KEY = 'nihongo_speak_meta';
  const PASS_THRESHOLD = 78;

  const SVG = {
    speaker: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    stop: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    mic: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>',
    play: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    check: '<svg class="sh-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    cross: '<svg class="sh-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    retry: '<svg class="sh-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/></svg>',
    back: '<svg class="sh-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>'
  };

  const state = {
    track: 'elem',
    cache: {},
    activeDialog: null,
    roleMute: 'none',
    speed: 1.0,
    playingIdx: -1,
    isPlayingAll: false,
    completed: loadCompleted(),
    checks: loadChecks(),
    /* Full-dialogue local recorder */
    recorder: null,
    chunks: [],
    recordingUrl: null,
    isRecording: false,
    playStartMs: 0,
    recStartMs: 0,
    /* Per-line Speak & Check state */
    checkEpoch: 0,
    activeCheckIdx: -1,
    checkPhase: 'idle', // 'idle' | 'recording' | 'checking' | 'result' | 'error'
    checkRecorder: null,
    checkStream: null,
    checkChunks: [],
    checkCtx: null,
    checkAnalyser: null,
    checkRaf: null,
    checkStartMs: 0,
    checkHeardSpeech: false,
    checkSilentSince: 0,
    checkRecognition: null,
    checkResults: {} // keyed by `${dlgId}:${idx}` -> { score, passed, diff, spoken, audioUrl, errMsg }
  };

  let renderSeq = 0;

  const els = {
    pill: null,
    tabs: [],
    list: null,
    stage: null
  };

  function bindEls() {
    els.pill = document.getElementById('sh-progress-pill');
    els.tabs = Array.from(document.querySelectorAll('.sh-tab'));
    els.list = document.getElementById('sh-list');
    els.stage = document.getElementById('sh-stage');
  }

  function loadCompleted() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCompleted() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.completed));
    updatePill();
  }

  function loadChecks() {
    try {
      const obj = JSON.parse(localStorage.getItem(CHECKS_KEY) || '{}');
      return obj && typeof obj === 'object' ? obj : {};
    } catch (_) {
      return {};
    }
  }

  function saveChecks() {
    localStorage.setItem(CHECKS_KEY, JSON.stringify(state.checks));
  }

  function getSavedLineCheck(dlgId, idx) {
    const d = state.checks[dlgId];
    return (d && d[String(idx)]) || null;
  }

  function setSavedLineCheck(dlgId, idx, score, passed) {
    if (!state.checks[dlgId] || typeof state.checks[dlgId] !== 'object') {
      state.checks[dlgId] = {};
    }
    const prev = state.checks[dlgId][String(idx)];
    state.checks[dlgId][String(idx)] = {
      score: Math.max(score, prev ? Number(prev.score) || 0 : 0),
      lastScore: score,
      passed: Boolean(passed || (prev && prev.passed)),
      at: Date.now()
    };
    saveChecks();

    /* Auto-mark dialogue completed when every line has passed */
    const dlg = state.activeDialog;
    if (dlg && dlg.id === dlgId && Array.isArray(dlg.lines) && dlg.lines.length > 0) {
      const passedCount = countPassedLines(dlg);
      if (passedCount === dlg.lines.length && state.completed.indexOf(dlgId) === -1) {
        state.completed.push(dlgId);
        saveCompleted();
      }
    }
  }

  function countPassedLines(dlg) {
    if (!dlg || !Array.isArray(dlg.lines)) return 0;
    let count = 0;
    for (let i = 0; i < dlg.lines.length; i++) {
      const c = getSavedLineCheck(dlg.id, i);
      if (c && c.passed) count += 1;
    }
    return count;
  }

  function dayStr(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function logSpeakingSeconds(seconds) {
    const delta = Math.min(600, Math.max(0, Math.round(Number(seconds) || 0)));
    if (delta <= 0) return;

    if (window.JPClubSpeakingLog && typeof window.JPClubSpeakingLog.addSeconds === 'function') {
      window.JPClubSpeakingLog.addSeconds(delta);
      return;
    }

    try {
      const lg = JSON.parse(localStorage.getItem(SPEAK_LOG_KEY) || '{}') || {};
      const meta = JSON.parse(localStorage.getItem(SPEAK_META_KEY) || '{}') || {};
      const now = new Date();
      const today = dayStr(now);
      const yDate = new Date(now.getTime());
      yDate.setDate(yDate.getDate() - 1);
      const yesterday = dayStr(yDate);

      lg[today] = (Number(lg[today]) || 0) + delta;
      if (meta.streakLastDay !== today) {
        meta.streakCurrent = meta.streakLastDay === yesterday ? (Number(meta.streakCurrent) || 0) + 1 : 1;
        meta.streakLastDay = today;
        meta.streakLongest = Math.max(Number(meta.streakLongest) || 0, meta.streakCurrent);
      }

      localStorage.setItem(SPEAK_LOG_KEY, JSON.stringify(lg));
      localStorage.setItem(SPEAK_META_KEY, JSON.stringify(meta));
    } catch (_) {}
  }

  function flushPlayTimer(minSec) {
    if (!state.playStartMs) return;
    const elapsed = Math.round((Date.now() - state.playStartMs) / 1000);
    state.playStartMs = 0;
    const sec = Math.max(minSec || 0, elapsed);
    if (sec > 0) logSpeakingSeconds(sec);
  }

  function flushRecTimer() {
    if (!state.recStartMs) return;
    const elapsed = Math.max(1, Math.round((Date.now() - state.recStartMs) / 1000));
    state.recStartMs = 0;
    logSpeakingSeconds(elapsed);
  }

  function isBn() {
    let ui = '';
    try {
      ui = localStorage.getItem('nihongo_ui_lang') ||
        localStorage.getItem('nihongo_lang') ||
        localStorage.getItem('jpclub_lang') ||
        localStorage.getItem('ui_lang') || '';
    } catch (_) {}
    const raw = (ui || document.documentElement.getAttribute('data-lang') || document.documentElement.lang || 'en').toLowerCase();
    return raw.indexOf('bn') === 0;
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function updatePill() {
    if (!els.pill) return;
    const count = state.completed.length;
    const en = count + ' Done';
    const bn = count + '\u099F\u09BF \u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8';
    els.pill.setAttribute('data-en', en);
    els.pill.setAttribute('data-bn', bn);
    els.pill.textContent = isBn() ? bn : en;
  }

  /* ---------- Kana-Normalized LCS Pronunciation Diff & Scorer ---------- */
  function normalizeJp(str) {
    const s = String(str || '').normalize('NFKC');
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      /* Convert Katakana -> Hiragana for fair phonetic comparison */
      if (code >= 0x30A1 && code <= 0x30F6) {
        out += String.fromCharCode(code - 0x60);
      } else {
        out += s[i];
      }
    }
    return out.replace(/[\s\u3000。、！？!?,.\-ー〜～・・「」『』（）()\[\]'"…]/g, '');
  }

  function computeLcsAlignment(targetRaw, spokenRaw) {
    const tChars = Array.from(normalizeJp(targetRaw));
    const sChars = Array.from(normalizeJp(spokenRaw));
    const m = tChars.length;
    const n = sChars.length;
    if (m === 0) return { score: 0, diff: [] };
    if (n === 0) return { score: 0, diff: tChars.map(function (ch) { return { ch: ch, ok: false }; }) };

    const dp = Array.from({ length: m + 1 }, function () { return new Uint16Array(n + 1); });
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (tChars[i - 1] === sChars[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
        else dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }

    const matchedTarget = new Array(m).fill(false);
    let i = m;
    let j = n;
    while (i > 0 && j > 0) {
      if (tChars[i - 1] === sChars[j - 1]) {
        matchedTarget[i - 1] = true;
        i -= 1;
        j -= 1;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        i -= 1;
      } else {
        j -= 1;
      }
    }

    const lcs = dp[m][n];
    const recall = lcs / m;
    const precision = lcs / n;
    const f1 = (recall + precision) > 0 ? (2 * recall * precision) / (recall + precision) : 0;
    const score = Math.min(100, Math.round(f1 * 100));

    /* Preserve original target characters (before hiragana conversion) for readable diff display */
    const displayChars = Array.from(String(targetRaw || '').replace(/[\s\u3000。、！？!?,.\-ー〜～・・「」『』（）()\[\]'"…]/g, ''));
    const diff = tChars.map(function (ch, idx) {
      return { ch: displayChars[idx] || ch, ok: matchedTarget[idx] };
    });

    return { score: score, diff: diff };
  }

  function scorePronunciation(spoken, targetJa, targetFuri) {
    const jaRes = computeLcsAlignment(targetJa || '', spoken || '');
    const furiRes = targetFuri ? computeLcsAlignment(targetFuri, spoken || '') : { score: -1, diff: [] };
    const best = furiRes.score > jaRes.score ? furiRes : jaRes;
    return {
      score: best.score,
      passed: best.score >= PASS_THRESHOLD,
      diff: best.diff,
      spoken: String(spoken || '').trim()
    };
  }

  /* ---------- Whisper Edge Helper ---------- */
  function edgeUrl(slug) {
    const cfg = window.SUPABASE_CONFIG || {};
    return cfg.url ? (cfg.url.replace(/\/$/, '') + '/functions/v1/' + slug) : ('/functions/v1/' + slug);
  }

  async function resolveAuthHeaders() {
    const cfg = window.SUPABASE_CONFIG || {};
    const anon = cfg.anonKey || '';
    let token = anon;
    try {
      var client = window.__sb || (window.CloudSync && window.CloudSync.client) || window.supabase;
      if (client && client.auth) {
        const s = await client.auth.getSession();
        if (s && s.data && s.data.session && s.data.session.access_token) {
          token = s.data.session.access_token;
        }
      }
    } catch (_) {}
    const headers = {};
    if (anon) headers.apikey = anon;
    if (token) headers.authorization = 'Bearer ' + token;
    return headers;
  }

  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (let i = 0; i < list.length; i++) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i];
    }
    return '';
  }

  /* ---------- Per-Line Speak & Check Recorder & Whisper Verifier ---------- */
  function cleanupCheckRecorder() {
    if (state.checkRaf) { cancelAnimationFrame(state.checkRaf); state.checkRaf = null; }
    state.checkAnalyser = null;
    if (state.checkStream) {
      try { state.checkStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      state.checkStream = null;
    }
    if (state.checkCtx) {
      try { state.checkCtx.close(); } catch (_) {}
      state.checkCtx = null;
    }
    state.checkRecorder = null;
    if (state.checkRecognition) {
      const sr = state.checkRecognition;
      state.checkRecognition = null;
      try { sr.onend = null; sr.onerror = null; sr.onresult = null; sr.stop(); } catch (_) {}
    }
  }

  function cancelLineCheck(clearActive) {
    state.checkEpoch += 1;
    if (state.checkRecorder && state.checkRecorder.state === 'recording') {
      state.checkRecorder._commit = false;
      try { state.checkRecorder.stop(); } catch (_) {}
    }
    cleanupCheckRecorder();
    state.checkPhase = 'idle';
    if (clearActive) state.activeCheckIdx = -1;
  }

  function stopLineCheckAndSubmit() {
    if (state.checkRecorder && state.checkRecorder.state === 'recording') {
      state.checkRecorder._commit = true;
      try { state.checkRecorder.stop(); } catch (_) { cleanupCheckRecorder(); }
      return;
    }
    if (state.checkRecognition) {
      try { state.checkRecognition.stop(); } catch (_) {}
    }
  }

  async function runWhisperCheck(blob, dlg, idx, epoch) {
    const ln = dlg.lines[idx];
    const key = dlg.id + ':' + idx;
    const prev = state.checkResults[key];
    if (prev && prev.audioUrl) {
      try { URL.revokeObjectURL(prev.audioUrl); } catch (_) {}
    }
    const audioUrl = URL.createObjectURL(blob);

    state.checkPhase = 'checking';
    updateLineCheckPanel(idx);

    try {
      const fd = new FormData();
      const ext = blob.type.indexOf('mp4') !== -1 ? 'mp4' : blob.type.indexOf('ogg') !== -1 ? 'ogg' : 'webm';
      fd.append('file', blob, 'shadow-' + idx + '.' + ext);
      fd.append('language', 'ja');
      /* Light vocabulary hint helps Whisper recognize proper nouns without forcing a fake pass */
      const headers = await resolveAuthHeaders();
      const res = await fetch(edgeUrl('voice-transcribe'), {
        method: 'POST',
        headers: headers,
        body: fd
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (epoch !== state.checkEpoch) return;

      const spoken = String((data && data.text) || '').trim();
      if (!spoken) {
        state.checkPhase = 'error';
        state.checkResults[key] = {
          audioUrl: audioUrl,
          errEn: 'No Japanese speech detected. Speak clearly closer to the mic and try again.',
          errBn: '\u0995\u09CB\u09A8\u09CB \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u0995\u09A5\u09BE \u09B6\u09A8\u09BE\u0995\u09CD\u09A4 \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 \u09AE\u09BE\u0987\u0995\u09C7\u09B0 \u0995\u09BE\u099B\u09C7 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u09AC\u09B2\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964'
        };
        updateLineCheckPanel(idx);
        return;
      }

      const scored = scorePronunciation(spoken, ln.ja, ln.furigana);
      scored.audioUrl = audioUrl;
      state.checkResults[key] = scored;
      state.checkPhase = 'result';
      setSavedLineCheck(dlg.id, idx, scored.score, scored.passed);
      refreshLineVisualState(idx);
      updateCheckSummaryBar();
      updateLineCheckPanel(idx);
    } catch (_) {
      if (epoch !== state.checkEpoch) return;
      state.checkPhase = 'error';
      state.checkResults[key] = {
        audioUrl: audioUrl,
        errEn: 'Could not reach Whisper check right now. Listen to your recording or retry.',
        errBn: '\u098F\u0987 \u09AE\u09C1\u09B9\u09C2\u09B0\u09CD\u09A4\u09C7 \u09B9\u09C1\u0987\u09B8\u09AA\u09BE\u09B0 \u09AF\u09BE\u099A\u09BE\u0987 \u09B8\u0982\u09AF\u09CB\u0997 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 \u09A8\u09BF\u099C\u09C7\u09B0 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u09B6\u09C1\u09A8\u09C1\u09A8 \u09AC\u09BE \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964'
      };
      updateLineCheckPanel(idx);
    }
  }

  function startOfflineSpeechCheck(dlg, idx, epoch) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const key = dlg.id + ':' + idx;
    if (!SR) {
      state.checkPhase = 'error';
      state.checkResults[key] = {
        errEn: 'Offline speech check requires internet (Whisper) or a browser with SpeechRecognition.',
        errBn: '\u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987\u09AF\u09BC\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09A8\u09C7\u099F (\u09B9\u09C1\u0987\u09B8\u09AA\u09BE\u09B0) \u09AA\u09CD\u09B0\u09AF\u09BC\u09CB\u099C\u09A8\u0964'
      };
      updateLineCheckPanel(idx);
      return;
    }

    const ln = dlg.lines[idx];
    const rec = new SR();
    rec.lang = 'ja-JP';
    rec.interimResults = false;
    rec.continuous = false;
    state.checkRecognition = rec;
    state.checkPhase = 'recording';
    state.checkStartMs = Date.now();
    updateLineCheckPanel(idx);

    let got = '';
    rec.onresult = function (ev) {
      for (let i = 0; i < ev.results.length; i++) {
        got += (ev.results[i][0] && ev.results[i][0].transcript) || '';
      }
    };
    rec.onerror = function () {
      if (epoch !== state.checkEpoch) return;
      state.checkRecognition = null;
      state.checkPhase = 'error';
      state.checkResults[key] = {
        errEn: 'Could not recognize speech. Please try again.',
        errBn: '\u0995\u09A5\u09BE \u09B6\u09A8\u09BE\u0995\u09CD\u09A4 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964'
      };
      updateLineCheckPanel(idx);
    };
    rec.onend = function () {
      if (epoch !== state.checkEpoch) return;
      state.checkRecognition = null;
      const elapsed = Math.max(1, Math.round((Date.now() - state.checkStartMs) / 1000));
      logSpeakingSeconds(elapsed);
      if (!got.trim()) {
        state.checkPhase = 'error';
        state.checkResults[key] = {
          errEn: 'No speech detected. Try again.',
          errBn: '\u0995\u09CB\u09A8\u09CB \u0995\u09A5\u09BE \u09B6\u09CB\u09A8\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964'
        };
        updateLineCheckPanel(idx);
        return;
      }
      const scored = scorePronunciation(got.trim(), ln.ja, ln.furigana);
      state.checkResults[key] = scored;
      state.checkPhase = 'result';
      setSavedLineCheck(dlg.id, idx, scored.score, scored.passed);
      refreshLineVisualState(idx);
      updateCheckSummaryBar();
      updateLineCheckPanel(idx);
    };
    try { rec.start(); } catch (_) {}
  }

  async function startLineCheck(idx) {
    const dlg = state.activeDialog;
    if (!dlg || !dlg.lines || !dlg.lines[idx]) return;

    /* If already recording this exact line, tapping mic stops and submits */
    if (state.activeCheckIdx === idx && state.checkPhase === 'recording') {
      stopLineCheckAndSubmit();
      return;
    }

    stopPlayback();
    const prevIdx = state.activeCheckIdx;
    cancelLineCheck(false);
    state.activeCheckIdx = idx;
    if (prevIdx >= 0 && prevIdx !== idx) updateLineCheckPanel(prevIdx);

    const epoch = ++state.checkEpoch;
    const key = dlg.id + ':' + idx;

    if (!navigator.onLine || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      startOfflineSpeechCheck(dlg, idx, epoch);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (epoch !== state.checkEpoch) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }

      const mime = pickRecorderMime();
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mr._commit = true;
      state.checkStream = stream;
      state.checkRecorder = mr;
      state.checkChunks = [];
      state.checkStartMs = performance.now();
      state.checkHeardSpeech = false;
      state.checkSilentSince = 0;

      mr.ondataavailable = function (ev) {
        if (ev.data && ev.data.size > 0) state.checkChunks.push(ev.data);
      };

      mr.onstop = function () {
        const shouldCommit = mr._commit;
        const chunks = state.checkChunks.slice();
        const recMime = mr.mimeType || mime || 'audio/webm';
        const durMs = performance.now() - state.checkStartMs;
        cleanupCheckRecorder();

        if (!shouldCommit || epoch !== state.checkEpoch) return;
        logSpeakingSeconds(Math.max(1, Math.round(durMs / 1000)));

        if (!chunks.length || durMs < 350) {
          state.checkPhase = 'error';
          state.checkResults[key] = {
            errEn: 'Recording was too short. Read the full Japanese sentence and try again.',
            errBn: '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u0996\u09C1\u09AC \u099B\u09CB\u099F \u099B\u09BF\u09B2\u0964 \u09AA\u09C1\u09B0\u09CB \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u09AC\u09BE\u0995\u09CD\u09AF\u099F\u09BF \u09AA\u09A1\u09BC\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964'
          };
          updateLineCheckPanel(idx);
          return;
        }
        const blob = new Blob(chunks, { type: recMime });
        runWhisperCheck(blob, dlg, idx, epoch);
      };

      /* Live amplitude bar + auto-submit after 1.4s silence post-speech */
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        state.checkCtx = new AudioCtx();
        const src = state.checkCtx.createMediaStreamSource(stream);
        const an = state.checkCtx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        state.checkAnalyser = an;
        const buf = new Uint8Array(an.fftSize);

        const tick = function () {
          if (!state.checkAnalyser || !state.checkRecorder || state.checkRecorder.state !== 'recording') return;
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / buf.length);
          const pct = Math.min(100, Math.max(6, Math.round(rms * 520)));
          const meter = document.getElementById('sh-meter-' + idx);
          if (meter) meter.style.width = pct + '%';

          const now = performance.now();
          if (rms > 0.028) {
            state.checkHeardSpeech = true;
            state.checkSilentSince = 0;
          } else if (state.checkHeardSpeech) {
            if (!state.checkSilentSince) state.checkSilentSince = now;
            else if (now - state.checkSilentSince >= 1400 && now - state.checkStartMs >= 900) {
              stopLineCheckAndSubmit();
              return;
            }
          }
          if (now - state.checkStartMs >= 16000) {
            stopLineCheckAndSubmit();
            return;
          }
          state.checkRaf = requestAnimationFrame(tick);
        };
        state.checkRaf = requestAnimationFrame(tick);
      }

      state.checkPhase = 'recording';
      mr.start(250);
      updateLineCheckPanel(idx);
    } catch (_) {
      cleanupCheckRecorder();
      state.checkPhase = 'error';
      state.checkResults[key] = {
        errEn: 'Microphone permission denied. Allow mic access in browser settings to test pronunciation.',
        errBn: '\u09AE\u09BE\u0987\u0995\u09CD\u09B0\u09CB\u09AB\u09CB\u09A8 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF\u0964 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987\u09AF\u09BC\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u09AE\u09BE\u0987\u0995 \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C1\u09A8\u0964'
      };
      updateLineCheckPanel(idx);
    }
  }

  function refreshLineVisualState(idx) {
    const dlg = state.activeDialog;
    if (!dlg) return;
    const row = document.getElementById('sh-line-' + idx);
    if (!row) return;
    const saved = getSavedLineCheck(dlg.id, idx);
    const live = state.checkResults[dlg.id + ':' + idx];

    row.classList.remove('is-pass', 'is-fail');
    if (live && typeof live.passed === 'boolean') {
      row.classList.add(live.passed ? 'is-pass' : 'is-fail');
    } else if (saved) {
      row.classList.add(saved.passed ? 'is-pass' : 'is-fail');
    }

    const badge = document.getElementById('sh-badge-' + idx);
    if (badge) {
      const bn = isBn();
      const score = (live && typeof live.score === 'number') ? live.score : (saved ? (saved.lastScore != null ? saved.lastScore : saved.score) : null);
      const passed = (live && typeof live.passed === 'boolean') ? live.passed : (saved ? saved.passed : null);
      if (score === null) {
        badge.hidden = true;
      } else {
        badge.hidden = false;
        badge.className = 'sh-verdict-badge ' + (passed ? 'is-pass' : 'is-fail');
        badge.innerHTML = passed
          ? SVG.check + '<span>' + (bn ? '\u0989\u09A4\u09CD\u09A4\u09C0\u09B0\u09CD\u09A3' : 'Passed') + ' \u00B7 ' + score + '%</span>'
          : SVG.cross + '<span>' + (bn ? '\u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE' : 'Retry') + ' \u00B7 ' + score + '%</span>';
      }
    }
  }

  function updateCheckSummaryBar() {
    const dlg = state.activeDialog;
    const pill = document.getElementById('sh-check-summary-pill');
    if (!dlg || !pill) return;
    const bn = isBn();
    const passed = countPassedLines(dlg);
    const total = Array.isArray(dlg.lines) ? dlg.lines.length : 0;
    pill.classList.toggle('is-complete', total > 0 && passed === total);
    pill.innerHTML = (passed === total && total > 0 ? SVG.check : SVG.mic) +
      '<span>' + (bn ? '\u0989\u09A4\u09CD\u09A4\u09C0\u09B0\u09CD\u09A3 ' + passed + ' / ' + total : 'Passed ' + passed + ' / ' + total) + '</span>';
  }

  function updateLineCheckPanel(idx) {
    const dlg = state.activeDialog;
    if (!dlg) return;
    const panel = document.getElementById('sh-check-panel-' + idx);
    const micBtn = document.getElementById('sh-check-btn-' + idx);
    if (!panel) return;

    const bn = isBn();
    const isActive = state.activeCheckIdx === idx;
    const isRec = isActive && state.checkPhase === 'recording';
    if (micBtn) {
      micBtn.classList.toggle('is-active', isRec);
      micBtn.innerHTML = isRec ? SVG.stop : SVG.mic;
      micBtn.setAttribute('aria-label', isRec
        ? (bn ? '\u09A5\u09BE\u09AE\u09BE\u09A8 \u0993 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8' : 'Stop and check')
        : (bn ? '\u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8' : 'Check pronunciation'));
    }

    if (!isActive || state.checkPhase === 'idle') {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }

    panel.hidden = false;
    panel.innerHTML = '';

    if (state.checkPhase === 'recording') {
      const bar = document.createElement('div');
      bar.className = 'sh-live-bar';

      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.className = 'sh-btn sh-btn-danger sh-btn-icon';
      stopBtn.innerHTML = SVG.stop;
      stopBtn.setAttribute('aria-label', bn ? '\u09A5\u09BE\u09AE\u09BE\u09A8' : 'Stop');
      stopBtn.addEventListener('click', stopLineCheckAndSubmit);

      const info = document.createElement('div');
      info.className = 'sh-live-info';
      const title = document.createElement('div');
      title.className = 'sh-live-title';
      title.textContent = bn ? '\u09B6\u09C1\u09A8\u099B\u09C7\u2026 \u0989\u09AA\u09B0\u09C7\u09B0 \u09AC\u09BE\u0995\u09CD\u09AF\u099F\u09BF \u09AA\u09A1\u09BC\u09C1\u09A8 (\u09B6\u09C7\u09B7 \u09B9\u09B2\u09C7 \u09AC\u09BE\u099F\u09A8\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C1\u09A8)' : 'Listening\u2026 Read the sentence aloud (or tap Stop)';
      const track = document.createElement('div');
      track.className = 'sh-meter-track';
      const fill = document.createElement('div');
      fill.id = 'sh-meter-' + idx;
      fill.className = 'sh-meter-fill';
      track.appendChild(fill);
      info.appendChild(title);
      info.appendChild(track);

      bar.appendChild(stopBtn);
      bar.appendChild(info);
      panel.appendChild(bar);
      return;
    }

    if (state.checkPhase === 'checking') {
      const msg = document.createElement('div');
      msg.className = 'sh-live-title';
      msg.textContent = bn ? '\u0993\u09AA\u09C7\u09A8\u098F\u0986\u0987 \u09B9\u09C1\u0987\u09B8\u09AA\u09BE\u09B0 \u09A6\u09BF\u09AF\u09BC\u09C7 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987 \u09B9\u099A\u09CD\u099B\u09C7\u2026' : 'Checking your pronunciation with Whisper\u2026';
      panel.appendChild(msg);
      return;
    }

    const res = state.checkResults[dlg.id + ':' + idx];
    if (!res) return;

    if (state.checkPhase === 'error') {
      const errP = document.createElement('div');
      errP.className = 'sh-result-sub';
      errP.textContent = bn ? (res.errBn || res.errEn) : (res.errEn || res.errBn);
      panel.appendChild(errP);
    } else {
      const top = document.createElement('div');
      top.className = 'sh-result-top';

      const ring = document.createElement('div');
      ring.className = 'sh-score-ring ' + (res.passed ? 'is-pass' : 'is-fail');
      ring.textContent = res.score + '%';

      const head = document.createElement('div');
      head.className = 'sh-result-head';
      const verd = document.createElement('div');
      verd.className = 'sh-result-verdict';
      if (res.score >= 92) {
        verd.textContent = bn ? '\u099A\u09AE\u09CE\u0995\u09BE\u09B0 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3! (\u0989\u09A4\u09CD\u09A4\u09C0\u09B0\u09CD\u09A3)' : 'Excellent pronunciation! (Passed)';
      } else if (res.passed) {
        verd.textContent = bn ? '\u09AD\u09BE\u09B2\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7! (\u0989\u09A4\u09CD\u09A4\u09C0\u09B0\u09CD\u09A3)' : 'Well done! (Passed)';
      } else {
        verd.textContent = bn ? '\u0986\u09B0\u09C7\u0995\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8' : 'Needs another try';
      }
      const sub = document.createElement('div');
      sub.className = 'sh-result-sub';
      sub.textContent = bn
        ? '\u09B8\u09AC\u09C1\u099C = \u09B8\u09A0\u09BF\u0995 \u00B7 \u09B2\u09BE\u09B2 = \u09AA\u09C1\u09A8\u09B0\u09BE\u09AF\u09BC \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09C1\u09A8 (\u09AA\u09BE\u09B6: ' + PASS_THRESHOLD + '%+)'
        : 'Green = matched \u00B7 Red = retry sound (Pass: ' + PASS_THRESHOLD + '%+)';

      head.appendChild(verd);
      head.appendChild(sub);
      top.appendChild(ring);
      top.appendChild(head);
      panel.appendChild(top);

      if (Array.isArray(res.diff) && res.diff.length) {
        const diffBox = document.createElement('div');
        diffBox.className = 'sh-diff-box notranslate';
        diffBox.setAttribute('dir', 'ltr');
        diffBox.setAttribute('lang', 'ja');
        diffBox.setAttribute('translate', 'no');
        res.diff.forEach(function (tok) {
          const sp = document.createElement('span');
          sp.className = tok.ok ? 'sh-diff-ok' : 'sh-diff-miss';
          sp.textContent = tok.ch;
          diffBox.appendChild(sp);
        });
        panel.appendChild(diffBox);
      }

      const recLine = document.createElement('div');
      recLine.className = 'sh-recognized';
      recLine.appendChild(document.createTextNode(bn ? '\u09B6\u09A8\u09BE\u0995\u09CD\u09A4 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3: ' : 'Recognized speech: '));
      const strong = document.createElement('strong');
      strong.className = 'notranslate';
      strong.setAttribute('dir', 'ltr');
      strong.setAttribute('lang', 'ja');
      strong.setAttribute('translate', 'no');
      strong.textContent = '\u300C' + (res.spoken || '') + '\u300D';
      recLine.appendChild(strong);
      panel.appendChild(recLine);
    }

    /* Action controls inside result card */
    const actions = document.createElement('div');
    actions.className = 'sh-controls';

    const modelBtn = document.createElement('button');
    modelBtn.type = 'button';
    modelBtn.className = 'sh-btn';
    modelBtn.innerHTML = SVG.speaker + '<span>' + (bn ? '\u09AE\u09A1\u09C7\u09B2 \u0985\u09A1\u09BF\u0993' : 'Model Audio') + '</span>';
    modelBtn.addEventListener('click', function () { playSingleLine(idx); });
    actions.appendChild(modelBtn);

    if (res.audioUrl) {
      const myBtn = document.createElement('button');
      myBtn.type = 'button';
      myBtn.className = 'sh-btn';
      myBtn.innerHTML = SVG.play + '<span>' + (bn ? '\u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0' : 'My Voice') + '</span>';
      myBtn.addEventListener('click', function () {
        if (!window.JPClubAudioBus) return;
        const tok = window.JPClubAudioBus.claim(resetPlaybackUI);
        window.JPClubAudioBus.playUrl(res.audioUrl, 1.0, tok, null, null);
      });
      actions.appendChild(myBtn);
    }

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'sh-btn sh-btn-primary';
    retryBtn.innerHTML = SVG.retry + '<span>' + (bn ? '\u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8' : 'Try Again') + '</span>';
    retryBtn.addEventListener('click', function () { startLineCheck(idx); });
    actions.appendChild(retryBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sh-btn';
    closeBtn.textContent = bn ? '\u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09C1\u09A8' : 'Close';
    closeBtn.addEventListener('click', function () {
      cancelLineCheck(true);
      updateLineCheckPanel(idx);
    });
    actions.appendChild(closeBtn);

    panel.appendChild(actions);
  }

  /* ---------- Model Playback ---------- */
  function resetPlaybackUI() {
    flushPlayTimer(state.playingIdx >= 0 ? 2 : 0);
    state.playingIdx = -1;
    state.isPlayingAll = false;
    syncLineHighlight(false);
  }

  function stopPlayback() {
    flushPlayTimer(0);
    if (window.JPClubAudioBus) window.JPClubAudioBus.stopAll();
    else if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    resetPlaybackUI();
  }

  function syncLineHighlight(shouldScroll) {
    if (!els.stage) return;
    const rows = els.stage.querySelectorAll('.sh-line');
    rows.forEach(function (row, idx) {
      const active = idx === state.playingIdx;
      row.classList.toggle('is-playing', active);
      if (active) {
        row.setAttribute('aria-current', 'true');
        if (shouldScroll) {
          row.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        }
      } else {
        row.removeAttribute('aria-current');
      }
    });
    const playBtn = document.getElementById('sh-play-all');
    if (playBtn) {
      const bn = isBn();
      playBtn.className = state.isPlayingAll ? 'sh-btn sh-btn-danger' : 'sh-btn sh-btn-primary';
      playBtn.innerHTML = state.isPlayingAll
        ? SVG.stop + '<span data-en="Stop" data-bn="\u09A5\u09BE\u09AE\u09BE\u09A8">' + (bn ? '\u09A5\u09BE\u09AE\u09BE\u09A8' : 'Stop') + '</span>'
        : SVG.speaker + '<span data-en="Play Dialogue" data-bn="\u09B8\u0982\u09B2\u09BE\u09AA \u09B6\u09C1\u09A8\u09C1\u09A8">' + (bn ? '\u09B8\u0982\u09B2\u09BE\u09AA \u09B6\u09C1\u09A8\u09C1\u09A8' : 'Play Dialogue') + '</span>';
    }
  }

  function playLineWithBus(line, token, onDone) {
    const bus = window.JPClubAudioBus;
    if (!bus || !bus.isCurrent(token)) return;
    if (state.roleMute !== 'none' && line.role === state.roleMute) {
      setTimeout(function () { if (bus.isCurrent(token)) onDone(); }, 2400);
      return;
    }
    const cleanJa = String(line.ja || '').replace(/\s+/g, '');
    if (line.audio) {
      bus.playUrl(line.audio, state.speed, token, onDone, function () {
        bus.speakTTS(cleanJa, state.speed, token, onDone);
      });
    } else {
      bus.speakTTS(cleanJa, state.speed, token, onDone);
    }
  }

  function playSingleLine(idx) {
    const dlg = state.activeDialog;
    if (!dlg || !dlg.lines || !dlg.lines[idx] || !window.JPClubAudioBus) return;
    const ln = dlg.lines[idx];
    const tok = window.JPClubAudioBus.claim(resetPlaybackUI);
    state.playingIdx = idx;
    state.playStartMs = Date.now();
    syncLineHighlight(true);
    playLineWithBus({ role: ln.role, ja: ln.ja, audio: ln.audio }, tok, resetPlaybackUI);
  }

  function playDialogue(startIdx) {
    const dlg = state.activeDialog;
    if (!dlg || !Array.isArray(dlg.lines) || !window.JPClubAudioBus) return;
    cancelLineCheck(true);
    const token = window.JPClubAudioBus.claim(resetPlaybackUI);
    state.isPlayingAll = true;
    state.playStartMs = Date.now();

    function step(idx) {
      if (!window.JPClubAudioBus.isCurrent(token)) return;
      if (idx >= dlg.lines.length) {
        resetPlaybackUI();
        return;
      }
      state.playingIdx = idx;
      syncLineHighlight(true);
      playLineWithBus(dlg.lines[idx], token, function () {
        setTimeout(function () { step(idx + 1); }, 320);
      });
    }
    step(startIdx || 0);
  }

  function buildSceneFigure(dlg, bn) {
    const tag = String(dlg.tag_en || '').toLowerCase();
    let imgSrc = 'assets/img/scenes/dialogue.jpg';
    if (tag.indexOf('clinic') !== -1 || tag.indexOf('care') !== -1 || tag.indexOf('leave') !== -1) {
      imgSrc = 'assets/img/scenes/clinic.jpg';
    } else if (tag.indexOf('store') !== -1) {
      imgSrc = 'assets/img/scenes/store.jpg';
    } else if (tag.indexOf('hospitality') !== -1) {
      imgSrc = 'assets/img/scenes/restaurant.jpg';
    } else if (tag.indexOf('direction') !== -1 || tag.indexOf('schedule') !== -1) {
      imgSrc = 'assets/img/scenes/schedule.jpg';
    } else if (tag.indexOf('factory') !== -1 || tag.indexOf('manufacturing') !== -1) {
      imgSrc = 'assets/img/scenes/factory.jpg';
    } else if (tag.indexOf('ho-ren-so') !== -1 || tag.indexOf('phone') !== -1 || tag.indexOf('meeting') !== -1 || tag.indexOf('it') !== -1 || tag.indexOf('opinion') !== -1) {
      imgSrc = 'assets/img/scenes/office.jpg';
    }
    const fig = document.createElement('figure');
    fig.className = 'sh-scene';
    const img = document.createElement('img');
    img.className = 'sh-scene-img';
    img.src = imgSrc;
    img.alt = bn ? (dlg.title_bn || dlg.title_en || '') : (dlg.title_en || dlg.title_bn || '');
    img.loading = 'lazy';
    const cap = document.createElement('figcaption');
    const strong = document.createElement('strong');
    strong.textContent = (dlg.level || '') + ' \u00B7 ' + (bn ? (dlg.tag_bn || dlg.tag_en || '') : (dlg.tag_en || dlg.tag_bn || ''));
    const span = document.createElement('span');
    span.textContent = bn ? (dlg.title_bn || dlg.title_en || '') : (dlg.title_en || dlg.title_bn || '');
    cap.appendChild(strong);
    cap.appendChild(span);
    fig.appendChild(img);
    fig.appendChild(cap);
    return fig;
  }

  /* ---------- Full-Dialogue Local Loopback Recorder (Preserved Additive) ---------- */
  async function toggleRecord() {
    const bn = isBn();
    const statusEl = document.getElementById('sh-rec-status');
    const recBtn = document.getElementById('sh-rec-btn');
    const playRecBtn = document.getElementById('sh-play-rec');

    if (state.isRecording && state.recorder) {
      state.recorder.stop();
      state.isRecording = false;
      if (recBtn) {
        recBtn.className = 'sh-btn sh-btn-primary';
        recBtn.innerHTML = SVG.mic + '<span data-en="Record Full Dialogue" data-bn="\u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA \u09B0\u09C7\u0995\u09B0\u09CD\u09A1">' + (bn ? '\u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA \u09B0\u09C7\u0995\u09B0\u09CD\u09A1' : 'Record Full Dialogue') + '</span>';
      }
      return;
    }

    stopPlayback();
    cancelLineCheck(true);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = bn ? '\u098F\u0987 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7 \u09AE\u09BE\u0987\u0995\u09CD\u09B0\u09CB\u09AB\u09CB\u09A8 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u09B8\u09AE\u09B0\u09CD\u09A5\u09BF\u09A4 \u09A8\u09AF\u09BC\u0964' : 'Microphone recording not supported in this browser.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.chunks = [];
      const mr = new MediaRecorder(stream);
      state.recorder = mr;
      mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) state.chunks.push(e.data); };
      mr.onstop = function () {
        flushRecTimer();
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (state.recordingUrl) URL.revokeObjectURL(state.recordingUrl);
        const blob = new Blob(state.chunks, { type: mr.mimeType || 'audio/webm' });
        state.recordingUrl = URL.createObjectURL(blob);
        if (playRecBtn) playRecBtn.hidden = false;
        if (statusEl) statusEl.textContent = bn ? '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u09AA\u09CD\u09B0\u09B8\u09CD\u09A4\u09C1\u09A4 \u2014 \u09A8\u09BF\u099C\u09C7\u09B0 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09B6\u09C1\u09A8\u09C7 \u09A4\u09C1\u09B2\u09A8\u09BE \u0995\u09B0\u09C1\u09A8\u0964' : 'Recording ready — play back to compare with model.';
      };
      state.recStartMs = Date.now();
      mr.start();
      state.isRecording = true;
      if (recBtn) {
        recBtn.className = 'sh-btn sh-btn-danger';
        recBtn.innerHTML = SVG.stop + '<span data-en="Stop Recording" data-bn="\u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u09A5\u09BE\u09AE\u09BE\u09A8">' + (bn ? '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u09A5\u09BE\u09AE\u09BE\u09A8' : 'Stop Recording') + '</span>';
      }
      if (statusEl) statusEl.textContent = bn ? '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1\u09BF\u0982 \u099A\u09B2\u099B\u09C7... \u099C\u09BE\u09AA\u09BE\u09A8\u09BF \u09AC\u09BE\u0995\u09CD\u09AF\u099F\u09BF \u09AC\u09B2\u09C1\u09A8\u0964' : 'Recording... speak the Japanese lines now.';
    } catch (_) {
      state.recStartMs = 0;
      if (statusEl) statusEl.textContent = bn ? '\u09AE\u09BE\u0987\u0995\u09CD\u09B0\u09CB\u09AB\u09CB\u09A8 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A6\u09C7\u0993\u09AF\u09BC\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF\u0964' : 'Microphone permission denied.';
    }
  }

  function playRecording() {
    if (!state.recordingUrl || !window.JPClubAudioBus) return;
    const token = window.JPClubAudioBus.claim(resetPlaybackUI);
    window.JPClubAudioBus.playUrl(state.recordingUrl, 1.0, token, null, null);
  }

  async function loadTrack(trackKey, forceReload) {
    if (!forceReload && Array.isArray(state.cache[trackKey]) && state.cache[trackKey].length > 0) {
      return { ok: true, items: state.cache[trackKey] };
    }
    try {
      const r = await fetch('./data/shadowing/' + encodeURIComponent(trackKey) + '.json', {
        cache: forceReload ? 'reload' : 'default'
      });
      if (!r.ok) return { ok: false, items: [] };
      const d = await r.json();
      const items = Array.isArray(d && d.dialogues) ? d.dialogues : [];
      if (items.length > 0) state.cache[trackKey] = items;
      return { ok: true, items: items };
    } catch (_) {
      return { ok: false, items: [] };
    }
  }

  function showList() {
    stopPlayback();
    cancelLineCheck(true);
    state.activeDialog = null;
    if (els.stage) els.stage.hidden = true;
    if (els.list) els.list.hidden = false;
    renderList(false);
  }

  async function renderList(forceReload) {
    if (!els.list) return;
    const seq = ++renderSeq;
    const trackKey = state.track;
    const bn = isBn();

    els.list.hidden = false;
    els.list.innerHTML = '';

    const loading = document.createElement('div');
    loading.className = 'sh-card';
    loading.setAttribute('data-en', 'Loading dialogues\u2026');
    loading.setAttribute('data-bn', '\u09B8\u0982\u09B2\u09BE\u09AA \u09B2\u09CB\u09A1 \u09B9\u099A\u09CD\u099B\u09C7\u2026');
    loading.textContent = bn ? '\u09B8\u0982\u09B2\u09BE\u09AA \u09B2\u09CB\u09A1 \u09B9\u099A\u09CD\u099B\u09C7\u2026' : 'Loading dialogues\u2026';
    els.list.appendChild(loading);

    const res = await loadTrack(trackKey, forceReload);
    if (seq !== renderSeq || state.track !== trackKey || state.activeDialog) return;

    els.list.innerHTML = '';

    if (!res.items.length) {
      const empty = document.createElement('div');
      empty.className = 'sh-card';
      const msg = document.createElement('div');
      msg.className = 'sh-card-sub';
      const msgEn = res.ok ? 'No dialogues found for this track.' : 'Could not load dialogues. Check your connection and retry.';
      const msgBn = res.ok ? '\u098F\u0987 \u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u0995\u09C7\u09B0 \u09B8\u0982\u09B2\u09BE\u09AA \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964' : '\u09B8\u0982\u09B2\u09BE\u09AA \u09B2\u09CB\u09A1 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF\u0964 \u09B8\u0982\u09AF\u09CB\u0997 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964';
      msg.setAttribute('data-en', msgEn);
      msg.setAttribute('data-bn', msgBn);
      msg.textContent = bn ? msgBn : msgEn;
      empty.appendChild(msg);

      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'sh-btn sh-btn-primary';
      retry.setAttribute('data-en', 'Retry');
      retry.setAttribute('data-bn', '\u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8');
      retry.textContent = bn ? '\u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8' : 'Retry';
      retry.addEventListener('click', function () {
        delete state.cache[trackKey];
        renderList(true);
      });
      empty.appendChild(retry);
      els.list.appendChild(empty);
      return;
    }

    res.items.forEach(function (dlg) {
      if (!dlg || typeof dlg !== 'object') return;
      const done = state.completed.indexOf(dlg.id) !== -1;
      const passedLines = countPassedLines(dlg);
      const totalLines = Array.isArray(dlg.lines) ? dlg.lines.length : 0;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'sh-card' + (done ? ' is-done' : '');

      const top = document.createElement('div');
      top.className = 'sh-card-top';

      const badge = document.createElement('span');
      badge.className = 'sh-badge';
      badge.textContent = (dlg.level || '') + ' \u00B7 ' + (bn ? (dlg.tag_bn || dlg.tag_en || '') : (dlg.tag_en || dlg.tag_bn || ''));
      top.appendChild(badge);

      if (done) {
        const doneTag = document.createElement('span');
        doneTag.className = 'sh-done-tag';
        doneTag.innerHTML = SVG.check + '<span data-en="Done" data-bn="\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8">' + (bn ? '\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8' : 'Done') + '</span>';
        top.appendChild(doneTag);
      } else if (passedLines > 0) {
        const progTag = document.createElement('span');
        progTag.className = 'sh-done-tag';
        progTag.textContent = passedLines + '/' + totalLines;
        top.appendChild(progTag);
      }

      const jp = document.createElement('div');
      jp.className = 'sh-card-jp notranslate';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
      jp.setAttribute('translate', 'no');
      jp.textContent = dlg.title_jp || '';

      const sub = document.createElement('div');
      sub.className = 'sh-card-sub';
      sub.textContent = bn ? (dlg.title_bn || dlg.title_en || '') : (dlg.title_en || dlg.title_bn || '');

      card.appendChild(top);
      card.appendChild(jp);
      card.appendChild(sub);

      card.addEventListener('click', function () {
        state.activeDialog = dlg;
        state.roleMute = 'none';
        cancelLineCheck(true);
        if (els.list) els.list.hidden = true;
        if (els.stage) els.stage.hidden = false;
        renderStage();
      });
      els.list.appendChild(card);
    });
  }

  function renderStage() {
    const dlg = state.activeDialog;
    if (!dlg || !els.stage) return;
    const bn = isBn();
    const done = state.completed.indexOf(dlg.id) !== -1;
    els.stage.innerHTML = '';

    const topBar = document.createElement('div');
    topBar.className = 'sh-toolbar';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'sh-btn';
    backBtn.innerHTML = SVG.back + '<span data-en="Back" data-bn="\u09A4\u09BE\u09B2\u09BF\u0995\u09BE\u09AF\u09BC \u09AB\u09BF\u09B0\u09C1\u09A8">' + (bn ? '\u09A4\u09BE\u09B2\u09BF\u0995\u09BE\u09AF\u09BC \u09AB\u09BF\u09B0\u09C1\u09A8' : 'Back') + '</span>';
    backBtn.addEventListener('click', showList);

    const rightControls = document.createElement('div');
    rightControls.className = 'sh-controls';

    const playAll = document.createElement('button');
    playAll.id = 'sh-play-all';
    playAll.type = 'button';
    playAll.className = 'sh-btn sh-btn-primary';
    playAll.innerHTML = SVG.speaker + '<span data-en="Play Dialogue" data-bn="\u09B8\u0982\u09B2\u09BE\u09AA \u09B6\u09C1\u09A8\u09C1\u09A8">' + (bn ? '\u09B8\u0982\u09B2\u09BE\u09AA \u09B6\u09C1\u09A8\u09C1\u09A8' : 'Play Dialogue') + '</span>';
    playAll.addEventListener('click', function () {
      if (state.isPlayingAll) stopPlayback();
      else playDialogue(0);
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'sh-btn' + (done ? ' sh-btn-success' : '');
    doneBtn.innerHTML = done
      ? SVG.check + '<span data-en="Completed" data-bn="\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8">' + (bn ? '\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8' : 'Completed') + '</span>'
      : '<span data-en="Mark Done" data-bn="\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8 \u099A\u09BF\u09B9\u09CD\u09A8\u09BF\u09A4 \u0995\u09B0\u09C1\u09A8">' + (bn ? '\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8 \u099A\u09BF\u09B9\u09CD\u09A8\u09BF\u09A4 \u0995\u09B0\u09C1\u09A8' : 'Mark Done') + '</span>';
    doneBtn.addEventListener('click', function () {
      const idx = state.completed.indexOf(dlg.id);
      if (idx === -1) state.completed.push(dlg.id);
      else state.completed.splice(idx, 1);
      saveCompleted();
      renderStage();
    });

    rightControls.appendChild(playAll);
    rightControls.appendChild(doneBtn);
    topBar.appendChild(backBtn);
    topBar.appendChild(rightControls);
    els.stage.appendChild(topBar);

    els.stage.appendChild(buildSceneFigure(dlg, bn));

    /* Speak & Check instruction + Passed X / N summary bar */
    const sumBar = document.createElement('div');
    sumBar.className = 'sh-check-summary';
    const sumText = document.createElement('span');
    sumText.setAttribute('data-en', 'Tap the mic icon on any line to mimic and check your pronunciation.');
    sumText.setAttribute('data-bn', '\u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09B2\u09BE\u0987\u09A8\u09C7\u09B0 \u09AE\u09BE\u0987\u0995 \u0986\u0987\u0995\u09A8\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C7 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964');
    sumText.textContent = bn
      ? '\u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09B2\u09BE\u0987\u09A8\u09C7\u09B0 \u09AE\u09BE\u0987\u0995 \u0986\u0987\u0995\u09A8\u09C7 \u099F\u09CD\u09AF\u09BE\u09AA \u0995\u09B0\u09C7 \u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8\u0964'
      : 'Tap the mic icon on any line to mimic and check your pronunciation.';
    const sumPill = document.createElement('span');
    sumPill.id = 'sh-check-summary-pill';
    sumPill.className = 'sh-check-pill';
    sumBar.appendChild(sumText);
    sumBar.appendChild(sumPill);
    els.stage.appendChild(sumBar);
    updateCheckSummaryBar();

    const modeBar = document.createElement('div');
    modeBar.className = 'sh-controls';

    [0.75, 0.85, 1.0].forEach(function (spd) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'sh-chip' + (state.speed === spd ? ' is-active' : '');
      c.textContent = spd + '\u00D7';
      c.addEventListener('click', function () { state.speed = spd; renderStage(); });
      modeBar.appendChild(c);
    });

    [
      { key: 'none', en: 'Both Speakers', bn: '\u0989\u09AD\u09AF\u09BC \u09AC\u0995\u09CD\u09A4\u09BE' },
      { key: 'A', en: 'You = Role A', bn: '\u0986\u09AA\u09A8\u09BF = \u09AD\u09C2\u09AE\u09BF\u0995\u09BE A' },
      { key: 'B', en: 'You = Role B', bn: '\u0986\u09AA\u09A8\u09BF = \u09AD\u09C2\u09AE\u09BF\u0995\u09BE B' }
    ].forEach(function (rm) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'sh-chip' + (state.roleMute === rm.key ? ' is-active' : '');
      c.setAttribute('data-en', rm.en);
      c.setAttribute('data-bn', rm.bn);
      c.textContent = bn ? rm.bn : rm.en;
      c.addEventListener('click', function () { stopPlayback(); state.roleMute = rm.key; renderStage(); });
      modeBar.appendChild(c);
    });
    els.stage.appendChild(modeBar);

    /* Dialogue Lines with Per-Line Listen + Speak & Check Mic */
    const lines = Array.isArray(dlg.lines) ? dlg.lines : [];
    lines.forEach(function (ln, idx) {
      const muted = state.roleMute !== 'none' && ln.role === state.roleMute;
      const box = document.createElement('div');
      box.id = 'sh-line-' + idx;
      box.className = 'sh-line' + (muted ? ' is-muted' : '');

      const head = document.createElement('div');
      head.className = 'sh-line-head';

      const meta = document.createElement('div');
      meta.className = 'sh-line-meta';
      const sp = document.createElement('span');
      sp.className = 'sh-speaker';
      sp.textContent = (bn ? (ln.speaker_bn || ln.speaker_en || '') : (ln.speaker_en || ln.speaker_bn || '')) + (muted ? (bn ? ' \u00B7 \u0986\u09AA\u09A8\u09BE\u09B0 \u09AA\u09BE\u09B2\u09BE' : ' \u00B7 Your Turn') : '');

      const verdictBadge = document.createElement('span');
      verdictBadge.id = 'sh-badge-' + idx;
      verdictBadge.className = 'sh-verdict-badge';
      verdictBadge.hidden = true;

      meta.appendChild(sp);
      meta.appendChild(verdictBadge);

      const actions = document.createElement('div');
      actions.className = 'sh-line-actions';

      const listenBtn = document.createElement('button');
      listenBtn.type = 'button';
      listenBtn.className = 'sh-btn sh-btn-icon';
      listenBtn.innerHTML = SVG.speaker;
      listenBtn.setAttribute('aria-label', bn ? '\u09B6\u09C1\u09A8\u09C1\u09A8' : 'Listen');
      listenBtn.addEventListener('click', function () { playSingleLine(idx); });

      const checkBtn = document.createElement('button');
      checkBtn.id = 'sh-check-btn-' + idx;
      checkBtn.type = 'button';
      checkBtn.className = 'sh-btn sh-btn-icon sh-btn-check';
      checkBtn.innerHTML = SVG.mic;
      checkBtn.setAttribute('aria-label', bn ? '\u0989\u099A\u09CD\u099A\u09BE\u09B0\u09A3 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09C1\u09A8' : 'Check pronunciation');
      checkBtn.addEventListener('click', function () { startLineCheck(idx); });

      actions.appendChild(listenBtn);
      actions.appendChild(checkBtn);
      head.appendChild(meta);
      head.appendChild(actions);

      const jp = document.createElement('div');
      jp.className = 'sh-jp notranslate';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
      jp.setAttribute('translate', 'no');
      jp.textContent = ln.ja || '';

      const furi = document.createElement('div');
      furi.className = 'sh-furi furi notranslate';
      furi.setAttribute('dir', 'ltr');
      furi.setAttribute('lang', 'ja');
      furi.setAttribute('translate', 'no');
      furi.textContent = ln.furigana || '';

      const tbn = document.createElement('div');
      tbn.className = 'sh-bn';
      tbn.textContent = ln.bn || '';

      const ten = document.createElement('div');
      ten.className = 'sh-en';
      ten.textContent = ln.en || '';

      const checkPanel = document.createElement('div');
      checkPanel.id = 'sh-check-panel-' + idx;
      checkPanel.className = 'sh-check-panel';
      checkPanel.hidden = true;

      box.appendChild(head);
      box.appendChild(jp);
      if (ln.furigana && String(ln.furigana).replace(/\s+/g, '') !== String(ln.ja || '').replace(/\s+/g, '')) {
        box.appendChild(furi);
      }
      box.appendChild(tbn);
      box.appendChild(ten);
      box.appendChild(checkPanel);
      els.stage.appendChild(box);

      refreshLineVisualState(idx);
      if (state.activeCheckIdx === idx) updateLineCheckPanel(idx);
    });

    /* Full-dialogue offline recorder preserved below lines */
    const recBox = document.createElement('div');
    recBox.className = 'sh-recorder';
    recBox.innerHTML =
      '<span id="sh-rec-status" class="sh-rec-status" data-en="Record the full dialogue locally on device to compare your rhythm." data-bn="\u09A8\u09BF\u099C\u09C7\u09B0 \u099B\u09A8\u09CD\u09A6 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09A4\u09C7 \u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA\u099F\u09BF \u09A1\u09BF\u09AD\u09BE\u0987\u09B8\u09C7 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8\u0964">' +
        (bn ? '\u09A8\u09BF\u099C\u09C7\u09B0 \u099B\u09A8\u09CD\u09A6 \u09AF\u09BE\u099A\u09BE\u0987 \u0995\u09B0\u09A4\u09C7 \u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA\u099F\u09BF \u09A1\u09BF\u09AD\u09BE\u0987\u09B8\u09C7 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8\u0964' : 'Record the full dialogue locally on device to compare your rhythm.') +
      '</span>' +
      '<div class="sh-controls">' +
        '<button type="button" id="sh-rec-btn" class="sh-btn sh-btn-primary">' + SVG.mic + '<span data-en="Record Full Dialogue" data-bn="\u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA \u09B0\u09C7\u0995\u09B0\u09CD\u09A1">' + (bn ? '\u09AA\u09C1\u09B0\u09CB \u09B8\u0982\u09B2\u09BE\u09AA \u09B0\u09C7\u0995\u09B0\u09CD\u09A1' : 'Record Full Dialogue') + '</span></button>' +
        '<button type="button" id="sh-play-rec" class="sh-btn"' + (state.recordingUrl ? '' : ' hidden') + '>' + SVG.play + '<span data-en="Play My Voice" data-bn="\u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B6\u09C1\u09A8\u09C1\u09A8">' + (bn ? '\u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B6\u09C1\u09A8\u09C1\u09A8' : 'Play My Voice') + '</span></button>' +
      '</div>';
    els.stage.appendChild(recBox);
    recBox.querySelector('#sh-rec-btn').addEventListener('click', toggleRecord);
    recBox.querySelector('#sh-play-rec').addEventListener('click', playRecording);

    if (dlg.tip_en || dlg.tip_bn) {
      const note = document.createElement('div');
      note.className = 'sh-note';
      note.textContent = bn ? (dlg.tip_bn || dlg.tip_en) : (dlg.tip_en || dlg.tip_bn);
      els.stage.appendChild(note);
    }
  }

  function init() {
    bindEls();
    els.tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.track = btn.dataset.track || 'elem';
        els.tabs.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        showList();
      });
    });

    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.audioRate) state.speed = Number(p.audioRate) || 1.0;
    } catch (_) {}

    updatePill();
    showList();
  }

  function onLangChange() {
    updatePill();
    if (state.activeDialog) renderStage();
    else renderList(false);
  }

  window.addEventListener('languageChanged', onLangChange);
  document.addEventListener('ui:langchange', onLangChange);

  function onSyncRefresh(event) {
    const detail = event.detail || {};
    const keys = detail.keys || (detail.key ? [detail.key] : null);
    if (keys && !keys.includes(STORAGE_KEY) && !keys.includes(CHECKS_KEY)) return;
    state.completed = loadCompleted();
    state.checks = loadChecks();
    updatePill();
    if (state.activeDialog) renderStage();
    else renderList(false);
  }

  window.addEventListener('storage:updated', onSyncRefresh);
  window.addEventListener('sync:completed', onSyncRefresh);

  window.addEventListener('pagehide', function () {
    flushPlayTimer(0);
    flushRecTimer();
    cancelLineCheck(true);
    stopPlayback();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
