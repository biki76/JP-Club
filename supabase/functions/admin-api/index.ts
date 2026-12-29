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
        .select("id, user_id, plan_id, method, amount_bdt, amount_usd, tx_id, sender_number, status, admin_note, reviewed_by, reviewed_at, created_at, refund_requested_at")
        .order(status === "refunds" ? "refund_requested_at" : "created_at", { ascending: false })
        .limit(100);
      if (status === "refunds") q = q.not("refund_requested_at", "is", null);
      else if (status !== "all") q = q.eq("status", status);
      const { data, error } = await q;
      if (error) return jsonResponse({ ok: false, error: error.message }, 400);
      return jsonResponse({ ok: true, payments: data || [] });
    }

    // POST /payments/checking — mark payment as currently being verified
    if (req.method === "POST" && path === "/payments/checking") {
      const body = await req.json();
      const paymentId = String(body?.payment_id || "").trim();
      if (!paymentId) return jsonResponse({ ok: false, error: "missing_payment_id" }, 400);
      const { data, error } = await sb.rpc("review_payment", {
        p_admin: user.id, p_payment: paymentId, p_status: "checking", p_note: "",
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse(data, data?.ok ? 200 : 409);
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
      const { data, error } = await sb.rpc("review_payment", {
        p_admin: user.id, p_payment: paymentId, p_status: "rejected", p_note: note,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse(data, data?.ok ? 200 : 409);
    }

    // POST /vip/grant — manual VIP grant/extension with expiry stacking
    if (req.method === "POST" && path === "/vip/grant") {
      const body = await req.json();
      const targetUserId = String(body?.user_id || "").trim();
      const days = Math.max(1, Math.min(3650, Number(body?.days) || 30));
      const reason = String(body?.reason || "Manual admin grant").trim().slice(0, 300);
      if (!targetUserId) return jsonResponse({ ok: false, error: "missing_user_id" }, 400);

      const { data, error } = await sb.rpc("change_vip", {
        p_admin: user.id, p_target: targetUserId, p_days: Math.floor(days), p_reason: reason,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse(data, data?.ok ? 200 : 409);
    }

    // POST /vip/revoke — revoke VIP immediately
    if (req.method === "POST" && path === "/vip/revoke") {
      const body = await req.json();
      const targetUserId = String(body?.user_id || "").trim();
      const reason = String(body?.reason || "Admin revoke").trim().slice(0, 300);
      if (!targetUserId) return jsonResponse({ ok: false, error: "missing_user_id" }, 400);

      const { data, error } = await sb.rpc("change_vip", {
        p_admin: user.id, p_target: targetUserId, p_days: 0, p_reason: reason,
      });
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse(data, data?.ok ? 200 : 409);
    }

    // GET /audit-log — recent admin actions + active VIP summary
    if (req.method === "GET" && path === "/audit-log") {
      const [{ data: logs }, { data: vips }] = await Promise.all([
        sb.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(100),
        sb.from("user_entitlements").select("user_id, tier, expires_at, is_admin, updated_at").eq("tier", "vip").gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: true }).limit(100),
      ]);
      return jsonResponse({ ok: true, audit_log: logs || [], active_vips: vips || [] });
    }

    return jsonResponse({ ok: false, error: "route_not_found" }, 404);
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "internal_error" }, 500);
  }
});
