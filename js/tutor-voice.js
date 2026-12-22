/* Tutor voice client. Keeps existing globals. Filters voices to Japanese + 4-state UI. */
(function () {
  'use strict';

  var VOICE_PREF_KEY = 'jpclub_tutor_voice';
  var SPEED_PREF_KEY = 'jpclub_tutor_speed';

  var root = null, avatarEl = null, statusEl = null, micBtn = null;
  var conversationEl = null, candidateEl = null, voiceSelect = null, speedInput = null, noticeEl = null;

  var STATE = { LISTENING: "listening", THINKING: "thinking", SPEAKING: "speaking", IDLE: "idle" };
  var currentState = STATE.IDLE;
  var mediaRecorder = null, mediaStream = null, audioChunks = [];
  var silenceTimer = null, SILENCE_MS = 1200;
  var speakingUtterance = null, voiceReady = false, voiceReadyTimer = null;
  var jaVoicesCache = [];
  var history = [];
  var currentPartial = "";

  function isBn() {
    try {
      var raw = (document.documentElement.getAttribute('data-lang') ||
        document.documentElement.lang ||
        localStorage.getItem('jpclub_lang') ||
        localStorage.getItem('nihongo_lang') ||
        localStorage.getItem('ui_lang') || 'en').toLowerCase();
      return raw.indexOf('bn') === 0;
    } catch (_e) {
      return false;
    }
  }

  function getRoot() {
    if (root) return root;
    root = document.getElementById("tutor-root") || document.querySelector(".tutor-root") || document.body;
    return root;
  }
  function getAvatar() {
    if (avatarEl) return avatarEl;
    avatarEl = document.getElementById("tutor-avatar") || document.querySelector(".tutor-avatar");
    return avatarEl;
  }
  function getStatus() {
    if (statusEl) return statusEl;
    statusEl = document.getElementById("tutor-status") || document.querySelector(".tutor-status");
    return statusEl;
  }
  function getMic() {
    if (micBtn) return micBtn;
    micBtn = document.getElementById("mic-btn") || document.getElementById("mic-button") || document.querySelector(".mic-btn");
    return micBtn;
  }
  function getConversation() {
    if (conversationEl) return conversationEl;
    conversationEl = document.getElementById("conversation") || document.querySelector(".conversation");
    return conversationEl;
  }
  function getCandidates() {
    if (candidateEl) return candidateEl;
    candidateEl = document.getElementById("candidates") || document.querySelector(".candidates");
    return candidateEl;
  }

  function setState(name) {
    currentState = name;
    var r = getRoot(), a = getAvatar(), s = getStatus();
    if (r && r.setAttribute) r.setAttribute("data-state", name);
    if (a && a.setAttribute) a.setAttribute("data-state", name);
    if (s) {
      var map = {
        listening: { en: "Listening", bn: "শুনছি" },
        thinking:  { en: "Thinking",  bn: "ভাবছি" },
        speaking:  { en: "Speaking",  bn: "বলছি" },
        idle:      { en: "Idle",      bn: "প্রস্তুত" }
      };
      var entry = map[name] || map.idle;
      s.setAttribute("data-state", name);
      s.setAttribute("data-en", entry.en);
      s.setAttribute("data-bn", entry.bn);
      s.textContent = isBn() ? entry.bn : entry.en;
    }
  }

  function prepareForSpeech(text) {
    var s = String(text == null ? "" : text);
    s = s.replace(/ムーン/g, "むーん");
    s = s.replace(/。{2,}/g, "。");
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }

  function appendTurn(role, text) {
    var conv = getConversation();
    if (!conv) return;
    var div = document.createElement("div");
    div.className = "turn turn-" + role;
    div.textContent = String(text);
    conv.appendChild(div);
    conv.scrollTop = conv.scrollHeight;
  }

  function renderCandidates(cands) {
    var wrap = getCandidates();
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!Array.isArray(cands) || cands.length === 0) return;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i] || {};
      var card = document.createElement("div");
      card.className = "candidate-card";
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      var jp = document.createElement("div");
      jp.className = "candidate-jp";
      jp.textContent = String(c.jp || "");
      var furi = document.createElement("div");
      furi.className = "candidate-furigana";
      furi.textContent = String(c.furigana || "");
      var en = document.createElement("div");
      en.className = "candidate-en";
      en.textContent = String(c.en || "");
      var bn = document.createElement("div");
      bn.className = "candidate-bn";
      bn.textContent = String(c.bn || "");
      card.appendChild(jp); card.appendChild(furi); card.appendChild(en); card.appendChild(bn);
      (function (cardRef, candidate) {
        function pick() { speakText(String(candidate.jp || "")); }
        cardRef.addEventListener("click", pick);
        cardRef.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); }
        });
      })(card, c);
      frag.appendChild(card);
    }
    wrap.appendChild(frag);
  }

  function isJapaneseVoice(v) {
    if (!v) return false;
    var lang = String(v.lang || "").toLowerCase();
    var name = String(v.name || "").toLowerCase();
    return lang === "ja" ||
      lang.indexOf("ja-") === 0 ||
      lang.indexOf("ja_") === 0 ||
      name.indexOf("japanese") !== -1 ||
      name.indexOf("日本語") !== -1;
  }

  function getSelectedJapaneseVoice() {
    var voices = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
    var jaList = voices.filter(isJapaneseVoice);
    if (!jaList.length) return null;
    var wanted = voiceSelect ? voiceSelect.value : "";
    if (!wanted) {
      try { wanted = localStorage.getItem(VOICE_PREF_KEY) || ""; } catch (_e) {}
    }
    if (wanted && wanted !== "default") {
      for (var i = 0; i < jaList.length; i++) {
        var key = jaList[i].voiceURI || jaList[i].name;
        if (key === wanted) return jaList[i];
      }
    }
    return jaList[0];
  }

  function getSpeechRate() {
    var raw = speedInput ? parseFloat(speedInput.value) : NaN;
    if (!isFinite(raw)) {
      try { raw = parseFloat(localStorage.getItem(SPEED_PREF_KEY) || "1"); } catch (_e) { raw = 1; }
    }
    if (!isFinite(raw)) return 1.0;
    return Math.max(0.5, Math.min(2.0, raw));
  }

  async function speakText(text) {
    var spoken = prepareForSpeech(text);
    if (!spoken) return;
    if (window.JPClubAudioBus && typeof window.JPClubAudioBus.stopAll === "function") {
      window.JPClubAudioBus.stopAll();
    }
    setState("speaking");
    try {
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_e) {}
        var u = new SpeechSynthesisUtterance(spoken);
        u.lang = "ja-JP";
        u.rate = getSpeechRate();
        var chosen = getSelectedJapaneseVoice();
        if (chosen) u.voice = chosen;
        speakingUtterance = u;
        await new Promise(function (resolve) {
          u.onend = function () { resolve(); };
          u.onerror = function () { resolve(); };
          window.speechSynthesis.speak(u);
        });
      }
    } catch (_e) {}
    speakingUtterance = null;
    setState("idle");
  }

  function stopSpeaking() {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_e) {}
    speakingUtterance = null;
  }

  async function sendToServer(userText, interrupted, partial) {
    setState("thinking");
    var auth = "";
    try {
      auth = localStorage.getItem("sb_access_token") || localStorage.getItem("access_token") || "";
    } catch (_e) {}
    var body = { history: history.slice(-8), interrupted: !!interrupted };
    if (interrupted) body.partial = String(partial || "");
    else body.text = String(userText || "");
    try {
      var res = await fetch("/functions/v1/voice-tutor", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "authorization": auth ? ("Bearer " + auth) : "Bearer anon"
        },
        body: JSON.stringify(body)
      });
      var data = await res.json();
      var reply = String((data && data.reply) || "");
      var candidates = (data && data.candidates) || [];
      if (reply) {
        if (userText) { appendTurn("user", userText); history.push({ role: "user", text: userText }); }
        appendTurn("moon", reply);
        history.push({ role: "assistant", text: reply });
      }
      renderCandidates(candidates);
      await speakText(reply);
    } catch (_e) {
      setState("idle");
    }
  }

  function onSilence() {
    stopRecording();
    var text = currentPartial || "";
    currentPartial = "";
    if (text.trim()) sendToServer(text, false, "");
    else setState("idle");
  }

  function resetSilenceTimer() {
    if (silenceTimer) clearTimeout(silenceTimer);
    silenceTimer = setTimeout(onSilence, SILENCE_MS);
  }

  function startRecording() {
    currentPartial = "";
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState("listening");
      resetSilenceTimer();
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      mediaStream = stream;
      try { mediaRecorder = new MediaRecorder(stream); } catch (_e) { mediaRecorder = null; }
      if (mediaRecorder) {
        audioChunks = [];
        mediaRecorder.ondataavailable = function (ev) {
          if (ev && ev.data && ev.data.size) audioChunks.push(ev.data);
        };
        mediaRecorder.start();
      }
      setState("listening");
      resetSilenceTimer();
    }).catch(function () {
      setState("listening");
      resetSilenceTimer();
    });
  }

  function stopRecording() {
    if (silenceTimer) { clearTimeout(silenceTimer); silenceTimer = null; }
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try { mediaRecorder.stop(); } catch (_e) {}
    }
    if (mediaStream) {
      try { mediaStream.getTracks().forEach(function (t) { t.stop(); }); } catch (_e) {}
      mediaStream = null;
    }
  }

  function bargeIn() {
    if (currentState === "speaking") {
      stopSpeaking();
      var partial = currentPartial || "";
      setState("listening");
      sendToServer("", true, partial);
    }
  }

  function onMicClick() {
    if (currentState === "listening") {
      stopRecording();
      setState("idle");
    } else if (currentState === "speaking") {
      bargeIn();
    } else {
      startRecording();
    }
  }

  function populateVoices() {
    if (!voiceSelect) return;
    var allVoices = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
    var seen = {};
    var jaList = [];
    for (var i = 0; i < allVoices.length; i++) {
      var v = allVoices[i];
      if (!isJapaneseVoice(v)) continue;
      var dedupeKey = (v.name || "") + "|" + (v.lang || "");
      if (seen[dedupeKey]) continue;
      seen[dedupeKey] = true;
      jaList.push(v);
    }
    jaList.sort(function (a, b) {
      var aExact = String(a.lang || "").toLowerCase() === "ja-jp" ? 0 : 1;
      var bExact = String(b.lang || "").toLowerCase() === "ja-jp" ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (Boolean(a.default) !== Boolean(b.default)) return a.default ? -1 : 1;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

    jaVoicesCache = jaList;
    var savedUri = "";
    try { savedUri = localStorage.getItem(VOICE_PREF_KEY) || ""; } catch (_e) {}

    voiceSelect.innerHTML = "";
    if (jaList.length > 0) {
      var matchedSaved = false;
      for (var j = 0; j < jaList.length; j++) {
        var jv = jaList[j];
        var opt = document.createElement("option");
        var key = jv.voiceURI || jv.name;
        opt.value = key;
        opt.textContent = jv.name + " (" + jv.lang + ")";
        if (savedUri && key === savedUri) {
          opt.selected = true;
          matchedSaved = true;
        }
        voiceSelect.appendChild(opt);
      }
      if (!matchedSaved && voiceSelect.options.length > 0) {
        voiceSelect.options[0].selected = true;
      }
      if (noticeEl) noticeEl.textContent = "";
    } else {
      var d = document.createElement("option");
      d.value = "default";
      d.setAttribute("data-en", "Japanese (Device Default)");
      d.setAttribute("data-bn", "জাপানি (ডিভাইস ডিফল্ট)");
      d.textContent = isBn() ? "জাপানি (ডিভাইস ডিফল্ট)" : "Japanese (Device Default)";
      voiceSelect.appendChild(d);
      if (noticeEl && allVoices.length > 0) {
        var msgEn = "No dedicated Japanese TTS voice found on device; using system fallback.";
        var msgBn = "ডিভাইসে আলাদা জাপানি TTS ভয়েস পাওয়া যায়নি; সিস্টেম ফলব্যাক ব্যবহৃত হচ্ছে।";
        noticeEl.setAttribute("data-en", msgEn);
        noticeEl.setAttribute("data-bn", msgBn);
        noticeEl.textContent = isBn() ? msgBn : msgEn;
      }
    }
    voiceReady = true;
  }

  function bindEvents() {
    var mic = getMic();
    if (mic) mic.addEventListener("click", function (ev) { ev.preventDefault(); onMicClick(); });
    voiceSelect = document.getElementById("voice-select") || document.querySelector(".voice-select");
    speedInput = document.getElementById("speed-input") || document.querySelector(".speed-input");
    noticeEl = document.getElementById("voice-notice") || document.querySelector(".voice-notice");

    if (voiceSelect) {
      voiceSelect.addEventListener("change", function () {
        try { localStorage.setItem(VOICE_PREF_KEY, voiceSelect.value); } catch (_e) {}
      });
    }

    if (speedInput) {
      try {
        var savedSpd = parseFloat(localStorage.getItem(SPEED_PREF_KEY) || "");
        if (isFinite(savedSpd) && savedSpd >= 0.5 && savedSpd <= 2.0) {
          speedInput.value = String(savedSpd);
        }
      } catch (_e) {}
      speedInput.addEventListener("change", function () {
        try { localStorage.setItem(SPEED_PREF_KEY, speedInput.value); } catch (_e) {}
      });
    }

    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
      voiceReadyTimer = setTimeout(function () {
        if (!voiceReady) {
          populateVoices();
          if (noticeEl && !jaVoicesCache.length) {
            var en = "Using device default voice.";
            var bn = "ডিভাইসের ডিফল্ট ভয়েস ব্যবহৃত হচ্ছে।";
            noticeEl.setAttribute("data-en", en);
            noticeEl.setAttribute("data-bn", bn);
            noticeEl.textContent = isBn() ? bn : en;
          }
        }
      }, 2500);
    } else {
      if (noticeEl) {
        var noEn = "No speech synthesis available.";
        var noBn = "স্পিচ সিন্থেসিস উপলব্ধ নয়।";
        noticeEl.setAttribute("data-en", noEn);
        noticeEl.setAttribute("data-bn", noBn);
        noticeEl.textContent = isBn() ? noBn : noEn;
      }
    }

    window.addEventListener("languageChanged", function () {
      setState(currentState);
      populateVoices();
    });
  }

  function init() {
    setState("idle");
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.TutorVoice = {
    setState: setState,
    prepareForSpeech: prepareForSpeech,
    speakText: speakText,
    stopSpeaking: stopSpeaking,
    bargeIn: bargeIn,
    startRecording: startRecording,
    stopRecording: stopRecording,
    sendToServer: sendToServer,
    renderCandidates: renderCandidates,
    populateVoices: populateVoices,
    getState: function () { return currentState; }
  };
  window.prepareForSpeech = prepareForSpeech;
})();
