(function () {
  'use strict';

  var HISTORY_KEY = 'jpclub_translate_history_v1';
  var MAX_HISTORY = 8;
  var FREE_CHAR_LIMIT = 2000;
  var VIP_CHAR_LIMIT = 5000;

  var state = {
    dir: 'ja-en',
    isVip: false,
    busy: false
  };

  var DIR_LABELS = {
    'ja-en': { srcLang: 'ja', outLang: 'en', en: 'Japanese to English', bn: 'জাপানি থেকে ইংরেজি' },
    'ja-bn': { srcLang: 'ja', outLang: 'bn', en: 'Japanese to Bengali', bn: 'জাপানি থেকে বাংলা' },
    'en-ja': { srcLang: 'en', outLang: 'ja', en: 'English to Japanese', bn: 'ইংরেজি থেকে জাপানি' },
    'bn-ja': { srcLang: 'bn', outLang: 'ja', en: 'Bengali to Japanese', bn: 'বাংলা থেকে জাপানি' }
  };

  function uiLang() {
    return document.documentElement.getAttribute('lang') === 'bn' ? 'bn' : 'en';
  }

  function t(en, bn) {
    return uiLang() === 'bn' ? bn : en;
  }

  function charLimit() {
    return state.isVip ? VIP_CHAR_LIMIT : FREE_CHAR_LIMIT;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function updateCounter() {
    var input = $('tr-input');
    var counter = $('tr-counter');
    var btn = $('tr-submit');
    if (!input || !counter) return;
    var len = input.value.length;
    var limit = charLimit();
    counter.textContent = len + ' / ' + limit;
    var over = len > limit;
    counter.classList.toggle('is-over', over);
    if (btn) btn.disabled = state.busy || over || !input.value.trim();
  }

  function updateLangAttrs() {
    var cfg = DIR_LABELS[state.dir] || DIR_LABELS['ja-en'];
    var input = $('tr-input');
    var output = $('tr-output');
    if (input) {
      input.setAttribute('lang', cfg.srcLang);
      input.setAttribute('dir', 'ltr');
    }
    if (output) {
      output.setAttribute('lang', cfg.outLang);
      output.setAttribute('dir', 'ltr');
    }
    var pills = document.querySelectorAll('[data-tr-dir]');
    pills.forEach(function (el) {
      el.setAttribute('aria-pressed', el.getAttribute('data-tr-dir') === state.dir ? 'true' : 'false');
    });
  }

  function renderQuota() {
    var host = $('tr-quota');
    if (!host) return;
    if (window.JPClubVIP && typeof window.JPClubVIP.renderQuotaPill === 'function') {
      host.innerHTML = window.JPClubVIP.renderQuotaPill('translate_daily', 'Translations left today', 'আজকের অনুবাদ বাকি');
      if (typeof window.JPClubVIP.getState === 'function') {
        var vs = window.JPClubVIP.getState();
        state.isVip = Boolean(vs && vs.isVip);
      }
    } else {
      host.innerHTML = '<span class="vip-quota-pill">' +
        esc(t('Free: 50/day · 2,000 chars', 'ফ্রি: দিনে ৫০টি · ২,০০০ অক্ষর')) + '</span>';
    }
    var tier = $('tr-tier-pill');
    if (tier) {
      tier.textContent = state.isVip
        ? t('VIP · up to 5,000 chars', 'VIP · সর্বোচ্চ ৫,০০০ অক্ষর')
        : t('Free · up to 2,000 chars', 'ফ্রি · সর্বোচ্চ ২,০০০ অক্ষর');
    }
    updateCounter();
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(entry) {
    var list = loadHistory();
    list.unshift(entry);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
    } catch (e) {}
    renderHistory();
  }

  function renderHistory() {
    var listEl = $('tr-history');
    if (!listEl) return;
    var items = loadHistory();
    if (!items.length) {
      listEl.innerHTML = '<li class="tr-status">' +
        esc(t('No saved translations yet.', 'এখনও কোনো সংরক্ষিত অনুবাদ নেই।')) + '</li>';
      return;
    }
    listEl.innerHTML = items.map(function (it) {
      var meta = (DIR_LABELS[it.dir] ? t(DIR_LABELS[it.dir].en, DIR_LABELS[it.dir].bn) : it.dir);
      return '<li class="tr-history-item">' +
        '<span class="tr-history-meta">' + esc(meta) + '</span>' +
        '<div class="tr-history-text" lang="' + esc((DIR_LABELS[it.dir] || {}).srcLang || 'ja') + '" dir="ltr">' + esc(it.src) + '</div>' +
        '<div class="tr-history-text" lang="' + esc((DIR_LABELS[it.dir] || {}).outLang || 'en') + '" dir="ltr">' + esc(it.out) + '</div>' +
        '</li>';
    }).join('');
  }

  function setStatus(msg) {
    var el = $('tr-status');
    if (el) el.textContent = msg;
  }

  function speakText(text, langCode) {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = langCode === 'ja' ? 'ja-JP' : (langCode === 'bn' ? 'bn-BD' : 'en-US');
    window.speechSynthesis.speak(u);
  }

  async function runTranslate() {
    var input = $('tr-input');
    var output = $('tr-output');
    if (!input || !output) return;
    var text = input.value.trim();
    if (!text) return;
    if (text.length > charLimit()) {
      setStatus(t('Text exceeds your current character limit.', 'টেক্সট আপনার বর্তমান অক্ষর সীমা অতিক্রম করেছে।'));
      return;
    }
    if (!navigator.onLine) {
      setStatus(t('You are offline. Reconnect to translate.', 'আপনি অফলাইনে আছেন। অনুবাদ করতে ইন্টারনেটে সংযুক্ত হন।'));
      return;
    }

    state.busy = true;
    updateCounter();
    setStatus(t('Translating...', 'অনুবাদ হচ্ছে...'));

    try {
      if (window.JPClubVIP && typeof window.JPClubVIP.consumeQuota === 'function') {
        var qRes = await window.JPClubVIP.consumeQuota('translate_daily', 1);
        if (qRes && qRes.status === 401) {
          setStatus(t('Sign in on the Account page to use server-backed translation quotas.', 'সার্ভার অনুবাদ কোটা ব্যবহার করতে সাইন ইন করুন।'));
          state.busy = false;
          updateCounter();
          return;
        }
        if (qRes && qRes.status === 429) {
          setStatus(t('Daily translation limit reached. Upgrade to VIP for unlimited fair-use access.', 'দৈনিক অনুবাদ সীমা শেষ। সীমাহীন ব্যবহারের জন্য VIP-তে আপগ্রেড করুন।'));
          state.busy = false;
          renderQuota();
          return;
        }
      }

      var baseUrl = (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url) || '';
      if (!baseUrl) {
        throw new Error('missing_supabase_config');
      }

      var cfg = DIR_LABELS[state.dir] || DIR_LABELS['ja-en'];
      var headers = { 'Content-Type': 'application/json' };
      if (window.JPClubCloud && typeof window.JPClubCloud.getAccessToken === 'function') {
        var token = await window.JPClubCloud.getAccessToken();
        if (token) headers.Authorization = 'Bearer ' + token;
      }

      var resp = await fetch(baseUrl.replace(/\/$/, '') + '/functions/v1/ai-tutor', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          mode: 'translate',
          prompt: 'Translate accurately (' + cfg.en + '). Return only the translation.\n\n' + text
        })
      });

      var data = await resp.json().catch(function () { return {}; });
      if (!resp.ok) {
        if (resp.status === 401) {
          setStatus(t('Please sign in to run live translations.', 'লাইভ অনুবাদ চালাতে অনুগ্রহ করে সাইন ইন করুন।'));
        } else {
          setStatus(t('Translation service is temporarily unavailable.', 'অনুবাদ সেবা সাময়িকভাবে অনুপলব্ধ।'));
        }
        return;
      }

      var translated = data.reply || data.translation || data.text || '';
      if (!translated) {
        setStatus(t('No translation returned. Try again.', 'কোনো অনুবাদ পাওয়া যায়নি। আবার চেষ্টা করুন।'));
        return;
      }

      output.textContent = translated;
      setStatus(t('Done.', 'সম্পন্ন।'));
      saveHistory({ dir: state.dir, src: text, out: translated });
      renderQuota();
    } catch (e) {
      setStatus(t('Could not reach translation service right now.', 'এই মুহূর্তে অনুবাদ সেবায় সংযোগ করা যায়নি।'));
    } finally {
      state.busy = false;
      updateCounter();
    }
  }

  function init() {
    document.querySelectorAll('[data-tr-dir]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.dir = btn.getAttribute('data-tr-dir') || 'ja-en';
        updateLangAttrs();
      });
    });

    var input = $('tr-input');
    if (input) input.addEventListener('input', updateCounter);

    var submit = $('tr-submit');
    if (submit) submit.addEventListener('click', runTranslate);

    var clearBtn = $('tr-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (input) input.value = '';
        var output = $('tr-output');
        if (output) output.textContent = '';
        setStatus('');
        updateCounter();
      });
    }

    var copyBtn = $('tr-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var out = ($('tr-output') || {}).textContent || '';
        if (!out || !navigator.clipboard) return;
        navigator.clipboard.writeText(out).then(function () {
          setStatus(t('Copied translation.', 'অনুবাদ কপি করা হয়েছে।'));
        }).catch(function () {});
      });
    }

    var speakOut = $('tr-speak-out');
    if (speakOut) {
      speakOut.addEventListener('click', function () {
        var cfg = DIR_LABELS[state.dir] || DIR_LABELS['ja-en'];
        speakText(($('tr-output') || {}).textContent || '', cfg.outLang);
      });
    }

    var clearHist = $('tr-clear-history');
    if (clearHist) {
      clearHist.addEventListener('click', function () {
        try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
        renderHistory();
      });
    }

    updateLangAttrs();
    renderHistory();
    renderQuota();

    if (window.JPClubVIP && typeof window.JPClubVIP.refresh === 'function') {
      window.JPClubVIP.refresh().then(renderQuota).catch(function () {});
    }
    window.addEventListener('languageChanged', function () {
      renderQuota();
      renderHistory();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
