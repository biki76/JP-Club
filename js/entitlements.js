/* Phase 1 — Server-Authoritative VIP Entitlements & Quota Client (zero-build IIFE)
 * IMPORTANT: Never trusts localStorage for VIP status, expiry, or daily limits.
 * All entitlement state is held strictly in memory from window.SUPABASE_CONFIG.url/functions/v1/entitlements-api.
 */
(function () {
  'use strict';

  var DEVICE_ID_KEY = 'jpclub_device_id';
  var memoryState = {
    loaded: false,
    signedIn: false,
    entitlement: {
      tier: 'free',
      is_vip: false,
      is_admin: false,
      starts_at: null,
      expires_at: null,
      days_left: 0,
      expiry_reminder_7d: false
    },
    quotas: {},
    devices: [],
    plans: null,
    payment_channels: {},
    payments: [],
    lastError: null
  };

  function isBn() {
    try {
      var l = document.documentElement.getAttribute('data-ui-lang') ||
        document.documentElement.lang ||
        localStorage.getItem('nihongo_ui_lang') ||
        localStorage.getItem('nihongo_lang') || 'en';
      return String(l).toLowerCase().indexOf('bn') === 0;
    } catch (_) { return false; }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var ephemeralDeviceId = null;

  function getDeviceId() {
    try {
      var id = localStorage.getItem(DEVICE_ID_KEY);
      if (id && id.length >= 12) return id;
      var bytes = new Uint8Array(12);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(bytes);
      } else {
        for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      id = 'dev_' + Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      localStorage.setItem(DEVICE_ID_KEY, id);
      return id;
    } catch (_) {
      if (!ephemeralDeviceId) {
        ephemeralDeviceId = 'dev_ephemeral_' + Math.random().toString(36).slice(2, 12);
      }
      return ephemeralDeviceId;
    }
  }

  function getDeviceLabel() {
    var ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'Android Browser';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Browser';
    if (/Mac OS X/i.test(ua)) return 'macOS Browser';
    if (/Windows/i.test(ua)) return 'Windows Browser';
    if (/Linux/i.test(ua)) return 'Linux Browser';
    return 'Web Browser';
  }

  function getApiBase() {
    var cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.url) return null;
    return cfg.url.replace(/\/+$/, '') + '/functions/v1/entitlements-api';
  }

  async function getAccessToken() {
    var client = window.__sb || (window.CloudSync && window.CloudSync.client);
    for (var i = 0; i < 16 && !(client && client.auth); i++) {
      await new Promise(function (r) { setTimeout(r, 120); });
      client = window.__sb || (window.CloudSync && window.CloudSync.client);
    }
    if (!client || !client.auth) return null;
    try {
      var res = await client.auth.getSession();
      return (res && res.data && res.data.session && res.data.session.access_token) || null;
    } catch (_) {
      return null;
    }
  }

  async function apiFetch(route, opts) {
    var base = getApiBase();
    if (!base) throw new Error('SUPABASE_CONFIG.url is not configured');
    var options = opts || {};
    var headers = Object.assign({
      'Content-Type': 'application/json',
      'x-jpclub-device-id': getDeviceId()
    }, options.headers || {});
    if (options.auth !== false) {
      var token = options.token || await getAccessToken();
      if (!token) return { status: 401, data: { ok: false, error: 'not_signed_in' } };
      headers.Authorization = 'Bearer ' + token;
    }
    var resp = await fetch(base + route, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    var data = await resp.json().catch(function () { return { ok: false, error: 'invalid_json' }; });
    return { status: resp.status, data: data };
  }

  async function purgeExpiredVipCaches(isVip) {
    if (!('caches' in window)) return;
    try {
      var keys = await caches.keys();
      var vipKeys = keys.filter(function (k) { return k.indexOf('jpclub-vip-pack-') === 0; });
      if (!vipKeys.length) return;
      if (!isVip) {
        await Promise.all(vipKeys.map(function (k) { return caches.delete(k); }));
        return;
      }
      var now = Date.now();
      for (var i = 0; i < vipKeys.length; i++) {
        var c = await caches.open(vipKeys[i]);
        var metaResp = await c.match('/__vip_pack_meta.json');
        if (!metaResp) continue;
        var meta = await metaResp.json().catch(function () { return null; });
        if (!meta || !meta.offline_expires_at || Date.parse(meta.offline_expires_at) <= now) {
          await caches.delete(vipKeys[i]);
        }
      }
    } catch (_) {}
  }

  var generation = 0;
  var accountToken = null;

  function clearAccount() {
    accountToken = null;
    memoryState.signedIn = false;
    memoryState.entitlement = { tier: 'free', is_vip: false, is_admin: false, starts_at: null, expires_at: null, days_left: 0, expiry_reminder_7d: false };
    memoryState.quotas = {};
    memoryState.devices = [];
    memoryState.payments = [];
    memoryState.lastError = null;
  }

  function publish() {
    window.dispatchEvent(new CustomEvent('vip:updated', { detail: memoryState }));
  }

  async function refresh() {
    var request = ++generation;
    var token = await getAccessToken();
    if (request !== generation) return memoryState;
    if (!token || token !== accountToken) clearAccount();
    accountToken = token;
    var res;
    try {
      res = token ? await apiFetch('/status', { token: token }) : await apiFetch('/config', { auth: false });
    } catch (err) {
      res = { status: 0, data: { error: err.message } };
    }
    var current = await getAccessToken();
    if (request !== generation) return memoryState;
    if (current !== token) return refresh();
    var data = res.data || {};
    if (res.status === 200 && data.ok) {
      memoryState.plans = data.plans || [];
      var channels = data.limits && data.limits.payment_channels;
      memoryState.payment_channels = data.payment_channels || (channels && channels.meta) || {};
      memoryState.lastError = null;
      if (token) {
        memoryState.signedIn = true;
        memoryState.entitlement = data.entitlement;
        memoryState.quotas = data.quotas || {};
        memoryState.devices = data.devices || [];
        memoryState.payments = data.payments || [];
        if (data.entitlement.is_vip) {
          apiFetch('/devices/register', {
            method: 'POST', token: token,
            body: { device_id: getDeviceId(), device_label: getDeviceLabel() }
          }).catch(function () {});
        }
      }
    } else {
      if (res.status === 401) clearAccount();
      memoryState.lastError = data.error || 'status_failed';
    }
    memoryState.loaded = true;
    publish();
    await purgeExpiredVipCaches(Boolean(memoryState.entitlement.is_vip));
    return memoryState;
  }

  document.addEventListener('cloud:user', function () {
    generation++;
    clearAccount();
    memoryState.loaded = false;
    publish();
    refresh();
  });

  async function consumeQuota(featureKey, amount) {
    var request = generation;
    var res = await apiFetch('/quota/consume', {
      method: 'POST',
      body: { feature_key: featureKey, amount: amount || 1 }
    });
    if (request === generation && res.data && typeof res.data.remaining === 'number' && memoryState.quotas[featureKey]) {
      memoryState.quotas[featureKey].used = res.data.used;
      memoryState.quotas[featureKey].remaining = res.data.remaining;
      window.dispatchEvent(new CustomEvent('vip:updated', { detail: memoryState }));
    }
    return res;
  }

  async function submitPayment(payload) {
    return apiFetch('/payments/submit', { method: 'POST', body: payload });
  }

  async function removeDevice(deviceId) {
    return apiFetch('/devices/' + encodeURIComponent(deviceId), { method: 'DELETE' });
  }

  async function fetchVipContent(slug) {
    return apiFetch('/vip-content?slug=' + encodeURIComponent(slug));
  }

  function renderQuotaPill(featureKey, labelEn, labelBn) {
    var q = memoryState.quotas[featureKey];
    var bn = isBn();
    var textEn, textBn;
    if (memoryState.entitlement.is_vip && (!q || q.remaining < 0)) {
      textEn = labelEn + ': Unlimited (VIP)';
      textBn = labelBn + ': আনলিমিটেড (VIP)';
    } else if (q && q.limit === 0) {
      textEn = labelEn + ': VIP only';
      textBn = labelBn + ': শুধুমাত্র VIP';
    } else if (q) {
      textEn = labelEn + ': ' + q.remaining + ' / ' + q.limit + ' left today';
      textBn = labelBn + ': আজ বাকি ' + q.remaining + ' / ' + q.limit;
    } else {
      textEn = labelEn + ': Sign in to track';
      textBn = labelBn + ': ট্র্যাক করতে সাইন ইন করুন';
    }
    return '<span class="vip-quota-pill" data-en="' + esc(textEn) + '" data-bn="' + esc(textBn) + '">' +
      esc(bn ? textBn : textEn) + '</span>';
  }

  function renderLockCard(opts) {
    var o = opts || {};
    var bn = isBn();
    var titleEn = o.titleEn || 'VIP Feature';
    var titleBn = o.titleBn || 'VIP ফিচার';
    var descEn = o.descEn || 'Upgrade to VIP to unlock full access across up to 2 devices with no auto-renew.';
    var descBn = o.descBn || 'অটো-রিনিউ ছাড়া সর্বোচ্চ ২টি ডিভাইসে সম্পূর্ণ অ্যাক্সেস পেতে VIP আপগ্রেড করুন।';
    var previewHtml = o.previewHtml ? '<div class="vip-lock__preview">' + o.previewHtml + '</div>' : '';
    var lockSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    return '<section class="vip-lock" role="region" aria-label="' + esc(bn ? titleBn : titleEn) + '">' +
      '<div class="vip-lock__head">' + lockSvg +
      '<h3><span data-en="' + esc(titleEn) + '" data-bn="' + esc(titleBn) + '">' + esc(bn ? titleBn : titleEn) + '</span></h3></div>' +
      '<p class="vip-lock__desc"><span data-en="' + esc(descEn) + '" data-bn="' + esc(descBn) + '">' + esc(bn ? descBn : descEn) + '</span></p>' +
      previewHtml +
      '<div class="vip-lock__actions"><a class="btn btn--primary" href="upgrade.html">' +
      '<span data-en="Upgrade to VIP" data-bn="VIP আপগ্রেড করুন">' + (bn ? 'VIP আপগ্রেড করুন' : 'Upgrade to VIP') + '</span></a></div>' +
      '</section>';
  }

  function renderExpiryReminderIfNeeded() {
    var existing = document.getElementById('vip-expiry-banner');
    if (!memoryState.entitlement.expiry_reminder_7d) {
      if (existing) existing.remove();
      return;
    }
    var main = document.querySelector('main');
    if (!main) return;
    var days = memoryState.entitlement.days_left;
    var bn = isBn();
    var bar = existing || document.createElement('div');
    bar.id = 'vip-expiry-banner';
    bar.className = 'vip-expiry-banner';
    bar.setAttribute('role', 'status');
    var en = 'Your VIP expires in ' + days + ' day' + (days === 1 ? '' : 's') + '. Renew early to add days to your remaining time.';
    var bnt = 'আপনার VIP মেয়াদ ' + days + ' দিনে শেষ হবে। আগে রিনিউ করলে বাকি দিনের সাথে নতুন মেয়াদ যোগ হবে।';
    bar.innerHTML = '<span data-en="' + esc(en) + '" data-bn="' + esc(bnt) + '">' + esc(bn ? bnt : en) + '</span>' +
      ' <a class="vip-expiry-banner__link" href="upgrade.html"><span data-en="Renew" data-bn="রিনিউ">' + (bn ? 'রিনিউ' : 'Renew') + '</span></a>';
    if (!existing) main.insertBefore(bar, main.firstChild);
  }

  window.JPClubVIP = {
    getState: function () { return memoryState; },
    isVip: function () { return Boolean(memoryState.entitlement && memoryState.entitlement.is_vip); },
    isAdmin: function () { return Boolean(memoryState.entitlement && memoryState.entitlement.is_admin); },
    getDeviceId: getDeviceId,
    refresh: refresh,
    consumeQuota: consumeQuota,
    submitPayment: submitPayment,
    requestRefund: function (txId) {
      return apiFetch('/payments/refund-request', { method: 'POST', body: { tx_id: txId } });
    },
    removeDevice: removeDevice,
    fetchVipContent: fetchVipContent,
    renderQuotaPill: renderQuotaPill,
    renderLockCard: renderLockCard
  };

  window.addEventListener('vip:updated', renderExpiryReminderIfNeeded);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { refresh(); }, { once: true });
  } else {
    refresh();
  }
})();
