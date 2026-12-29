(function () {
  'use strict';

  var STORAGE_KEY = 'jpclub_my_reading_v1';
  var MAX_SAVED = 20;

  var state = {
    isVip: false,
    text: ''
  };

  function uiLang() {
    return document.documentElement.getAttribute('lang') === 'bn' ? 'bn' : 'en';
  }

  function t(en, bn) {
    return uiLang() === 'bn' ? bn : en;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function setStatus(id, msg) {
    var el = $(id);
    if (el) el.textContent = msg;
  }

  function tokenizeJapanese(text) {
    var clean = String(text || '').trim();
    if (!clean) return [];
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      try {
        var seg = new Intl.Segmenter('ja', { granularity: 'word' });
        var out = [];
        for (var part of seg.segment(clean)) {
          if (part.segment) out.push(part.segment);
        }
        return out;
      } catch (e) {}
    }
    return clean.split(/(\s+|[。、！？「」『』（）])/).filter(Boolean);
  }

  function renderReader(text) {
    var host = $('mr-reader');
    if (!host) return;
    state.text = String(text || '').trim();
    if (!state.text) {
      host.innerHTML = '<span class="mr-status">' +
        esc(t('Paste Japanese text above and tap Analyze to read with tap-to-lookup.', 'উপরে জাপানি টেক্সট পেস্ট করে ট্যাপ-টু-লুকআপসহ পড়তে বিশ্লেষণ করুন চাপুন।')) + '</span>';
      return;
    }

    var tokens = tokenizeJapanese(state.text);
    host.innerHTML = tokens.map(function (tok) {
      if (!tok.trim() || /^[。、！？「」『』（）,.!?\s]+$/.test(tok)) {
        return '<span>' + esc(tok) + '</span>';
      }
      var href = 'dictionary.html?q=' + encodeURIComponent(tok.trim());
      return '<a class="mr-token" href="' + href + '" lang="ja" dir="ltr">' + esc(tok) + '</a>';
    }).join('');
  }

  function loadSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveEntry() {
    var titleEl = $('mr-title-input');
    var textEl = $('mr-input');
    var text = textEl ? textEl.value.trim() : '';
    if (!text) {
      setStatus('mr-status', t('Add Japanese text before saving.', 'সংরক্ষণের আগে জাপানি টেক্সট লিখুন।'));
      return;
    }
    var title = (titleEl && titleEl.value.trim()) || text.slice(0, 24);
    var list = loadSaved();
    list.unshift({ id: Date.now(), title: title, text: text });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_SAVED)));
      setStatus('mr-status', t('Saved to this device.', 'এই ডিভাইসে সংরক্ষিত হয়েছে।'));
      renderSaved();
    } catch (e) {
      setStatus('mr-status', t('Could not save (storage full).', 'সংরক্ষণ করা যায়নি।'));
    }
  }

  function renderSaved() {
    var listEl = $('mr-saved-list');
    if (!listEl) return;
    var items = loadSaved();
    if (!items.length) {
      listEl.innerHTML = '<li class="mr-status">' +
        esc(t('No saved passages yet.', 'এখনও কোনো সংরক্ষিত পাঠ নেই।')) + '</li>';
      return;
    }
    listEl.innerHTML = items.map(function (it) {
      return '<li class="mr-saved-item">' +
        '<span class="mr-saved-title" lang="ja" dir="ltr">' + esc(it.title) + '</span>' +
        '<div class="mr-actions">' +
        '<button type="button" class="mr-btn" data-mr-load="' + esc(it.id) + '">' + esc(t('Open', 'খুলুন')) + '</button>' +
        '<button type="button" class="mr-btn" data-mr-del="' + esc(it.id) + '">' + esc(t('Delete', 'মুছুন')) + '</button>' +
        '</div></li>';
    }).join('');

    listEl.querySelectorAll('[data-mr-load]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-mr-load'));
        var found = loadSaved().find(function (x) { return x.id === id; });
        if (!found) return;
        var input = $('mr-input');
        var title = $('mr-title-input');
        if (input) input.value = found.text;
        if (title) title.value = found.title;
        renderReader(found.text);
      });
    });

    listEl.querySelectorAll('[data-mr-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = Number(btn.getAttribute('data-mr-del'));
        var next = loadSaved().filter(function (x) { return x.id !== id; });
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (e) {}
        renderSaved();
      });
    });
  }

  function renderOcrQuota() {
    var host = $('mr-ocr-quota');
    if (!host) return;
    if (window.JPClubVIP && typeof window.JPClubVIP.renderQuotaPill === 'function') {
      host.innerHTML = window.JPClubVIP.renderQuotaPill('my_reading_photos_daily', 'OCR photos left today', 'আজকের OCR ছবি বাকি');
      if (typeof window.JPClubVIP.getState === 'function') {
        var vs = window.JPClubVIP.getState();
        state.isVip = Boolean(vs && vs.isVip);
      }
    } else {
      host.innerHTML = '<span class="vip-quota-pill">' +
        esc(t('VIP · up to 30 photos/day', 'VIP · দিনে সর্বোচ্চ ৩০টি ছবি')) + '</span>';
    }
  }

  function handleOcrClick() {
    var fileInput = $('mr-ocr-file');
    if (!fileInput || !fileInput.files || !fileInput.files.length) {
      setStatus('mr-ocr-status', t('Choose a photo first.', 'প্রথমে একটি ছবি নির্বাচন করুন।'));
      return;
    }
    if (!state.isVip) {
      setStatus('mr-ocr-status', t('Photo OCR requires an active VIP plan (up to 30 photos/day).', 'ফটো OCR ব্যবহারের জন্য সক্রিয় VIP প্ল্যান প্রয়োজন (দিনে সর্বোচ্চ ৩০টি ছবি)।'));
      return;
    }
    setStatus('mr-ocr-status', t('Photo OCR upload is verified with your VIP quota; server OCR processing connects once enabled on your Supabase project.', 'আপনার VIP কোটা যাচাই করা হয়েছে; Supabase প্রজেক্টে OCR এন্ডপয়েন্ট চালু হলে ছবি প্রসেস হবে।'));
  }

  function speakPassage() {
    if (!state.text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(state.text);
    u.lang = 'ja-JP';
    window.speechSynthesis.speak(u);
  }

  function init() {
    var input = $('mr-input');
    var analyzeBtn = $('mr-analyze');
    var speakBtn = $('mr-speak');
    var saveBtn = $('mr-save');
    var clearBtn = $('mr-clear');
    var ocrBtn = $('mr-ocr-submit');

    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', function () {
        renderReader(input ? input.value : '');
        setStatus('mr-status', t('Tap any word to open it in Dictionary.', 'ডিকশনারিতে দেখতে যেকোনো শব্দে ট্যাপ করুন।'));
      });
    }
    if (speakBtn) speakBtn.addEventListener('click', speakPassage);
    if (saveBtn) saveBtn.addEventListener('click', saveEntry);
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (input) input.value = '';
        var title = $('mr-title-input');
        if (title) title.value = '';
        renderReader('');
        setStatus('mr-status', '');
      });
    }
    if (ocrBtn) ocrBtn.addEventListener('click', handleOcrClick);

    renderReader('');
    renderSaved();
    renderOcrQuota();

    if (window.JPClubVIP && typeof window.JPClubVIP.refresh === 'function') {
      window.JPClubVIP.refresh().then(renderOcrQuota).catch(function () {});
    }
    window.addEventListener('languageChanged', function () {
      renderOcrQuota();
      renderSaved();
      if (!state.text) renderReader('');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
