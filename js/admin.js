/* Phase 1 — Server-Gated Admin Panel Controller (zero-build IIFE) */
(function () {
  'use strict';

  var currentFilter = 'submitted';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getAdminBase() {
    var cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.url) return null;
    return cfg.url.replace(/\/+$/, '') + '/functions/v1/admin-api';
  }

  async function getToken() {
    var client = window.__sb || (window.CloudSync && window.CloudSync.client);
    if (!client || !client.auth) return null;
    var res = await client.auth.getSession();
    return (res && res.data && res.data.session && res.data.session.access_token) || null;
  }

  async function adminFetch(route, opts) {
    var base = getAdminBase();
    var token = await getToken();
    if (!base || !token) return { status: 401, data: { ok: false, error: 'not_signed_in' } };
    var o = opts || {};
    var resp = await fetch(base + route, {
      method: o.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: o.body ? JSON.stringify(o.body) : undefined
    });
    var data = await resp.json().catch(function () { return { ok: false, error: 'invalid_json' }; });
    return { status: resp.status, data: data };
  }

  var paymentRequest = 0;
  async function loadPayments() {
    var request = ++paymentRequest;
    var box = document.getElementById('admin-payments-list');
    if (!box) return;
    box.innerHTML = '<p class="vip-lead">Loading…</p>';
    var res = await adminFetch('/payments?status=' + encodeURIComponent(currentFilter))
      .catch(function (err) { return { status: 0, data: { error: err.message } }; });
    if (request !== paymentRequest) return;
    if (res.status !== 200 || !res.data.ok) {
      box.innerHTML = '<p class="vip-feedback is-error">Error: ' + esc(res.data.error) + '</p>';
      return;
    }
    var list = res.data.payments || [];
    if (!list.length) {
      box.innerHTML = '<p class="vip-lead">No submissions in this filter.</p>';
      return;
    }
    box.innerHTML = list.map(function (p) {
      var cls = p.status === 'active' ? 'vip-pill--active' : (p.status === 'checking' ? 'vip-pill--checking' : (p.status === 'rejected' ? 'vip-pill--rejected' : ''));
      var actionable = p.status === 'submitted' || p.status === 'checking';
      return '<div class="vip-row">' +
        '<div>' +
          '<strong>' + esc(p.method.toUpperCase()) + ' · ৳' + esc(p.amount_bdt) + ' · ' + esc(p.plan_id) + '</strong> ' +
          '<span class="vip-pill ' + cls + '">' + esc(p.status.toUpperCase()) + '</span>' +
          '<div class="vip-status-bar__sub">TxID: ' + esc(p.tx_id) + ' · Sender: ' + esc(p.sender_number) + ' · User: ' + esc(p.user_id) + '</div>' +
          (p.refund_requested_at ? '<div>Refund requested: ' + esc(new Date(p.refund_requested_at).toLocaleString()) + '</div>' : '') +
          '<div class="vip-status-bar__sub">Submitted: ' + esc(new Date(p.created_at).toLocaleString()) + (p.admin_note ? ' · Note: ' + esc(p.admin_note) : '') + '</div>' +
        '</div>' +
        (actionable
          ? '<div class="vip-admin-actions">' +
              (p.status === 'submitted' ? '<button type="button" class="vip-copy-btn" data-act="checking" data-id="' + esc(p.id) + '">Mark Checking</button>' : '') +
              '<button type="button" class="btn btn--primary" style="min-height:var(--touch-min)" data-act="approve" data-id="' + esc(p.id) + '">Approve</button>' +
              '<button type="button" class="vip-copy-btn" data-act="reject" data-id="' + esc(p.id) + '">Reject</button>' +
            '</div>'
          : '') +
      '</div>';
    }).join('');

    box.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var act = btn.getAttribute('data-act');
        var id = btn.getAttribute('data-id');
        var note = act === 'reject' ? (window.prompt('Rejection reason:') || 'Transaction not matched') : '';
        btn.disabled = true;
        await adminFetch('/payments/' + act, { method: 'POST', body: { payment_id: id, note: note } });
        await loadPayments();
        await loadAudit();
      });
    });
  }

  async function loadAudit() {
    var vBox = document.getElementById('admin-vips-list');
    var aBox = document.getElementById('admin-audit-list');
    var res = await adminFetch('/audit-log');
    if (res.status !== 200 || !res.data.ok) return;
    if (vBox) {
      var vips = res.data.active_vips || [];
      vBox.innerHTML = vips.length ? vips.map(function (v) {
        return '<div class="vip-row"><div><strong>' + esc(v.user_id) + '</strong><div class="vip-status-bar__sub">Expires: ' + esc(v.expires_at ? new Date(v.expires_at).toLocaleString() : 'N/A') + '</div></div><span class="vip-pill vip-pill--active">VIP</span></div>';
      }).join('') : '<p class="vip-lead">No active VIP users.</p>';
    }
    if (aBox) {
      var logs = res.data.audit_log || [];
      aBox.innerHTML = logs.length ? logs.map(function (l) {
        return '<div class="vip-row"><div><strong>' + esc(l.action) + '</strong> · Target: ' + esc(l.target_user_id || '-') +
          '<div class="vip-status-bar__sub">' + esc(new Date(l.created_at).toLocaleString()) + ' · ' + esc(JSON.stringify(l.details || {})) + '</div></div></div>';
      }).join('') : '<p class="vip-lead">No audit events yet.</p>';
    }
  }

  async function initAdmin(st) {
    var statusEl = document.getElementById('admin-auth-status');
    var ws = document.getElementById('admin-workspace');
    if (!st.loaded) {
      paymentRequest++;
      if (ws) ws.hidden = true;
      return;
    }
    if (!st.signedIn || !st.entitlement.is_admin) {
      if (statusEl) {
        statusEl.className = 'vip-feedback is-error';
        statusEl.textContent = st.lastError || 'Admin access denied. Sign in with an authorized admin account.';
      }
      if (ws) ws.hidden = true;
      return;
    }
    if (statusEl) {
      statusEl.className = 'vip-feedback';
      statusEl.textContent = 'Admin verified on server.';
    }
    if (ws) ws.hidden = false;
    await loadPayments();
    await loadAudit();
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-filter');
        loadPayments();
      });
    });

    var grantForm = document.getElementById('admin-grant-form');
    var fb = document.getElementById('admin-grant-feedback');
    if (grantForm) {
      grantForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var uid = document.getElementById('admin-uid').value.trim();
        var days = Number(document.getElementById('admin-days').value) || 30;
        var reason = document.getElementById('admin-reason').value.trim();
        var res = await adminFetch('/vip/grant', { method: 'POST', body: { user_id: uid, days: days, reason: reason } });
        fb.className = res.data.ok ? 'vip-feedback' : 'vip-feedback is-error';
        fb.textContent = res.data.ok ? ('VIP granted until ' + res.data.expires_at) : ('Error: ' + res.data.error);
        await loadAudit();
      });
    }

    var revokeBtn = document.getElementById('admin-revoke-btn');
    if (revokeBtn) {
      revokeBtn.addEventListener('click', async function () {
        var uid = document.getElementById('admin-uid').value.trim();
        var reason = document.getElementById('admin-reason').value.trim() || 'Admin revoke';
        if (!uid) return;
        var res = await adminFetch('/vip/revoke', { method: 'POST', body: { user_id: uid, reason: reason } });
        fb.className = res.data.ok ? 'vip-feedback' : 'vip-feedback is-error';
        fb.textContent = res.data.ok ? 'VIP revoked.' : ('Error: ' + res.data.error);
        await loadAudit();
      });
    }
  });

  window.addEventListener('vip:updated', function (e) { initAdmin(e.detail); });
})();
