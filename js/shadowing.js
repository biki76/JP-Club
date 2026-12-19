(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_shadowing_progress';
  const PREFS_KEY = 'jpclub_prefs';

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
    isRecording: false
  };

  const els = {
    pill: document.getElementById('sh-progress-pill'),
    tabs: Array.from(document.querySelectorAll('.sh-tab')),
    list: document.getElementById('sh-list'),
    stage: document.getElementById('sh-stage')
  };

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

  function isBn() {
    return (document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') || 'en').startsWith('bn');
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function updatePill() {
    els.pill.textContent = state.completed.length + (isBn() ? 'টি সম্পন্ন' : ' Done');
  }

  function resetPlaybackUI() {
    state.playingIdx = -1;
    state.isPlayingAll = false;
    syncLineHighlight(false);
  }

  function stopPlayback() {
    if (window.JPClubAudioBus) window.JPClubAudioBus.stopAll();
    else if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    resetPlaybackUI();
  }

  function syncLineHighlight(shouldScroll) {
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
        ? SVG.stop + '<span>' + (bn ? 'থামান' : 'Stop') + '</span>'
        : SVG.speaker + '<span>' + (bn ? 'সংলাপ শুনুন' : 'Play Dialogue') + '</span>';
    }
  }

  function playLineWithBus(line, token, onDone) {
    const bus = window.JPClubAudioBus;
    if (!bus || !bus.isCurrent(token)) return;
    if (state.roleMute !== 'none' && line.role === state.roleMute) {
      setTimeout(function () { if (bus.isCurrent(token)) onDone(); }, 2400);
      return;
    }
    if (line.audio) {
      bus.playUrl(line.audio, state.speed, token, onDone, function () {
        bus.speakTTS(line.ja, state.speed, token, onDone);
      });
    } else {
      bus.speakTTS(line.ja, state.speed, token, onDone);
    }
  }

  function playDialogue(startIdx) {
    const dlg = state.activeDialog;
    if (!dlg || !Array.isArray(dlg.lines) || !window.JPClubAudioBus) return;
    const token = window.JPClubAudioBus.claim(resetPlaybackUI);
    state.isPlayingAll = true;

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
    const tag = (dlg.tag_en || '').toLowerCase();
    let iconPath = '<circle cx="48" cy="36" r="10"/><path d="M32 62c0-9 7-15 16-15s16 6 16 15"/><circle cx="112" cy="36" r="10"/><path d="M96 62c0-9 7-15 16-15s16 6 16 15"/><path d="M68 28h24M68 38h16"/>';
    if (tag.indexOf('clinic') !== -1 || tag.indexOf('care') !== -1 || tag.indexOf('leave') !== -1) {
      iconPath = '<rect x="52" y="18" width="56" height="44" rx="8"/><path d="M80 28v24M68 40h24"/>';
    } else if (tag.indexOf('store') !== -1 || tag.indexOf('hospitality') !== -1) {
      iconPath = '<path d="M44 26h72l-6 34H50z"/><path d="M62 26v-6a18 18 0 0 1 36 0v6"/><line x1="60" y1="42" x2="100" y2="42"/>';
    } else if (tag.indexOf('direction') !== -1 || tag.indexOf('schedule') !== -1) {
      iconPath = '<circle cx="60" cy="40" r="18"/><path d="M60 30v10l7 5"/><path d="M92 26h28v28H92z"/><path d="M98 40h16"/>';
    } else if (tag.indexOf('phone') !== -1 || tag.indexOf('it') !== -1 || tag.indexOf('remote') !== -1) {
      iconPath = '<rect x="44" y="20" width="72" height="40" rx="6"/><line x1="68" y1="66" x2="92" y2="66"/><path d="M60 36l10 8-10 8M78 52h18"/>';
    } else if (tag.indexOf('factory') !== -1 || tag.indexOf('manufacturing') !== -1) {
      iconPath = '<path d="M40 60V34l22 10V34l22 10V24h36v36z"/><circle cx="102" cy="42" r="6"/>';
    }
    const fig = document.createElement('figure');
    fig.className = 'sh-scene';
    fig.innerHTML =
      '<svg viewBox="0 0 160 80" width="160" height="80" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' +
      (bn ? dlg.tag_bn : dlg.tag_en) + '">' + iconPath + '</svg>' +
      '<figcaption><strong>' + dlg.level + ' · ' + (bn ? dlg.tag_bn : dlg.tag_en) + '</strong><span>' +
      (bn ? dlg.title_bn : dlg.title_en) + '</span></figcaption>';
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
        recBtn.innerHTML = SVG.mic + '<span>' + (bn ? 'রেকর্ড করুন' : 'Record Voice') + '</span>';
      }
      return;
    }

    stopPlayback();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusEl) statusEl.textContent = bn ? 'এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সমর্থিত নয়।' : 'Microphone recording not supported in this browser.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.chunks = [];
      const mr = new MediaRecorder(stream);
      state.recorder = mr;
      mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) state.chunks.push(e.data); };
      mr.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (state.recordingUrl) URL.revokeObjectURL(state.recordingUrl);
        const blob = new Blob(state.chunks, { type: mr.mimeType || 'audio/webm' });
        state.recordingUrl = URL.createObjectURL(blob);
        if (playRecBtn) playRecBtn.hidden = false;
        if (statusEl) statusEl.textContent = bn ? 'রেকর্ডিং প্রস্তুত — নিজের উচ্চারণ শুনে তুলনা করুন।' : 'Recording ready — play back to compare with model.';
      };
      mr.start();
      state.isRecording = true;
      if (recBtn) {
        recBtn.className = 'sh-btn sh-btn-danger';
        recBtn.innerHTML = SVG.stop + '<span>' + (bn ? 'রেকর্ডিং থামান' : 'Stop Recording') + '</span>';
      }
      if (statusEl) statusEl.textContent = bn ? 'রেকর্ডিং চলছে... জাপানি বাক্যটি বলুন।' : 'Recording... speak the Japanese lines now.';
    } catch (_) {
      if (statusEl) statusEl.textContent = bn ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি।' : 'Microphone permission denied.';
    }
  }

  function playRecording() {
    if (!state.recordingUrl || !window.JPClubAudioBus) return;
    const token = window.JPClubAudioBus.claim(resetPlaybackUI);
    window.JPClubAudioBus.playUrl(state.recordingUrl, 1.0, token, null, null);
  }

  async function loadTrack(trackKey) {
    if (state.cache[trackKey]) return state.cache[trackKey];
    try {
      const r = await fetch('data/shadowing/' + trackKey + '.json?v=' + Date.now());
      if (!r.ok) return [];
      const d = await r.json();
      state.cache[trackKey] = Array.isArray(d.dialogues) ? d.dialogues : [];
      return state.cache[trackKey];
    } catch (_) {
      return [];
    }
  }

  function showList() {
    stopPlayback();
    state.activeDialog = null;
    els.stage.hidden = true;
    els.list.hidden = false;
    renderList();
  }

  async function renderList() {
    const bn = isBn();
    els.list.innerHTML = '';
    const items = await loadTrack(state.track);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'sh-card';
      empty.textContent = bn ? 'এই ট্র্যাকের সংলাপ পাওয়া যায়নি।' : 'No dialogues found for this track.';
      els.list.appendChild(empty);
      return;
    }

    items.forEach(function (dlg) {
      const done = state.completed.indexOf(dlg.id) !== -1;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'sh-card' + (done ? ' is-done' : '');
      card.innerHTML =
        '<div class="sh-card-top">' +
          '<span class="sh-badge">' + dlg.level + ' · ' + (bn ? dlg.tag_bn : dlg.tag_en) + '</span>' +
          (done ? '<span class="sh-done-tag">' + SVG.check + '<span>' + (bn ? 'সম্পন্ন' : 'Done') + '</span></span>' : '') +
        '</div>' +
        '<div class="sh-card-jp"></div>' +
        '<div class="sh-card-sub"></div>';
      card.querySelector('.sh-card-jp').textContent = dlg.title_jp;
      card.querySelector('.sh-card-sub').textContent = bn ? dlg.title_bn : dlg.title_en;
      card.addEventListener('click', function () {
        state.activeDialog = dlg;
        state.roleMute = 'none';
        els.list.hidden = true;
        els.stage.hidden = false;
        renderStage();
      });
      els.list.appendChild(card);
    });
  }

  function renderStage() {
    const dlg = state.activeDialog;
    if (!dlg) return;
    const bn = isBn();
    const done = state.completed.indexOf(dlg.id) !== -1;
    els.stage.innerHTML = '';

    const topBar = document.createElement('div');
    topBar.className = 'sh-toolbar';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'sh-btn';
    backBtn.innerHTML = SVG.back + '<span>' + (bn ? 'তালিকায় ফিরুন' : 'Back') + '</span>';
    backBtn.addEventListener('click', showList);

    const rightControls = document.createElement('div');
    rightControls.className = 'sh-controls';

    const playAll = document.createElement('button');
    playAll.id = 'sh-play-all';
    playAll.type = 'button';
    playAll.className = 'sh-btn sh-btn-primary';
    playAll.innerHTML = SVG.speaker + '<span>' + (bn ? 'সংলাপ শুনুন' : 'Play Dialogue') + '</span>';
    playAll.addEventListener('click', function () {
      if (state.isPlayingAll) stopPlayback();
      else playDialogue(0);
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'sh-btn' + (done ? ' sh-btn-success' : '');
    doneBtn.innerHTML = done
      ? SVG.check + '<span>' + (bn ? 'সম্পন্ন' : 'Completed') + '</span>'
      : '<span>' + (bn ? 'সম্পন্ন চিহ্নিত করুন' : 'Mark Done') + '</span>';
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
      c.textContent = spd + '×';
      c.addEventListener('click', function () { state.speed = spd; renderStage(); });
      modeBar.appendChild(c);
    });

    [
      { key: 'none', en: 'Both Speakers', bn: 'উভয় বক্তা' },
      { key: 'A', en: 'You = Role A', bn: 'আপনি = ভূমিকা A' },
      { key: 'B', en: 'You = Role B', bn: 'আপনি = ভূমিকা B' }
    ].forEach(function (rm) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'sh-chip' + (state.roleMute === rm.key ? ' is-active' : '');
      c.textContent = bn ? rm.bn : rm.en;
      c.addEventListener('click', function () { stopPlayback(); state.roleMute = rm.key; renderStage(); });
      modeBar.appendChild(c);
    });
    els.stage.appendChild(modeBar);

    const recBox = document.createElement('div');
    recBox.className = 'sh-recorder';
    recBox.innerHTML =
      '<span id="sh-rec-status" class="sh-rec-status">' +
        (bn ? 'অফলাইনে নিজের কণ্ঠ রেকর্ড করে মডেলের সাথে তুলনা করুন (ডিভাইসেই থাকে)।' : 'Record locally on device to compare your pronunciation with the model.') +
      '</span>' +
      '<div class="sh-controls">' +
        '<button type="button" id="sh-rec-btn" class="sh-btn sh-btn-primary">' + SVG.mic + '<span>' + (bn ? 'রেকর্ড করুন' : 'Record Voice') + '</span></button>' +
        '<button type="button" id="sh-play-rec" class="sh-btn"' + (state.recordingUrl ? '' : ' hidden') + '>' + SVG.play + '<span>' + (bn ? 'নিজের কণ্ঠ শুনুন' : 'Play My Voice') + '</span></button>' +
      '</div>';
    els.stage.appendChild(recBox);
    recBox.querySelector('#sh-rec-btn').addEventListener('click', toggleRecord);
    recBox.querySelector('#sh-play-rec').addEventListener('click', playRecording);

    dlg.lines.forEach(function (ln, idx) {
      const muted = state.roleMute !== 'none' && ln.role === state.roleMute;
      const box = document.createElement('div');
      box.className = 'sh-line' + (muted ? ' is-muted' : '');

      const head = document.createElement('div');
      head.className = 'sh-line-head';
      const sp = document.createElement('span');
      sp.className = 'sh-speaker';
      sp.textContent = (bn ? ln.speaker_bn : ln.speaker_en) + (muted ? (bn ? ' · আপনার পালা' : ' · Your Turn') : '');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sh-btn sh-btn-icon';
      btn.innerHTML = SVG.speaker;
      btn.setAttribute('aria-label', bn ? 'শুনুন' : 'Listen');
      btn.addEventListener('click', function () {
        if (!window.JPClubAudioBus) return;
        const tok = window.JPClubAudioBus.claim(resetPlaybackUI);
        state.playingIdx = idx;
        syncLineHighlight(true);
        playLineWithBus({ role: ln.role, ja: ln.ja, audio: ln.audio }, tok, resetPlaybackUI);
      });

      head.appendChild(sp);
      head.appendChild(btn);

      const jp = document.createElement('div');
      jp.className = 'sh-jp';
      jp.textContent = ln.ja;

      const furi = document.createElement('div');
      furi.className = 'sh-furi furi';
      furi.textContent = ln.furigana;

      const tbn = document.createElement('div');
      tbn.className = 'sh-bn';
      tbn.textContent = ln.bn;

      const ten = document.createElement('div');
      ten.className = 'sh-en';
      ten.textContent = ln.en;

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
      note.textContent = bn ? dlg.tip_bn : dlg.tip_en;
      els.stage.appendChild(note);
    }
  }

  els.tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.track = btn.dataset.track;
      els.tabs.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      showList();
    });
  });

  window.addEventListener('languageChanged', function () {
    updatePill();
    if (state.activeDialog) renderStage();
    else renderList();
  });

  window.addEventListener('pagehide', stopPlayback);

  document.addEventListener('DOMContentLoaded', function () {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.audioRate) state.speed = Number(p.audioRate) || 1.0;
    } catch (_) {}
    updatePill();
    showList();
  });
})();
