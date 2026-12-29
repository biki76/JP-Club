import { checkAiBudgetAndQuota } from "../_shared/entitlements.ts";
// supabase/functions/voice-transcribe/index.ts
// Commit 2 + 3 Shared Free OpenAI Whisper STT Edge Function
// Primary: Groq whisper-large-v3-turbo (free tier) | Backup: Cloudflare @cf/openai/whisper-large-v3-turbo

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

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function transcribeViaGroq(
  apiKey: string,
  audioBytes: Uint8Array,
  filename: string,
  mimeType: string,
  language: string,
  prompt: string
): Promise<{ text: string; provider: string }> {
  const models = ["whisper-large-v3-turbo", "whisper-large-v3"];
  const errors: string[] = [];

  for (const model of models) {
    const fd = new FormData();
    const blob = new Blob([audioBytes.slice()], { type: mimeType || "audio/webm" });
    fd.append("file", blob, filename || "speech.webm");
    fd.append("model", model);
    if (language) fd.append("language", language);
    fd.append("temperature", "0");
    if (prompt) fd.append("prompt", prompt.slice(0, 200));

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { "authorization": `Bearer ${apiKey}` },
      body: fd
    });

    if (res.ok) {
      const data = await res.json();
      return { text: String(data?.text || "").trim(), provider: `groq:${model}` };
    }
    const errText = await res.text().catch(() => "");
    errors.push(`${model} HTTP ${res.status}: ${errText.slice(0, 140)}`);
  }

  throw new Error(errors.join(" | "));
}

async function transcribeViaCloudflare(
  accountId: string,
  apiToken: string,
  audioBytes: Uint8Array,
  language: string,
  prompt: string
): Promise<{ text: string; provider: string }> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/openai/whisper-large-v3-turbo`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "authorization": `Bearer ${apiToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      audio: bytesToBase64(audioBytes),
      language: language || "ja",
      initial_prompt: prompt ? prompt.slice(0, 200) : undefined
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`cf-whisper HTTP ${res.status}: ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  return { text: String(data?.result?.text || "").trim(), provider: "cloudflare:whisper-large-v3-turbo" };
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

    let audioBytes: Uint8Array | null = null;
    let filename = "speech.webm";
    let mimeType = "audio/webm";
    let language = "ja";
    let prompt = "";

    const ct = (req.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return jsonResponse({ error: { code: "BAD_REQUEST", message: "Missing audio file field" } }, 400, cors);
      }
      if (file.size > 6 * 1024 * 1024) {
        return jsonResponse({ error: { code: "PAYLOAD_TOO_LARGE", message: "Audio exceeds 6MB limit" } }, 413, cors);
      }
      audioBytes = new Uint8Array(await file.arrayBuffer());
      filename = file.name || "speech.webm";
      mimeType = file.type || "audio/webm";
      language = String(form.get("language") || "ja").slice(0, 10);
      prompt = String(form.get("prompt") || "").slice(0, 200);
    } else {
      const body = await req.json().catch(() => ({})) as Record<string, unknown>;
      const b64 = String(body.audioBase64 || "").trim();
      if (!b64) {
        return jsonResponse({ error: { code: "BAD_REQUEST", message: "Missing audioBase64" } }, 400, cors);
      }
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      audioBytes = bytes;
      mimeType = String(body.mimeType || "audio/webm");
      filename = String(body.filename || "speech.webm");
      language = String(body.language || "ja").slice(0, 10);
      prompt = String(body.prompt || "").slice(0, 200);
    }

    const denial = await checkAiBudgetAndQuota(req, "voice-transcribe");
    if (denial) return denial;
    const groqKey = Deno.env.get("GROQ_API_KEY") || "";
    const cfId = Deno.env.get("CF_ACCOUNT_ID") || "";
    const cfToken = Deno.env.get("CF_API_TOKEN") || "";
    const errs: string[] = [];

    if (groqKey) {
      try {
        const res = await transcribeViaGroq(groqKey, audioBytes, filename, mimeType, language, prompt);
        return jsonResponse(res, 200, cors);
      } catch (e) {
        errs.push(e instanceof Error ? e.message : String(e));
      }
    }

    if (cfId && cfToken) {
      try {
        const res = await transcribeViaCloudflare(cfId, cfToken, audioBytes, language, prompt);
        return jsonResponse(res, 200, cors);
      } catch (e) {
        errs.push(e instanceof Error ? e.message : String(e));
      }
    }

    return jsonResponse({
      error: { code: "STT_UNAVAILABLE", message: errs.join(" | ") || "No Whisper secret configured" }
    }, 502, cors);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "server error";
    return jsonResponse({ error: { code: "INTERNAL_ERROR", message: msg } }, 500, cors);
  }
});
