// supabase/functions/voice-speak/index.ts
// Commit 2 — Free Natural Japanese Neural TTS via existing Cloudflare Workers AI (@cf/myshell-ai/melotts)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const ALLOWED_ORIGINS_RAW = Deno.env.get("ALLOWED_ORIGINS") || "";
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean);

function corsHeaders(origin: string): Record<string, string> {
  let allow = "*";
  if (ALLOWED_ORIGINS.length > 0) {
    if (origin && ALLOWED_ORIGINS.includes(origin)) allow = origin;
    else if (!ALLOWED_ORIGINS.includes("*")) allow = ALLOWED_ORIGINS[0];
  }
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function jsonResponse(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...cors }
  });
}

function cleanSpeechText(raw: string): string {
  return String(raw || "")
    .replace(/ムーン/g, "むーん")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") {
    return jsonResponse({ error: { code: "METHOD_NOT_ALLOWED", message: "Only POST is supported" } }, 405, cors);
  }

  try {
    const auth = req.headers.get("authorization") || "";
    const apiKeyHdr = req.headers.get("apikey") || "";
    if (!/^Bearer\s+\S+/i.test(auth) && !apiKeyHdr) {
      return jsonResponse({ error: { code: "UNAUTHORIZED", message: "Missing authorization or apikey header" } }, 401, cors);
    }

    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const text = cleanSpeechText(String(body.text || ""));
    if (!text) {
      return jsonResponse({ error: { code: "BAD_REQUEST", message: "No text provided" } }, 400, cors);
    }

    const acct = Deno.env.get("CF_ACCOUNT_ID") || "";
    const tok = Deno.env.get("CF_API_TOKEN") || "";
    if (!acct || !tok) {
      return jsonResponse({ error: { code: "CONFIG_ERROR", message: "CF_ACCOUNT_ID / CF_API_TOKEN missing" } }, 500, cors);
    }

    const url = `https://api.cloudflare.com/client/v4/accounts/${acct}/ai/run/@cf/myshell-ai/melotts`;
    let lastErr = "";
    for (const lang of ["jp", "ja"]) {
      const r = await fetch(url, {
        method: "POST",
        headers: {
          "authorization": `Bearer ${tok}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ prompt: text, lang })
      });
      const raw = await r.text();
      if (r.ok) {
        try {
          const parsed = JSON.parse(raw);
          const audio = parsed?.result?.audio;
          if (audio) {
            return jsonResponse({
              audio,
              mime: "audio/mpeg",
              provider: "cloudflare:melotts"
            }, 200, cors);
          }
          lastErr = "empty audio payload";
        } catch (_) {
          lastErr = "invalid JSON from melotts";
        }
      } else {
        lastErr = `HTTP ${r.status}: ${raw.slice(0, 180)}`;
      }
    }

    return jsonResponse({ error: { code: "TTS_UPSTREAM_ERROR", message: lastErr } }, 502, cors);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "server error";
    return jsonResponse({ error: { code: "INTERNAL_ERROR", message: msg } }, 500, cors);
  }
});
