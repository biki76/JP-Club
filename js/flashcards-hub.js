(function () {
  'use strict';

  function isBn() {
    var l = document.documentElement.getAttribute('lang') || '';
    if (l === 'bn') return true;
    try {
      var k = localStorage.getItem('nihongo_ui_lang') || localStorage.getItem('nihongo_lang') || localStorage.getItem('jpclub_lang') || '';
      return k === 'bn';
    } catch (_) { return false; }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderHub(host, vipState) {
    var bn = isBn();
    var params = new URLSearchParams(window.location.search);
    var active = params.get('deck') || 'lesson';
    var tabs = [
      { id: 'lesson', href: 'flashcards.html?deck=lesson', en: 'Lesson Vocab', bn: 'পাঠের শব্দ' },
      { id: 'combined', href: 'flashcards.html?deck=combined&lesson=all', en: 'Combined Lesson', bn: 'সম্মিলিত পাঠ' },
      { id: 'kanji', href: 'kanji.html', en: 'Kanji SRS', bn: 'কাঞ্জি SRS' },
      { id: 'jlpt', href: 'mimikara.html', en: 'JLPT Decks', bn: 'JLPT ডেক' },
      { id: 'grammar', href: 'grammar.html', en: 'Grammar SRS', bn: 'ব্যাকরণ SRS' }
    ];

    var tabsHtml = tabs.map(function (t) {
      var cur = t.id === active ? ' aria-current="page"' : '';
      return '<a class="fc-hub__tab" href="' + esc(t.href) + '"' + cur + '>' + esc(bn ? t.bn : t.en) + '</a>';
    }).join('');

    var isVip = Boolean(vipState && vipState.entitlement && vipState.entitlement.is_vip);
    var quotas = (vipState && vipState.quotas) || {};

    function pill(key, en, bnLabel, fallbackFree) {
      var q = quotas[key];
      if (isVip && (!q || q.limit === -1)) {
        return '<span class="fc-hub__pill fc-hub__pill--vip">' + esc(bn ? bnLabel : en) + ': ' + esc(bn ? 'সীমাহীন (VIP)' : 'Unlimited (VIP)') + '</span>';
      }
      if (q && typeof q.remaining === 'number' && q.limit >= 0) {
        return '<span class="fc-hub__pill">' + esc(bn ? bnLabel : en) + ': ' + q.remaining + ' ' + esc(bn ? 'বাকি আজ' : 'left today') + '</span>';
      }
      return '<span class="fc-hub__pill">' + esc(bn ? bnLabel : en) + ': ' + fallbackFree + ' ' + esc(bn ? '/দিন (ফ্রি)' : '/day (Free)') + '</span>';
    }

    var upgradeLink = isVip ? '' : '<a class="fc-hub__upgrade" href="upgrade.html">' + esc(bn ? 'VIP-তে আনলক করুন' : 'Unlock unlimited (VIP)') + '</a>';

    host.innerHTML =
      '<div class="fc-hub__tabs" role="navigation" aria-label="' + esc(bn ? 'SRS ডেকসমূহ' : 'SRS decks') + '">' + tabsHtml + '</div>' +
      '<div class="fc-hub__quotas" aria-live="polite">' +
        pill('lesson_vocab_srs_daily', 'Vocab SRS', 'শব্দ SRS', '10') +
        pill('kanji_srs_daily', 'Kanji SRS', 'কাঞ্জি SRS', '20') +
        pill('minna_course_srs_daily', 'Course SRS', 'কোর্স SRS', '10') +
        upgradeLink +
      '</div>';
  }

  function init() {
    var page = document.getElementById('fc-page');
    if (!page || !page.parentNode) return;
    var host = document.createElement('section');
    host.className = 'fc-hub';
    host.id = 'fc-hub';
    page.parentNode.insertBefore(host, page);

    renderHub(host, window.JPClubVIP && window.JPClubVIP.getState ? window.JPClubVIP.getState() : null);

    window.addEventListener('vip:updated', function (ev) {
      renderHub(host, ev && ev.detail ? ev.detail : null);
    });

    if (window.JPClubVIP && window.JPClubVIP.refresh) {
      window.JPClubVIP.refresh().catch(function () {});
    }

    var obs = new MutationObserver(function () {
      renderHub(host, window.JPClubVIP && window.JPClubVIP.getState ? window.JPClubVIP.getState() : null);
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
