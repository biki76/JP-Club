(function () {
  'use strict';

  var FAB_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>';

  function uiLang() {
    return document.documentElement.getAttribute('lang') === 'bn' ? 'bn' : 'en';
  }

  function t(en, bn) {
    return uiLang() === 'bn' ? bn : en;
  }

  function getSelectedContext() {
    var sel = '';
    try {
      sel = String(window.getSelection ? window.getSelection().toString() : '').trim();
    } catch (e) {}
    if (sel) return sel.slice(0, 400);
    var h1 = document.querySelector('h1');
    return h1 ? String(h1.textContent || '').trim().slice(0, 200) : document.title;
  }

  function mount() {
    if (document.getElementById('aai-fab')) return;

    var fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'aai-fab';
    fab.className = 'aai-fab';
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = FAB_ICON + '<span>' + t('Ask AI', 'AI-কে জিজ্ঞেস করুন') + '</span>';

    var backdrop = document.createElement('div');
    backdrop.id = 'aai-backdrop';
    backdrop.className = 'aai-backdrop';
    backdrop.hidden = true;

    var sheet = document.createElement('section');
    sheet.id = 'aai-sheet';
    sheet.className = 'aai-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'aai-title');
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="aai-head">' +
        '<h2 id="aai-title" class="aai-title">' + t('Ask AI in Context', 'প্রসঙ্গসহ AI সহায়তা') + '</h2>' +
        '<button type="button" id="aai-close" class="aai-close" aria-label="Close">' + t('Close', 'বন্ধ') + '</button>' +
      '</div>' +
      '<div id="aai-context" class="aai-context" lang="ja" dir="ltr"></div>' +
      '<textarea id="aai-input" class="aai-input" placeholder="' + t('Ask about grammar, nuance, or a word on this page...', 'ব্যাকরণ, সূক্ষ্ম অর্থ বা এই পৃষ্ঠার কোনো শব্দ নিয়ে প্রশ্ন করুন...') + '"></textarea>' +
      '<div class="aai-head">' +
        '<button type="button" id="aai-send" class="aai-btn aai-btn-primary">' + t('Ask', 'জিজ্ঞেস করুন') + '</button>' +
        '<a href="upgrade.html" class="aai-btn">' + t('VIP Plans', 'VIP প্ল্যান') + '</a>' +
      '</div>' +
      '<p id="aai-status" class="aai-status" role="status" aria-live="polite"></p>' +
      '<div id="aai-reply" class="aai-reply" hidden></div>';

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);

    var ctxEl = document.getElementById('aai-context');
    var inputEl = document.getElementById('aai-input');
    var statusEl = document.getElementById('aai-status');
    var replyEl = document.getElementById('aai-reply');
    var sendBtn = document.getElementById('aai-send');

    function openSheet() {
      ctxEl.textContent = getSelectedContext();
      backdrop.hidden = false;
      sheet.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      inputEl.focus();
    }

    function closeSheet() {
      backdrop.hidden = true;
      sheet.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      fab.focus();
    }

    fab.addEventListener('click', openSheet);
    backdrop.addEventListener('click', closeSheet);
    document.getElementById('aai-close').addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) closeSheet();
    });

    sendBtn.addEventListener('click', async function () {
      var q = inputEl.value.trim();
      if (!q) return;
      if (!navigator.onLine) {
        statusEl.textContent = t('You are offline. Reconnect to ask AI.', 'আপনি অফলাইনে আছেন।');
        return;
      }
      sendBtn.disabled = true;
      statusEl.textContent = t('Thinking...', 'চিন্তা করছে...');
      replyEl.hidden = true;

      try {
        if (window.JPClubVIP && typeof window.JPClubVIP.consumeQuota === 'function') {
          var qRes = await window.JPClubVIP.consumeQuota('ai_tutor_daily', 1);
          if (qRes && qRes.status === 401) {
            statusEl.textContent = t('Sign in to use contextual AI help.', 'প্রসঙ্গসহ AI ব্যবহার করতে সাইন ইন করুন।');
            sendBtn.disabled = false;
            return;
          }
          if (qRes && (qRes.status === 403 || qRes.status === 429)) {
            statusEl.textContent = t('Contextual AI help requires VIP or your daily limit is reached.', 'প্রসঙ্গসহ AI-এর জন্য VIP প্রয়োজন অথবা দৈনিক সীমা শেষ।');
            sendBtn.disabled = false;
            return;
          }
        }

        var baseUrl = (window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url) || '';
        if (!baseUrl) throw new Error('missing_supabase_config');

        var headers = { 'Content-Type': 'application/json' };
        if (window.JPClubCloud && typeof window.JPClubCloud.getAccessToken === 'function') {
          var token = await window.JPClubCloud.getAccessToken();
          if (token) headers.Authorization = 'Bearer ' + token;
        }

        var resp = await fetch(baseUrl.replace(/\/$/, '') + '/functions/v1/ai-tutor', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            mode: 'context_help',
            prompt: 'Page: ' + location.pathname + '\nContext: ' + ctxEl.textContent + '\nQuestion: ' + q
          })
        });
        var data = await resp.json().catch(function () { return {}; });
        if (!resp.ok) {
          statusEl.textContent = t('AI service is currently unavailable.', 'AI সেবা এই মুহূর্তে অনুপলব্ধ।');
          return;
        }
        replyEl.textContent = data.reply || data.text || t('No response received.', 'কোনো উত্তর পাওয়া যায়নি।');
        replyEl.hidden = false;
        statusEl.textContent = '';
      } catch (e) {
        statusEl.textContent = t('Could not reach AI service.', 'AI সেবায় সংযোগ করা যায়নি।');
      } finally {
        sendBtn.disabled = false;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
