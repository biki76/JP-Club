/* Phase 1 — Upgrade Page Controller (zero-build IIFE) */
(function () {
  'use strict';

  var submitting = false;
  var selectedPlanId = null;

  function isBn() {
    return (document.documentElement.lang || localStorage.getItem('nihongo_lang') || 'en').indexOf('bn') === 0;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderPlans(plans) {
    var list = plans || [];
    if (!list.some(function (p) { return p.plan_id === selectedPlanId; })) {
      var preferred = list.find(function (p) { return p.plan_id === 'vip_1y'; }) || list[0];
      selectedPlanId = preferred ? preferred.plan_id : null;
    }
    var submit = document.getElementById('vip-submit-btn');
    if (submit) submit.disabled = submitting || !list.length;
    var grid = document.getElementById('vip-plans-grid');
    if (!grid) return;
    var bn = isBn();
    if (!list.length) {
      grid.textContent = plans ? (bn ? 'কোনো প্ল্যান নেই।' : 'No active plans.') :
        (bn ? 'প্ল্যান পাওয়া যাচ্ছে না।' : 'Plans unavailable.');
      return;
    }
    grid.innerHTML = list.map(function (p) {
      var sel = p.plan_id === selectedPlanId;
      var perMo = Math.round(p.price_bdt / Math.max(1, p.duration_days / 30));
      return '<button type="button" class="vip-plan' + (sel ? ' is-selected' : '') + '" role="radio" aria-checked="' + sel + '" data-plan="' + esc(p.plan_id) + '">' +
        '<div class="vip-plan__top">' +
          '<span class="vip-plan__name">' + esc(bn ? p.label_bn : p.label_en) + '</span>' +
          (p.badge_en ? '<span class="vip-plan__badge">' + esc(bn ? (p.badge_bn || p.badge_en) : p.badge_en) + '</span>' : '') +
        '</div>' +
        '<div class="vip-plan__price">৳' + esc(p.price_bdt) + '</div>' +
        '<div class="vip-plan__meta">≈ ৳' + perMo + (bn ? '/মাস · ' : '/mo · ') + '$' + esc(p.price_usd) + ' · ' + esc(p.duration_days) + (bn ? ' দিন' : ' days') + '</div>' +
      '</button>';
    }).join('');

    grid.querySelectorAll('[data-plan]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedPlanId = btn.getAttribute('data-plan');
        renderPlans(list);
      });
    });
  }

  function renderState(st) {
    var bn = isBn();
    renderPlans(st.plans);

    var bkashEl = document.getElementById('vip-bkash-num');
    var rocketEl = document.getElementById('vip-rocket-num');
    var ch = st.payment_channels || {};
    if (bkashEl) bkashEl.textContent = ch.bkash_number || 'SET_IN_SUPABASE_CONFIG';
    if (rocketEl) rocketEl.textContent = ch.rocket_number || 'SET_IN_SUPABASE_CONFIG';
    var tierEl = document.getElementById('vip-tier-label');
    var expEl = document.getElementById('vip-expiry-label');
    if (tierEl && expEl) {
      if (!st.signedIn) {
        tierEl.textContent = bn ? 'সাইন ইন করা নেই (ফ্রি)' : 'Not signed in (Free)';
        expEl.textContent = bn ? 'পেমেন্ট জমা দিতে ও ডিভাইস পরিচালনা করতে সাইন ইন করুন।' : 'Sign in to submit payments and manage devices.';
      } else if (st.entitlement.is_vip) {
        var expDate = st.entitlement.expires_at ? new Date(st.entitlement.expires_at).toLocaleDateString() : '';
        tierEl.textContent = bn ? 'সক্রিয় VIP অ্যাকাউন্ট' : 'Active VIP Account';
        expEl.textContent = (bn ? 'মেয়াদ শেষ: ' : 'Expires: ') + expDate + ' (' + st.entitlement.days_left + (bn ? ' দিন বাকি)' : ' days left)');
      } else {
        tierEl.textContent = bn ? 'ফ্রি অ্যাকাউন্ট' : 'Free Account';
        expEl.textContent = bn ? 'যেকোনো সময় VIP-তে আপগ্রেড করুন।' : 'Upgrade to VIP anytime.';
      }
    }

    var qStrip = document.getElementById('vip-quota-strip');
    if (qStrip && window.JPClubVIP) {
      qStrip.innerHTML =
        window.JPClubVIP.renderQuotaPill('translate_daily', 'Translate', 'অনুবাদ') + ' ' +
        window.JPClubVIP.renderQuotaPill('kanji_srs_daily', 'Kanji SRS', 'কাঞ্জি SRS');
    }

    var tracker = document.getElementById('vip-tracker-list');
    if (tracker) {
      if (!st.signedIn) {
        tracker.innerHTML = '<p class="vip-lead">' + (bn ? 'আপনার পেমেন্ট দেখতে সাইন ইন করুন।' : 'Sign in to view your submitted payments.') + '</p>';
      } else if (!st.payments || !st.payments.length) {
        tracker.innerHTML = '<p class="vip-lead">' + (bn ? 'এখনো কোনো পেমেন্ট জমা দেওয়া হয়নি।' : 'No payment submissions yet.') + '</p>';
      } else {
        tracker.innerHTML = st.payments.map(function (p) {
          var cls = p.status === 'active' ? 'vip-pill--active' : (p.status === 'checking' ? 'vip-pill--checking' : (p.status === 'rejected' ? 'vip-pill--rejected' : ''));
          return '<div class="vip-row">' +
            '<div><strong>' + esc(p.plan_id.toUpperCase()) + '</strong> · ' + esc(p.method.toUpperCase()) + ' · ৳' + esc(p.amount_bdt) +
            '<div class="vip-status-bar__sub">TxID: ' + esc(p.tx_id) + (p.admin_note ? ' · ' + esc(p.admin_note) : '') + '</div></div>' +
            '<span class="vip-pill ' + cls + '">' + esc(p.status.toUpperCase()) + '</span>' +
          '</div>';
        }).join('');
      }
    }

    var devList = document.getElementById('vip-device-list');
    if (devList) {
      if (!st.signedIn) {
        devList.innerHTML = '<p class="vip-lead">' + (bn ? 'ডিভাইস দেখতে সাইন ইন করুন।' : 'Sign in to view registered devices.') + '</p>';
      } else if (!st.devices || !st.devices.length) {
        devList.innerHTML = '<p class="vip-lead">' + (bn ? 'কোনো ডিভাইস নিবন্ধিত নেই।' : 'No registered devices yet.') + '</p>';
      } else {
        var myId = window.JPClubVIP ? window.JPClubVIP.getDeviceId() : '';
        devList.innerHTML = st.devices.map(function (d) {
          var isCur = d.device_id === myId;
          return '<div class="vip-row">' +
            '<div><strong>' + esc(d.device_label) + (isCur ? (bn ? ' (এই ডিভাইস)' : ' (This device)') : '') + '</strong>' +
            '<div class="vip-status-bar__sub">' + esc(new Date(d.last_seen_at).toLocaleString()) + '</div></div>' +
            '<button type="button" class="vip-copy-btn" data-remove-device="' + esc(d.device_id) + '">' + (bn ? 'সরান' : 'Remove') + '</button>' +
          '</div>';
        }).join('');
        devList.querySelectorAll('[data-remove-device]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            btn.disabled = true;
            var feedback = document.getElementById('vip-device-feedback');
            feedback.textContent = '';
            try {
              var result = await window.JPClubVIP.removeDevice(btn.getAttribute('data-remove-device'));
              if (result.status !== 200 || !result.data.ok) throw new Error(result.data.error || 'device_removal_failed');
              var updated = await window.JPClubVIP.refresh();
              if (updated.lastError) throw new Error(updated.lastError);
            } catch (err) {
              feedback.textContent = (bn ? 'ত্রুটি: ' : 'Error: ') + err.message;
            } finally {
              btn.disabled = false;
            }
          });
        });
      }
    }
  }

  function bindCopyButtons() {
    document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-copy-target'));
        var text = target ? target.textContent.trim() : '';
        if (!text || !navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(function () {
          var orig = btn.textContent;
          btn.textContent = isBn() ? 'কপি হয়েছে' : 'Copied';
          setTimeout(function () { btn.textContent = orig; }, 1600);
        }).catch(function () {});
      });
    });
  }

  async function refreshTracker(fb) {
    try {
      var state = await window.JPClubVIP.refresh();
      if (!state.lastError) return;
    } catch (_) { /* The payment has already been accepted. */ }
    var retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = isBn() ? 'ট্র্যাকার আবার লোড করুন' : 'Retry tracker refresh';
    retry.onclick = function () { retry.remove(); refreshTracker(fb); };
    fb.appendChild(retry);
  }

  function bindForm() {
    var form = document.getElementById('vip-payment-form');
    var fb = document.getElementById('vip-form-feedback');
    if (!form) return;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var bn = isBn();
      if (!window.JPClubVIP || submitting || !selectedPlanId) return;
      var method = document.getElementById('vip-method').value;
      var sender = document.getElementById('vip-sender').value.trim();
      var txId = document.getElementById('vip-txid').value.trim();
      if (txId.length < 6) {
        fb.className = 'vip-feedback is-error';
        fb.textContent = bn ? 'সঠিক ট্রানজেকশন আইডি দিন (কমপক্ষে ৬ অক্ষর)।' : 'Please enter a valid Transaction ID (at least 6 characters).';
        return;
      }
      var btn = document.getElementById('vip-submit-btn');
      submitting = true;
      btn.disabled = true;
      fb.className = 'vip-feedback';
      fb.textContent = bn ? 'জমা দেওয়া হচ্ছে…' : 'Submitting…';
      try {
        var res = await window.JPClubVIP.submitPayment({
          plan_id: selectedPlanId,
          method: method,
          sender_number: sender,
          tx_id: txId
        });
        if (res.status === 201 && res.data && res.data.ok) {
          fb.className = 'vip-feedback';
          fb.textContent = bn ? 'পেমেন্ট জমা হয়েছে! সাধারণত ৫–৩০ মিনিটের মধ্যে সক্রিয় হবে।' : 'Payment submitted! Activation usually takes 5–30 minutes.';
          form.reset();
          await refreshTracker(fb);
        } else {
          fb.className = 'vip-feedback is-error';
          var err = (res.data && res.data.error) || 'submit_failed';
          fb.textContent = err === 'tx_id_already_used'
            ? (bn ? 'এই ট্রানজেকশন আইডি আগে ব্যবহার করা হয়েছে।' : 'This Transaction ID has already been used.')
            : (bn ? 'জমা দেওয়া যায়নি: ' : 'Could not submit: ') + err;
        }
      } catch (err) {
        fb.className = 'vip-feedback is-error';
        fb.textContent = err.message;
      } finally {
        submitting = false;
        btn.disabled = !selectedPlanId;
      }
    });
  }

  window.addEventListener('vip:updated', function (e) { renderState(e.detail); });
  window.addEventListener('languageChanged', function () {
    if (window.JPClubVIP) renderState(window.JPClubVIP.getState());
  });

  document.addEventListener('DOMContentLoaded', function () {
    bindCopyButtons();
    bindForm();
    var refund = document.getElementById('refund-request');
    if (refund) refund.addEventListener('submit', async function (event) {
      event.preventDefault();
      var feedback = document.getElementById('refund-feedback');
      var button = refund.querySelector('button');
      button.disabled = true;
      try {
        var result = await window.JPClubVIP.requestRefund(document.getElementById('refund-tx').value);
        if (result.status === 409) {
          feedback.textContent = isBn() ? 'পেমেন্ট পাওয়া যায়নি বা আগেই অনুরোধ করা হয়েছে।' : 'Payment not found or review already requested.';
        } else if (result.data.ok) {
          refund.reset();
          feedback.textContent = isBn() ? 'অনুরোধ জমা হয়েছে।' : 'Review requested.';
        } else throw new Error();
      } catch (_) {
        feedback.textContent = isBn() ? 'সাইন ইন করে আবার চেষ্টা করুন।' : 'Check your sign-in and try again.';
      } finally {
        button.disabled = false;
      }
    });
    if (window.JPClubVIP) renderState(window.JPClubVIP.getState());
  });
})();
