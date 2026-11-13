/* Tutor voice client. Keeps existing globals. Adds 4-state UI + barge-in. */
(function () {
  var root = null, avatarEl = null, statusEl = null, micBtn = null;
  var conversationEl = null, candidateEl = null, voiceSelect = null, speedInput = null, noticeEl = null;

  var STATE = { LISTENING: "listening", THINKING: "thinking", SPEAKING: "speaking", IDLE: "idle" };
  var currentState = STATE.IDLE;
  var mediaRecorder = null, mediaStream = null, audioChunks = [];
  var silenceTimer = null, SILENCE_MS = 1200;
  var speakingUtterance = null, voiceReady = false, voiceReadyTimer = null;
  var history = [];
  var currentPartial = "";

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
      var label = "Idle";
      if (name === "listening") label = "Listening";
      else if (name === "thinking") label = "Thinking";
      else if (name === "speaking") label = "Speaking";
      else label = "Idle";
      s.textContent = label;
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

  async function speakText(text) {
    var spoken = prepareForSpeech(text);
    setState("speaking");
    try {
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_e) {}
        var u = new SpeechSynthesisUtterance(spoken);
        u.lang = "ja-JP";
        var voices = window.speechSynthesis.getVoices() || [];
        for (var i = 0; i < voices.length; i++) {
          if (voices[i].lang && voices[i].lang.indexOf("ja") === 0) { u.voice = voices[i]; break; }
        }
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
    var voices = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
    voiceSelect.innerHTML = "";
    var sawJa = false;
    for (var i = 0; i < voices.length; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = voices[i].name + " (" + voices[i].lang + ")";
      if (voices[i].lang && voices[i].lang.indexOf("ja") === 0) { opt.selected = true; sawJa = true; }
      voiceSelect.appendChild(opt);
    }
    if (!voiceSelect.options.length) {
      var d = document.createElement("option");
      d.value = "device";
      d.textContent = "Device voice";
      voiceSelect.appendChild(d);
    }
    voiceReady = true;
  }

  function bindEvents() {
    var mic = getMic();
    if (mic) mic.addEventListener("click", function (ev) { ev.preventDefault(); onMicClick(); });
    voiceSelect = document.getElementById("voice-select") || document.querySelector(".voice-select");
    speedInput = document.getElementById("speed-input") || document.querySelector(".speed-input");
    noticeEl = document.getElementById("voice-notice") || document.querySelector(".voice-notice");

    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
      populateVoices();
      voiceReadyTimer = setTimeout(function () {
        if (!voiceReady) {
          populateVoices();
          if (noticeEl) noticeEl.textContent = "Using device default voice.";
        }
      }, 3000);
    } else {
      if (noticeEl) noticeEl.textContent = "No speech synthesis available.";
    }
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
