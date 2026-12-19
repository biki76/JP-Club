(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_shadowing_progress';
  const PREFS_KEY = 'jpclub_prefs';

  const state = {
    track: 'elem',
    cache: {},
    activeDialog: null,
    roleMute: 'none', // 'none' | 'A' | 'B'
    speed: 1.0,
    playingIdx: -1,
    isPlayingAll: false,
    playToken: 0,
    activeAudio: null,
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

  function stopPlayback() {
    state.playToken += 1;
    state.playingIdx = -1;
    state.isPlayingAll = false;
    if (state.activeAudio) {
      try {
        state.activeAudio.pause();
        state.activeAudio.src = '';
      } catch (_) {}
      state.activeAudio = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    syncLineHighlight(false);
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
      playBtn.textContent = state.isPlayingAll
        ? (bn ? '⏹ থামান' : '⏹ Stop')
        : (bn ? '🔊 সংলাপ শুনুন' : '🔊 Play Dialogue');
    }
  }

  function speakFallbackTTS(line, token, onDone) {
    if (!('speechSynthesis' in window)) {
      onDone();
      return;
    }
    try { window.speechSynthesis.cancel(); } catch (_) {}
    const u = new SpeechSynthesisUtterance(line.ja);
    u.lang = 'ja-JP';
    u.rate = state.speed;
    u.pitch = 1.0;
    const done = function () { if (token === state.playToken) onDone(); };
    u.onend = done;
    u.onerror = done;
    window.speechSynthesis.speak(u);
  }

  function speakLine(line, token, onDone) {
    if (state.roleMute !== 'none' && line.role === state.roleMute) {
      setTimeout(function () { if (token === state.playToken) onDone(); }, 2400);
      return;
    }
    if (line.audio) {
      const audio = new Audio(line.audio);
      audio.playbackRate = state.speed;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      state.activeAudio = audio;
      const finish = function () {
        if (state.activeAudio === audio) state.activeAudio = null;
        if (token === state.playToken) onDone();
      };
      audio.onended = finish;
      audio.onerror = function () {
        if (state.activeAudio === audio) state.activeAudio = null;
        if (token === state.playToken) speakFallbackTTS(line, token, onDone);
      };
      audio.play().catch(function () {
        if (token === state.playToken) speakFallbackTTS(line, token, onDone);
      });
      return;
    }
    speakFallbackTTS(line, token, onDone);
  }

  function playDialogue(startIdx) {
    const dlg = state.activeDialog;
    if (!dlg || !Array.isArray(dlg.lines)) return;
    stopPlayback();
    const token = state.playToken;
    state.isPlayingAll = true;

    function step(idx) {
      if (token !== state.playToken) return;
      if (idx >= dlg.lines.length) {
        state.playingIdx = -1;
        state.isPlayingAll = false;
        syncLineHighlight(false);
        return;
      }
      state.playingIdx = idx;
      syncLineHighlight(true);
      speakLine(dlg.lines[idx], token, function () {
        setTimeout(function () { step(idx + 1); }, 320);
      });
    }
    step(startIdx || 0);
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
        recBtn.textContent = bn ? '🎙️ রেকর্ড করুন' : '🎙️ Record Voice';
      }
      return;
    }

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
        recBtn.textContent = bn ? '⏹ রেকর্ডিং থামান' : '⏹ Stop Recording';
      }
      if (statusEl) statusEl.textContent = bn ? 'রেকর্ডিং চলছে... জাপানি বাক্যটি বলুন।' : 'Recording... speak the Japanese lines now.';
    } catch (_) {
      if (statusEl) statusEl.textContent = bn ? 'মাইক্রোফোন অনুমতি দেওয়া হয়নি।' : 'Microphone permission denied.';
    }
  }

  function playRecording() {
    if (!state.recordingUrl) return;
    const audio = new Audio(state.recordingUrl);
    audio.play().catch(function () {});
  }

  async function loadTrack(trackKey) {
    if (state.cache[trackKey]) return state.cache[trackKey];
    try {
      const r = await fetch('data/shadowing/' + trackKey + '.json');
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
          (done ? '<span class="sh-done-tag">' + (bn ? '✓ সম্পন্ন' : '✓ Done') + '</span>' : '') +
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
    backBtn.textContent = bn ? '← তালিকায় ফিরুন' : '← Back';
    backBtn.addEventListener('click', showList);

    const rightControls = document.createElement('div');
    rightControls.className = 'sh-controls';

    const playAll = document.createElement('button');
    playAll.id = 'sh-play-all';
    playAll.type = 'button';
    playAll.className = 'sh-btn sh-btn-primary';
    playAll.textContent = bn ? '🔊 সংলাপ শুনুন' : '🔊 Play Dialogue';
    playAll.addEventListener('click', function () {
      if (state.isPlayingAll) stopPlayback();
      else playDialogue(0);
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'sh-btn' + (done ? ' sh-btn-success' : '');
    doneBtn.textContent = done ? (bn ? '✓ সম্পন্ন' : '✓ Completed') : (bn ? 'সম্পন্ন চিহ্নিত করুন' : 'Mark Done');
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
        '<button type="button" id="sh-rec-btn" class="sh-btn sh-btn-primary">' + (bn ? '🎙️ রেকর্ড করুন' : '🎙️ Record Voice') + '</button>' +
        '<button type="button" id="sh-play-rec" class="sh-btn"' + (state.recordingUrl ? '' : ' hidden') + '>' + (bn ? '▶️ নিজের কণ্ঠ শুনুন' : '▶️ Play My Voice') + '</button>' +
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
      btn.className = 'sh-btn';
      btn.textContent = '🔊';
      btn.setAttribute('aria-label', 'Listen');
      btn.addEventListener('click', function () {
        stopPlayback();
        const tok = state.playToken;
        state.playingIdx = idx;
        syncLineHighlight(true);
        speakLine({ role: ln.role, ja: ln.ja, audio: ln.audio }, tok, function () {
          state.playingIdx = -1;
          syncLineHighlight(false);
        });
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
