import { checkAiBudgetAndQuota } from "../_shared/entitlements.ts";
// supabase/functions/voice-speak/index.ts
// Free Natural Japanese TTS (Replaces deprecated Cloudflare MeloTTS)
// 1. Optional GEMINI_API_KEY (free Google AI Studio key -> Gemini TTS)
// 2. Zero-key Japanese MP3 TTS (chunked <= 180 chars) for instant $0 <audio> + lip-sync playback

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
    .slice(0, 260);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pcm16ToWav(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.length, true);
  const wav = new Uint8Array(44 + pcm.length);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcm, 44);
  return wav;
}

async function synthesizeGeminiTts(apiKey: string, text: string, tone: string): Promise<{ audio: string; mime: string; provider: string } | null> {
  const styleMap: Record<string, string> = {
    polite_manager: "Speak politely, clearly, and warmly as a Japanese shop manager:",
    patient_teacher: "Speak gently, clearly, and encouragingly as a Japanese language teacher:",
    lively_friend: "Speak cheerfully and naturally as a friendly Japanese peer:",
    friendly_clerk: "Speak brightly and politely as a Japanese cafe clerk:"
  };
  const prompt = `${styleMap[tone] || "Speak naturally and warmly in Japanese:"}\n${text}`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } } }
      }
    })
  });
  if (!res.ok) return null;
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!part?.data) return null;
  const mime = String(part.mimeType || "audio/L16;rate=24000");
  if (mime.includes("L16") || mime.includes("pcm")) {
    const bin = atob(part.data);
    const pcm = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) pcm[i] = bin.charCodeAt(i);
    return { audio: bytesToBase64(pcm16ToWav(pcm, 24000)), mime: "audio/wav", provider: "gemini:tts" };
  }
  return { audio: String(part.data), mime, provider: "gemini:tts" };
}

function splitForGoogleTts(text: string): string[] {
  if (text.length <= 170) return [text];
  const parts = text.split(/(?<=[。！？、])/);
  const out: string[] = [];
  let buf = "";
  for (const p of parts) {
    if ((buf + p).length > 170 && buf) {
      out.push(buf);
      buf = p;
    } else {
      buf += p;
    }
  }
  if (buf) out.push(buf);
  return out;
}

async function synthesizeGoogleMp3(text: string): Promise<{ audio: string; mime: string; provider: string }> {
  const segs = splitForGoogleTts(text);
  const buffers: Uint8Array[] = [];
  let totalLen = 0;

  for (const seg of segs) {
    const q = encodeURIComponent(seg.trim());
    if (!q) continue;
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=ja&client=gtx&q=${q}`;
    const res = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
        "referer": "https://translate.google.com/"
      }
    });
    if (!res.ok) {
      throw new Error(`google-tts HTTP ${res.status}`);
    }
    const arr = new Uint8Array(await res.arrayBuffer());
    if (arr.length > 100) {
      buffers.push(arr);
      totalLen += arr.length;
    }
  }

  if (totalLen === 0) throw new Error("empty MP3 buffer");
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    merged.set(b, offset);
    offset += b.length;
  }
  return { audio: bytesToBase64(merged), mime: "audio/mpeg", provider: "google-tts:ja" };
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
    const tone = String(body.tone || "warm_conversational");
    if (!text) {
      return jsonResponse({ error: { code: "BAD_REQUEST", message: "No text provided" } }, 400, cors);
    }

    const denial = await checkAiBudgetAndQuota(req, "voice-speak");
    if (denial) return denial;
    const geminiKey = Deno.env.get("GEMINI_API_KEY") || "";
    if (geminiKey) {
      const gem = await synthesizeGeminiTts(geminiKey, text, tone).catch(() => null);
      if (gem) return jsonResponse(gem, 200, cors);
    }

    const mp3 = await synthesizeGoogleMp3(text);
    return jsonResponse(mp3, 200, cors);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "TTS error";
    return jsonResponse({ error: { code: "TTS_UPSTREAM_ERROR", message: msg } }, 502, cors);
  }
});
