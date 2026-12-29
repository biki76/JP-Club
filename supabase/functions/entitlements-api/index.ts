import {
  CORS_HEADERS,
  getServiceClient,
  jsonResponse,
  requireAuthenticatedUser,
} from "../_shared/entitlements.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const sb = getServiceClient();
    const url = new URL(req.url);
    const path = url.pathname.replace(/^.*\/entitlements-api/, "") || "/";

    // Public read-only config for Upgrade page before sign-in
    if (req.method === "GET" && path === "/config") {
      const [{ data: plans, error: plansError }, { data: limits }] = await Promise.all([
        sb.from("vip_plans_config").select("*").eq("is_active", true).order("sort_order", { ascending: true }),
        sb.from("vip_limits_config").select("config_key, free_value, vip_value, unit, meta"),
      ]);
      if (plansError) return jsonResponse({ ok: false, error: "plans_unavailable" }, 503);
      const limitsMap: Record<string, unknown> = {};
      (limits || []).forEach((r) => { limitsMap[r.config_key] = r; });
      return jsonResponse({ ok: true, plans: plans || [], limits: limitsMap });
    }

    // PayPal Webhook (optional auto-activation when PAYPAL_WEBHOOK_ID & credentials are configured)
    if (req.method === "POST" && path === "/payments/paypal-webhook") {
      const webhookSecret = Deno.env.get("PAYPAL_WEBHOOK_SECRET");
      const provided = req.headers.get("x-jpclub-paypal-secret") || "";
      if (!webhookSecret || provided !== webhookSecret) {
        return jsonResponse({ ok: false, error: "unauthorized_webhook" }, 401);
      }
      const body = await req.json();
      const { user_id, plan_id, tx_id, amount_usd } = body || {};
      if (!user_id || !plan_id || !tx_id) {
        return jsonResponse({ ok: false, error: "missing_webhook_fields" }, 400);
      }
      const { data: plan } = await sb.from("vip_plans_config").select("*").eq("plan_id", plan_id).single();
      if (!plan) return jsonResponse({ ok: false, error: "invalid_plan" }, 400);

      const cleanTx = String(tx_id).trim().toUpperCase();
      const { data: inserted, error: insErr } = await sb
        .from("payment_submissions")
        .insert({
          user_id,
          plan_id,
          method: "paypal",
          amount_bdt: plan.price_bdt,
          amount_usd: Number(amount_usd) || Number(plan.price_usd),
          tx_id: cleanTx,
          sender_number: "paypal_auto",
          status: "submitted",
        })
        .select("id")
        .single();
      let paymentId = inserted?.id;
      if (insErr) {
        if (insErr.code !== "23505") return jsonResponse({ ok: false, error: insErr.message }, 400);
        const { data: prior, error } = await sb.from("payment_submissions")
          .select("id, status").eq("tx_id", cleanTx).eq("user_id", user_id).eq("plan_id", plan_id)
          .eq("method", "paypal").eq("sender_number", "paypal_auto")
          .eq("amount_usd", Number(amount_usd) || Number(plan.price_usd)).maybeSingle();
        if (error) return jsonResponse({ ok: false, error: "lookup_failed" }, 503);
        if (!prior || prior.status === "rejected") return jsonResponse({ ok: false, error: "duplicate_tx_id" }, 409);
        if (prior.status === "active") return jsonResponse({ ok: true, activated: true });
        paymentId = prior.id;
      }
      const { data: approved, error: appErr } = await sb.rpc("approve_payment_and_grant_vip", {
        p_payment_id: paymentId,
        p_admin_user_id: user_id,
        p_note: "PayPal auto-activation",
      });
      if (appErr) return jsonResponse({ ok: false, error: appErr.message }, 500);
      if (!approved?.ok && approved?.error !== "already_active") {
        return jsonResponse({ ok: false, error: approved?.error || "approval_failed" }, 500);
      }
      return jsonResponse({ ok: true, activated: true, result: approved });
    }

    // All remaining endpoints require a valid Supabase JWT
    const { user, error: authErr } = await requireAuthenticatedUser(req, sb);
    if (!user) {
      return jsonResponse({ ok: false, error: authErr || "unauthorized" }, 401);
    }

    // GET /status — server-authoritative entitlement, expiry, 7d reminder, limits remaining, devices, plans
    if (req.method === "GET" && (path === "/status" || path === "/")) {
      const todayDhaka = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
      const [entRes, devRes, usageRes, limitsRes, plansRes, payRes] = await Promise.all([
        sb.from("user_entitlements").select("tier, starts_at, expires_at, is_admin").eq("user_id", user.id).maybeSingle(),
        sb.from("user_devices").select("id, device_id, device_label, last_seen_at, created_at").eq("user_id", user.id).order("last_seen_at", { ascending: false }),
        sb.from("daily_usage_counters").select("feature_key, used_count").eq("user_id", user.id).eq("usage_date", todayDhaka),
        sb.from("vip_limits_config").select("config_key, free_value, vip_value, unit, meta"),
        sb.from("vip_plans_config").select("*").eq("is_active", true).order("sort_order", { ascending: true }),
        sb.from("payment_submissions").select("id, plan_id, method, amount_bdt, tx_id, status, admin_note, created_at, reviewed_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
      ]);

      if ([entRes, devRes, usageRes, limitsRes, plansRes, payRes].some((r) => r.error)) {
        return jsonResponse({ ok: false, error: "status_unavailable" }, 503);
      }
      const ent = entRes.data;
      const nowMs = Date.now();
      const expMs = ent?.expires_at ? Date.parse(ent.expires_at) : 0;
      const isVip = Boolean(ent && ent.tier === "vip" && expMs > nowMs);
      const daysLeft = isVip ? Math.max(0, Math.ceil((expMs - nowMs) / 86400000)) : 0;
      const expiryReminder7d = isVip && daysLeft <= 7;

      const usedMap: Record<string, number> = {};
      (usageRes.data || []).forEach((u) => { usedMap[u.feature_key] = u.used_count; });

      const quotas: Record<string, { used: number; limit: number; remaining: number; unit: string; meta: unknown }> = {};
      let paymentChannels: Record<string, unknown> = {};
      (limitsRes.data || []).forEach((row) => {
        if (row.config_key === "payment_channels") {
          paymentChannels = (row.meta || {}) as Record<string, unknown>;
          return;
        }
        const lim = Number(isVip ? row.vip_value : row.free_value);
        const used = usedMap[row.config_key] || 0;
        quotas[row.config_key] = {
          used,
          limit: lim,
          remaining: lim < 0 ? -1 : Math.max(0, lim - used),
          unit: row.unit,
          meta: row.meta,
        };
      });

      return jsonResponse({
        ok: true,
        server_time: new Date().toISOString(),
        user: { id: user.id, email: user.email || "" },
        entitlement: {
          tier: isVip ? "vip" : "free",
          is_vip: isVip,
          is_admin: Boolean(ent?.is_admin),
          starts_at: ent?.starts_at || null,
          expires_at: isVip ? ent?.expires_at : null,
          days_left: daysLeft,
          expiry_reminder_7d: expiryReminder7d,
        },
        quotas,
        devices: devRes.data || [],
        plans: plansRes.data || [],
        payment_channels: paymentChannels,
        payments: payRes.data || [],
      });
    }

    // POST /quota/consume — atomic server-side daily quota deduction
    if (req.method === "POST" && path === "/quota/consume") {
      const body = await req.json();
      const featureKey = String(body?.feature_key || "").trim();
      const amount = Math.max(1, Math.min(50, Number(body?.amount) || 1));
      if (!featureKey) return jsonResponse({ ok: false, error: "missing_feature_key" }, 400);

      const { data, error } = await sb.rpc("consume_daily_quota", {
        p_user_id: user.id,
        p_feature_key: featureKey,
        p_amount: amount,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      if (!data?.allowed) {
        const status = data?.reason === "vip_required" ? 403 : 429;
        return jsonResponse({ ok: false, ...data }, status);
      }
      return jsonResponse({ ok: true, ...data });
    }

    // POST /devices/register — register current browser/device (max 2 enforced server-side)
    if (req.method === "POST" && path === "/devices/register") {
      const body = await req.json();
      const deviceId = String(body?.device_id || req.headers.get("x-jpclub-device-id") || "").trim().slice(0, 128);
      const deviceLabel = String(body?.device_label || "Browser").trim().slice(0, 80);
      if (!deviceId || deviceId.length < 8) {
        return jsonResponse({ ok: false, error: "invalid_device_id" }, 400);
      }
      const { data, error } = await sb.rpc("register_user_device", {
        p_user_id: user.id,
        p_device_id: deviceId,
        p_device_label: deviceLabel,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      if (!data?.ok) return jsonResponse(data, 409);
      return jsonResponse(data);
    }

    // DELETE /devices/:device_id — user self-service device removal
    if (req.method === "DELETE" && path.startsWith("/devices/")) {
      const targetId = decodeURIComponent(path.replace("/devices/", "")).trim();
      if (!targetId) return jsonResponse({ ok: false, error: "missing_device_id" }, 400);
      const { error } = await sb
        .from("user_devices")
        .delete()
        .eq("user_id", user.id)
        .eq("device_id", targetId);
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      return jsonResponse({ ok: true, removed: targetId });
    }

    if (req.method === "POST" && path === "/payments/refund-request") {
      const body = await req.json();
      const txId = String(body?.tx_id || "").trim().toUpperCase();
      if (!txId) return jsonResponse({ ok: false, error: "missing_tx_id" }, 400);
      const { data, error } = await sb.from("payment_submissions")
        .update({ refund_requested_at: new Date().toISOString() })
        .eq("user_id", user.id).eq("tx_id", txId).is("refund_requested_at", null)
        .select("id").maybeSingle();
      if (error) return jsonResponse({ ok: false, error: "request_failed" }, 503);
      if (!data) return jsonResponse({ ok: false, error: "not_found_or_requested" }, 409);
      return jsonResponse({ ok: true });
    }

    // POST /payments/submit — bKash / Nagad manual submission with unique tx_id
    if (req.method === "POST" && path === "/payments/submit") {
      const body = await req.json();
      const planId = String(body?.plan_id || "").trim();
      const method = String(body?.method || "").trim().toLowerCase();
      const txId = String(body?.tx_id || "").trim().toUpperCase();
      const senderNumber = String(body?.sender_number || "").trim().slice(0, 32);

      if (!["bkash", "rocket"].includes(method)) {
        return jsonResponse({ ok: false, error: "invalid_payment_method" }, 400);
      }
      if (txId.length < 6 || txId.length > 64 || !/^[A-Z0-9_-]+$/.test(txId)) {
        return jsonResponse({ ok: false, error: "invalid_tx_id_format" }, 400);
      }

      const { data: plan, error: pErr } = await sb
        .from("vip_plans_config")
        .select("*")
        .eq("plan_id", planId)
        .eq("is_active", true)
        .single();
      if (pErr || !plan) {
        return jsonResponse({ ok: false, error: "invalid_plan_id" }, 400);
      }

      const { data: created, error: insErr } = await sb
        .from("payment_submissions")
        .insert({
          user_id: user.id,
          plan_id: plan.plan_id,
          method,
          amount_bdt: plan.price_bdt,
          amount_usd: plan.price_usd,
          tx_id: txId,
          sender_number: senderNumber,
          status: "submitted",
        })
        .select("id, plan_id, method, amount_bdt, tx_id, status, created_at")
        .single();

      if (insErr) {
        if (insErr.code === "23505") {
          return jsonResponse({ ok: false, error: "tx_id_already_used" }, 409);
        }
        return jsonResponse({ ok: false, error: insErr.message }, 400);
      }

      return jsonResponse({ ok: true, payment: created }, 201);
    }

    // GET /vip-content?slug=... — server-gated private VIP content + expiring offline pack TTL
    if (req.method === "GET" && path === "/vip-content") {
      const slug = (url.searchParams.get("slug") || "").trim();
      const deviceId = (req.headers.get("x-jpclub-device-id") || "").trim();
      if (!slug) return jsonResponse({ ok: false, error: "missing_slug" }, 400);

      const { data: item, error: itemErr } = await sb
        .from("vip_content_items")
        .select("slug, category, jlpt_level, min_tier, storage_path, payload, updated_at")
        .eq("slug", slug)
        .maybeSingle();

      if (itemErr || !item) return jsonResponse({ ok: false, error: "not_found" }, 404);

      if (item.min_tier === "vip") {
        const { data: ent } = await sb
          .from("user_entitlements")
          .select("tier, expires_at")
          .eq("user_id", user.id)
          .maybeSingle();
        const expMs = ent?.expires_at ? Date.parse(ent.expires_at) : 0;
        if (!ent || ent.tier !== "vip" || expMs <= Date.now()) {
          return jsonResponse({ ok: false, error: "vip_required", upgrade_url: "upgrade.html" }, 403);
        }
        if (deviceId.length < 8 || deviceId.length > 128) {
          return jsonResponse({ ok: false, error: "invalid_device_id" }, 400);
        }
        const { data: devReg, error: registrationError } = await sb.rpc("register_user_device", {
          p_user_id: user.id,
          p_device_id: deviceId,
          p_device_label: "Browser",
        });
        if (registrationError || !devReg) return jsonResponse({ ok: false, error: "registration_failed" }, 503);
        if (devReg.ok !== true) {
          return jsonResponse({ ok: false, error: "device_limit_reached", max_devices: devReg?.max_devices || 2 }, 409);
        }
        const { data: ttlCfg } = await sb
          .from("vip_limits_config")
          .select("vip_value")
          .eq("config_key", "vip_offline_pack_ttl_days")
          .maybeSingle();
        const configuredDays = Number(ttlCfg?.vip_value);
        const ttlDays = configuredDays > 0 ? configuredDays : 14;
        const offlineExpMs = Math.min(expMs, Date.now() + ttlDays * 86400000);
        let signedUrl: string | null = null;
        if (item.storage_path) {
          const { data: signed } = await sb.storage.from("vip-content").createSignedUrl(item.storage_path, 300);
          signedUrl = signed?.signedUrl || null;
        }
        return jsonResponse({
          ok: true,
          slug: item.slug,
          category: item.category,
          jlpt_level: item.jlpt_level,
          payload: item.payload,
          signed_url: signedUrl,
          offline_expires_at: new Date(offlineExpMs).toISOString(),
        });
      }

      return jsonResponse({
        ok: true,
        slug: item.slug,
        category: item.category,
        jlpt_level: item.jlpt_level,
        payload: item.payload,
        signed_url: null,
        offline_expires_at: null,
      });
    }

    return jsonResponse({ ok: false, error: "route_not_found" }, 404);
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "internal_error" }, 500);
  }
});
