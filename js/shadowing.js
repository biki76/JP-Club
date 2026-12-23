(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_shadowing_progress';
  const PREFS_KEY = 'jpclub_prefs';
  const SPEAK_LOG_KEY = 'nihongo_speak_log';
  const SPEAK_META_KEY = 'nihongo_speak_meta';

  const SVG = {
    speaker: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    stop: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    mic: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/></svg>',
    play: '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    check: '<svg class="sh-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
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
    recorder: null,
    chunks: [],
    recordingUrl: null,
    isRecording: false,
    playStartMs: 0,
    recStartMs: 0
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

  function playDialogue(startIdx) {
    const dlg = state.activeDialog;
    if (!dlg || !Array.isArray(dlg.lines) || !window.JPClubAudioBus) return;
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
        recBtn.innerHTML = SVG.mic + '<span data-en="Record Voice" data-bn="\u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8">' + (bn ? '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8' : 'Record Voice') + '</span>';
      }
      return;
    }

    stopPlayback();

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
      if (items.length > 0) {
        state.cache[trackKey] = items;
      }
      return { ok: true, items: items };
    } catch (_) {
      return { ok: false, items: [] };
    }
  }

  function showList() {
    stopPlayback();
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
      retry.style.marginTop = '0.75rem';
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
      }

      const jp = document.createElement('div');
      jp.className = 'sh-card-jp';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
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

    const recBox = document.createElement('div');
    recBox.className = 'sh-recorder';
    recBox.innerHTML =
      '<span id="sh-rec-status" class="sh-rec-status" data-en="Record locally on device to compare your pronunciation with the model." data-bn="\u0985\u09AB\u09B2\u09BE\u0987\u09A8\u09C7 \u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C7 \u09AE\u09A1\u09C7\u09B2\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09A4\u09C1\u09B2\u09A8\u09BE \u0995\u09B0\u09C1\u09A8 (\u09A1\u09BF\u09AD\u09BE\u0987\u09B8\u09C7\u0987 \u09A5\u09BE\u0995\u09C7)\u0964">' +
        (bn ? '\u0985\u09AB\u09B2\u09BE\u0987\u09A8\u09C7 \u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C7 \u09AE\u09A1\u09C7\u09B2\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09A4\u09C1\u09B2\u09A8\u09BE \u0995\u09B0\u09C1\u09A8 (\u09A1\u09BF\u09AD\u09BE\u0987\u09B8\u09C7\u0987 \u09A5\u09BE\u0995\u09C7)\u0964' : 'Record locally on device to compare your pronunciation with the model.') +
      '</span>' +
      '<div class="sh-controls">' +
        '<button type="button" id="sh-rec-btn" class="sh-btn sh-btn-primary">' + SVG.mic + '<span data-en="Record Voice" data-bn="\u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8">' + (bn ? '\u09B0\u09C7\u0995\u09B0\u09CD\u09A1 \u0995\u09B0\u09C1\u09A8' : 'Record Voice') + '</span></button>' +
        '<button type="button" id="sh-play-rec" class="sh-btn"' + (state.recordingUrl ? '' : ' hidden') + '>' + SVG.play + '<span data-en="Play My Voice" data-bn="\u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B6\u09C1\u09A8\u09C1\u09A8">' + (bn ? '\u09A8\u09BF\u099C\u09C7\u09B0 \u0995\u09A3\u09CD\u09A0 \u09B6\u09C1\u09A8\u09C1\u09A8' : 'Play My Voice') + '</span></button>' +
      '</div>';
    els.stage.appendChild(recBox);
    recBox.querySelector('#sh-rec-btn').addEventListener('click', toggleRecord);
    recBox.querySelector('#sh-play-rec').addEventListener('click', playRecording);

    const lines = Array.isArray(dlg.lines) ? dlg.lines : [];
    lines.forEach(function (ln, idx) {
      const muted = state.roleMute !== 'none' && ln.role === state.roleMute;
      const box = document.createElement('div');
      box.className = 'sh-line' + (muted ? ' is-muted' : '');

      const head = document.createElement('div');
      head.className = 'sh-line-head';
      const sp = document.createElement('span');
      sp.className = 'sh-speaker';
      sp.textContent = (bn ? (ln.speaker_bn || ln.speaker_en || '') : (ln.speaker_en || ln.speaker_bn || '')) + (muted ? (bn ? ' \u00B7 \u0986\u09AA\u09A8\u09BE\u09B0 \u09AA\u09BE\u09B2\u09BE' : ' \u00B7 Your Turn') : '');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sh-btn sh-btn-icon';
      btn.innerHTML = SVG.speaker;
      btn.setAttribute('aria-label', bn ? '\u09B6\u09C1\u09A8\u09C1\u09A8' : 'Listen');
      btn.addEventListener('click', function () {
        if (!window.JPClubAudioBus) return;
        const tok = window.JPClubAudioBus.claim(resetPlaybackUI);
        state.playingIdx = idx;
        state.playStartMs = Date.now();
        syncLineHighlight(true);
        playLineWithBus({ role: ln.role, ja: ln.ja, audio: ln.audio }, tok, resetPlaybackUI);
      });

      head.appendChild(sp);
      head.appendChild(btn);

      const jp = document.createElement('div');
      jp.className = 'sh-jp';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
      jp.textContent = ln.ja || '';

      const furi = document.createElement('div');
      furi.className = 'sh-furi furi';
      furi.setAttribute('dir', 'ltr');
      furi.setAttribute('lang', 'ja');
      furi.textContent = ln.furigana || '';

      const tbn = document.createElement('div');
      tbn.className = 'sh-bn';
      tbn.textContent = ln.bn || '';

      const ten = document.createElement('div');
      ten.className = 'sh-en';
      ten.textContent = ln.en || '';

      box.appendChild(head);
      box.appendChild(jp);
      box.appendChild(furi);
      box.appendChild(tbn);
      box.appendChild(ten);
      els.stage.appendChild(box);
    });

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

  window.addEventListener('storage:updated', function () {
    state.completed = loadCompleted();
    updatePill();
    if (state.activeDialog) renderStage();
    else renderList(false);
  });

  window.addEventListener('sync:completed', function () {
    state.completed = loadCompleted();
    updatePill();
    if (state.activeDialog) renderStage();
    else renderList(false);
  });

  window.addEventListener('pagehide', function () {
    flushPlayTimer(0);
    flushRecTimer();
    stopPlayback();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
