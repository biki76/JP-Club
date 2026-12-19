/* Global Single-Audio Bus: guarantees strictly 1 audio/TTS stream plays at a time. */
(function () {
  'use strict';

  let activeAudio = null;
  let activeStopCb = null;
  let busToken = 0;

  function stopAll() {
    busToken += 1;
    if (activeAudio) {
      try {
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.pause();
        activeAudio.src = '';
      } catch (_) {}
      activeAudio = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (typeof activeStopCb === 'function') {
      const cb = activeStopCb;
      activeStopCb = null;
      try { cb(); } catch (_) {}
    }
    return busToken;
  }

  function claim(onStop) {
    const tok = stopAll();
    activeStopCb = typeof onStop === 'function' ? onStop : null;
    return tok;
  }

  function playUrl(url, rate, token, onDone, onError) {
    if (token !== busToken) return;
    if (activeAudio) {
      try {
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.pause();
        activeAudio.src = '';
      } catch (_) {}
      activeAudio = null;
    }
    const audio = new Audio(url);
    audio.playbackRate = rate || 1.0;
    if ('preservesPitch' in audio) audio.preservesPitch = true;
    activeAudio = audio;
    audio.onended = function () {
      if (activeAudio === audio) activeAudio = null;
      if (token === busToken && typeof onDone === 'function') onDone();
    };
    audio.onerror = function () {
      if (activeAudio === audio) activeAudio = null;
      if (token === busToken && typeof onError === 'function') onError();
    };
    audio.play().catch(function () {
      if (activeAudio === audio) activeAudio = null;
      if (token === busToken && typeof onError === 'function') onError();
    });
  }

  function speakTTS(text, rate, token, onDone) {
    if (token !== busToken) return;
    if (!('speechSynthesis' in window)) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    try { window.speechSynthesis.cancel(); } catch (_) {}
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = rate || 1.0;
    u.pitch = 1.0;
    const finish = function () {
      if (token === busToken && typeof onDone === 'function') onDone();
    };
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.speak(u);
  }

  function isCurrent(token) {
    return token === busToken;
  }

  window.addEventListener('pagehide', stopAll);

  window.JPClubAudioBus = {
    stopAll: stopAll,
    claim: claim,
    playUrl: playUrl,
    speakTTS: speakTTS,
    isCurrent: isCurrent
  };
})();
