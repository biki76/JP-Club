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
    const { user, error: authErr } = await requireAuthenticatedUser(req, sb);
    if (!user) return jsonResponse({ ok: false, error: authErr || "unauthorized" }, 401);

    // Server-authoritative admin check (never trust client headers or localStorage)
    const { data: ent } = await sb
      .from("user_entitlements")
      .select("is_admin")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!ent?.is_admin) {
      return jsonResponse({ ok: false, error: "admin_forbidden" }, 403);
    }

    const url = new URL(req.url);
    const path = url.pathname.replace(/^.*\/admin-api/, "") || "/";

    // GET /payments?status=submitted|checking|active|rejected|all
    if (req.method === "GET" && path === "/payments") {
      const status = url.searchParams.get("status") || "all";
      let q = sb
        .from("payment_submissions")
        .select("id, user_id, plan_id, method, amount_bdt, amount_usd, tx_id, sender_number, status, admin_note, reviewed_by, reviewed_at, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (status !== "all") q = q.eq("status", status);
      const { data, error } = await q;
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      return jsonResponse({ ok: true, payments: data || [] });
    }

    // POST /payments/checking — mark payment as currently being verified
    if (req.method === "POST" && path === "/payments/checking") {
      const body = await req.json();
      const paymentId = String(body?.payment_id || "").trim();
      if (!paymentId) return jsonResponse({ ok: false, error: "missing_payment_id" }, 400);
      const { error } = await sb
        .from("payment_submissions")
        .update({ status: "checking", reviewed_by: user.id })
        .eq("id", paymentId)
        .eq("status", "submitted");
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      await sb.from("admin_audit_log").insert({
        admin_user_id: user.id,
        action: "mark_checking",
        payment_id: paymentId,
        details: {},
      });
      return jsonResponse({ ok: true, status: "checking" });
    }

    // POST /payments/approve — atomic approval + VIP duration stacking + audit log
    if (req.method === "POST" && path === "/payments/approve") {
      const body = await req.json();
      const paymentId = String(body?.payment_id || "").trim();
      const note = String(body?.note || "").trim().slice(0, 300);
      if (!paymentId) return jsonResponse({ ok: false, error: "missing_payment_id" }, 400);
      const { data, error } = await sb.rpc("approve_payment_and_grant_vip", {
        p_payment_id: paymentId,
        p_admin_user_id: user.id,
        p_note: note,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      if (!data?.ok) return jsonResponse(data, 400);
      return jsonResponse(data);
    }

    // POST /payments/reject — reject submission + write audit log
    if (req.method === "POST" && path === "/payments/reject") {
      const body = await req.json();
      const paymentId = String(body?.payment_id || "").trim();
      const note = String(body?.note || "Transaction could not be verified").trim().slice(0, 300);
      if (!paymentId) return jsonResponse({ ok: false, error: "missing_payment_id" }, 400);
      const { data: pay, error: uErr } = await sb
        .from("payment_submissions")
        .update({ status: "rejected", admin_note: note, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
        .eq("id", paymentId)
        .in("status", ["submitted", "checking"])
        .select("id, user_id, tx_id")
        .single();
      if (uErr || !pay) return jsonResponse({ ok: false, error: uErr?.message || "not_found_or_already_processed" }, 400);
      await sb.from("admin_audit_log").insert({
        admin_user_id: user.id,
        action: "reject_payment",
        target_user_id: pay.user_id,
        payment_id: pay.id,
        details: { tx_id: pay.tx_id, note },
      });
      return jsonResponse({ ok: true, status: "rejected", payment_id: pay.id });
    }

    // POST /vip/grant — manual VIP grant/extension with expiry stacking
    if (req.method === "POST" && path === "/vip/grant") {
      const body = await req.json();
      const targetUserId = String(body?.user_id || "").trim();
      const days = Math.max(1, Math.min(3650, Number(body?.days) || 30));
      const reason = String(body?.reason || "Manual admin grant").trim().slice(0, 300);
      if (!targetUserId) return jsonResponse({ ok: false, error: "missing_user_id" }, 400);

      const { data: cur } = await sb.from("user_entitlements").select("expires_at").eq("user_id", targetUserId).maybeSingle();
      const baseMs = Math.max(Date.now(), cur?.expires_at ? Date.parse(cur.expires_at) : 0);
      const newExpiry = new Date(baseMs + days * 86400000).toISOString();

      const { error } = await sb.from("user_entitlements").upsert({
        user_id: targetUserId,
        tier: "vip",
        starts_at: new Date().toISOString(),
        expires_at: newExpiry,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);

      await sb.from("admin_audit_log").insert({
        admin_user_id: user.id,
        action: "grant_vip",
        target_user_id: targetUserId,
        details: { days, expires_at: newExpiry, reason },
      });
      return jsonResponse({ ok: true, user_id: targetUserId, expires_at: newExpiry });
    }

    // POST /vip/revoke — revoke VIP immediately
    if (req.method === "POST" && path === "/vip/revoke") {
      const body = await req.json();
      const targetUserId = String(body?.user_id || "").trim();
      const reason = String(body?.reason || "Admin revoke").trim().slice(0, 300);
      if (!targetUserId) return jsonResponse({ ok: false, error: "missing_user_id" }, 400);

      const { error } = await sb.from("user_entitlements").upsert({
        user_id: targetUserId,
        tier: "free",
        expires_at: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);

      await sb.from("admin_audit_log").insert({
        admin_user_id: user.id,
        action: "revoke_vip",
        target_user_id: targetUserId,
        details: { reason },
      });
      return jsonResponse({ ok: true, user_id: targetUserId, tier: "free" });
    }

    // GET /audit-log — recent admin actions + active VIP summary
    if (req.method === "GET" && path === "/audit-log") {
      const [{ data: logs }, { data: vips }] = await Promise.all([
        sb.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(100),
        sb.from("user_entitlements").select("user_id, tier, expires_at, is_admin, updated_at").eq("tier", "vip").order("expires_at", { ascending: true }).limit(100),
      ]);
      return jsonResponse({ ok: true, audit_log: logs || [], active_vips: vips || [] });
    }

    return jsonResponse({ ok: false, error: "route_not_found" }, 404);
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "internal_error" }, 500);
  }
});
