import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-jpclub-device-id",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
}

export function getServiceClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

export async function requireAuthenticatedUser(req: Request, sb: SupabaseClient) {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return { user: null, error: "missing_authorization_token" };
  }
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) {
    return { user: null, error: "invalid_or_expired_token" };
  }
  return { user: data.user, error: null };
}

export async function checkAiBudgetAndQuota(
  req: Request,
  route: "ai-tutor" | "voice-tutor" | "voice-transcribe" | "voice-speak",
  verifiedUserId?: string,
): Promise<Response | null> {
  const sb = getServiceClient();
  const userId = verifiedUserId ?? (await requireAuthenticatedUser(req, sb)).user?.id;
  if (!userId) return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  const { data, error } = await sb.rpc("reserve_ai_request", { p_user_id: userId, p_route: route });
  if (error || !data) return jsonResponse({ ok: false, error: "quota_unavailable" }, 503);
  if (data.allowed === true) return null;
  const status = data.reason === "vip_required" ? 403 : data.reason === "daily_limit_reached" ? 429 : 503;
  return jsonResponse({ ok: false, error: data.reason || "quota_denied" }, status);
}
