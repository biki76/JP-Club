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
  sb: SupabaseClient,
  userId: string,
  featureKey: "ai_tutor_daily" | "ai_pronunciation_daily" | "my_reading_photos_daily",
) {
  const { data: budget } = await sb.rpc("check_ai_monthly_budget");
  if (budget && budget.allowed === false) {
    return { allowed: false, status: 503, reason: "monthly_ai_cost_cap_reached", budget };
  }
  const { data: quota, error } = await sb.rpc("consume_daily_quota", {
    p_user_id: userId,
    p_feature_key: featureKey,
    p_amount: 1,
  });
  if (error || !quota?.allowed) {
    return {
      allowed: false,
      status: quota?.reason === "vip_required" ? 403 : 429,
      reason: quota?.reason || "quota_denied",
      quota,
    };
  }
  return { allowed: true, status: 200, quota, budget };
}
