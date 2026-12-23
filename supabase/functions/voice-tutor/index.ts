// supabase/functions/voice-tutor/index.ts
// Moon Live Voice Partner & JLPT N5-N1 Coach
// Active Groq models (qwen/qwen3.8-27b -> openai/gpt-oss-120b -> openai/gpt-oss-20b) + Cloudflare AI + optional OpenAI fallback.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const ALLOWED_ORIGINS_RAW = Deno.env.get("ALLOWED_ORIGINS") || "";
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean);

const GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b"
];

const LEVEL_RULES: Record<string, string> = {
  N5: "JLPT N5 beginner: use ONLY polite です/ます forms, ~800 basic vocabulary words, 1-2 short simple sentences, and include <ruby>Kanji<rt>reading</rt></ruby> for EVERY kanji.",
  N4: "JLPT N4 elementary: use everyday polite Japanese (て-form, たい, と思う, ことができる), 1-2 clear sentences, and include <ruby> furigana on all kanji.",
  N3: "JLPT N3 intermediate: natural conversational connectors (〜んだけど, 〜てみる, 〜ように), 1-2 natural sentences, include <ruby> on N4+ kanji.",
  N2: "JLPT N2 upper-intermediate/business: natural workplace/interview Japanese, appropriate keigo in interviews, 1-2 concise sentences, <ruby> on N2+ kanji.",
  N1: "JLPT N1 advanced: natural nuanced native speech, crisp keigo or idiomatic phrasing suited to the scenario, 1-2 concise sentences, <ruby> only on rare kanji."
};

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ParsedTurn {
  reply: string;
  replyRuby: string;
  en: string;
  bn: string;
  coachNoteEn: string;
  coachNoteBn: string;
  candidates: Array<{ jp: string; en: string; bn: string }>;
}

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

function prepareForSpeech(text: string): string {
  return String(text || "")
    .replace(/ムーン/g, "むーん")
    .replace(/\n+/g, "。")
    .replace(/。{2,}/g, "。")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSystemPrompt(opts: {
  jlptLevel: string;
  mode: string;
  topic: string;
  interrupted: boolean;
  spokenPrefix: string;
}): string {
  const levelGuide = LEVEL_RULES[opts.jlptLevel] || LEVEL_RULES.N5;
  const modeGuide = opts.mode === "coach"
    ? "MODE = JLPT Level Coach: Teach the learner their target JLPT level interactively. Respond naturally to their input, gently recast any grammar/particle error in coachNoteEn & coachNoteBn (1 short line using Bengali SOV insight), and ask a follow-up question that practices a level-appropriate pattern."
    : "MODE = Speaking Partner: Act as a warm, realistic Japanese conversation partner in the active scenario. Respond directly to what the learner actually said, never lecture, only add a 1-line coachNote when a real error occurs or they code-switched from English/Bengali, and always end with ONE natural follow-up question.";

  const interruptNote = opts.interrupted
    ? `INTERRUPTION: The learner just interrupted you mid-sentence (you had only spoken: "${opts.spokenPrefix.slice(0, 120)}"). Drop your previous sentence and respond naturally and immediately to their new input.`
    : "";

  return [
    "You are Moon (ムーン), a warm, intelligent Japanese tutor and speaking partner for Bengali and international learners.",
    `SCENARIO: ${opts.topic || "Part-time interview"}`,
    `LEVEL RULE: ${levelGuide}`,
    modeGuide,
    interruptNote,
    "CODE-SWITCH RESCUE: If the learner mixes English or Bengali words into Japanese, understand their intent seamlessly, model the natural Japanese phrasing in your reply, and continue the conversation.",
    "Never claim the learner's name as your own. Keep Japanese reply to 1-2 short, speakable lines separated by \\n.",
    "Return ONLY valid JSON matching this exact object schema (no markdown fences, no extra prose):",
    '{"reply":"plain Japanese (1-2 lines separated by \\n)","replyRuby":"same Japanese using <ruby>漢字<rt>かんじ</rt></ruby> tags","en":"natural English translation","bn":"natural Bengali translation","coachNoteEn":"optional 1-line grammar/vocab tip or empty string","coachNoteBn":"optional 1-line Bengali tip or empty string","candidates":[{"jp":"suggested learner reply 1","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 2","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 3","en":"English","bn":"Bengali"}]}'
  ].filter(Boolean).join("\n");
}

function sanitizeHistory(turns: unknown): ChatMessage[] {
  const list = Array.isArray(turns) ? turns.slice(-10) : [];
  const out: ChatMessage[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const role = t.role === "assistant" ? "assistant" : "user";
    const content = String(t.text || t.content || "").trim().slice(0, 800);
    if (content) out.push({ role, content });
  }
  return out;
}

function parseModelJson(raw: string): ParsedTurn | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^```[a-zA-Z]*\s*/u, "")
    .replace(/\s*```$/u, "")
    .trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try {
    const obj = JSON.parse(cleaned.slice(s, e + 1)) as Record<string, unknown>;
    if (!obj || typeof obj !== "object" || !obj.reply) return null;
    const rawCands = Array.isArray(obj.candidates) ? obj.candidates : [];
    const candidates = rawCands
      .filter((c): c is Record<string, unknown> => !!c && typeof c === "object" && Boolean((c as Record<string, unknown>).jp))
      .slice(0, 3)
      .map((c) => ({
        jp: String(c.jp || ""),
        en: String(c.en || ""),
        bn: String(c.bn || "")
      }));
    return {
      reply: String(obj.reply),
      replyRuby: String(obj.replyRuby || obj.reply),
      en: String(obj.en || ""),
      bn: String(obj.bn || ""),
      coachNoteEn: String(obj.coachNoteEn || ""),
      coachNoteBn: String(obj.coachNoteBn || ""),
      candidates
    };
  } catch (_) {
    return null;
  }
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  useJsonMode: boolean
): Promise<string> {
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: 0.6,
    max_tokens: 1024
  };
  if (useJsonMode) payload.response_format = { type: "json_object" };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "authorization": `Bearer ${apiKey}` },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`${model} HTTP ${res.status}: ${errBody.slice(0, 180)}`);
  }
  const data = await res.json();
  return String(data?.choices?.[0]?.message?.content || "");
}

async function callCloudflareAI(
  accountId: string,
  apiToken: string,
  messages: ChatMessage[]
): Promise<string> {
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "authorization": `Bearer ${apiToken}` },
    body: JSON.stringify({ messages, max_tokens: 700, temperature: 0.6 })
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`cloudflare HTTP ${res.status}: ${errBody.slice(0, 180)}`);
  }
  const data = await res.json();
  const out = data?.result?.response;
  return typeof out === "string" ? out : JSON.stringify(out || "");
}

async function generateTurn(messages: ChatMessage[]): Promise<{ parsed: ParsedTurn; provider: string }> {
  const groqKey = Deno.env.get("GROQ_API_KEY") || "";
  const openaiKey = Deno.env.get("OPENAI_API_KEY") || "";
  const cfId = Deno.env.get("CF_ACCOUNT_ID") || "";
  const cfToken = Deno.env.get("CF_API_TOKEN") || "";

  const errors: string[] = [];

  if (groqKey) {
    const groqUrl = "https://api.groq.com/openai/v1/chat/completions";
    for (const model of GROQ_MODELS) {
      for (const jsonMode of [true, false]) {
        try {
          const raw = await callOpenAICompatible(groqUrl, groqKey, model, messages, jsonMode);
          const parsed = parseModelJson(raw);
          if (parsed) return { parsed, provider: `groq:${model}` };
          errors.push(`groq:${model}(json=${jsonMode}) invalid JSON`);
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
    }
  }

  if (cfId && cfToken) {
    try {
      const raw = await callCloudflareAI(cfId, cfToken, messages);
      const parsed = parseModelJson(raw);
      if (parsed) return { parsed, provider: "cloudflare:llama-3.3-70b" };
      errors.push("cloudflare invalid JSON");
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (openaiKey) {
    try {
      const raw = await callOpenAICompatible(
        "https://api.openai.com/v1/chat/completions",
        openaiKey,
        "gpt-4o-mini",
        messages,
        true
      );
      const parsed = parseModelJson(raw);
      if (parsed) return { parsed, provider: "openai:gpt-4o-mini" };
      errors.push("openai invalid JSON");
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (!groqKey && !(cfId && cfToken) && !openaiKey) {
    throw new Error("no LLM secret configured (GROQ_API_KEY / CF_API_TOKEN / OPENAI_API_KEY)");
  }
  throw new Error(errors.join(" | ").slice(0, 400));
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

    const payload = await req.json().catch(() => ({})) as Record<string, unknown>;
    const userText = String(payload.text || payload.message || "").trim();
    const interrupted = payload.interrupted === true;
    const spokenPrefix = String(payload.spokenPrefix || "").trim();
    const jlptLevel = ["N5", "N4", "N3", "N2", "N1"].includes(String(payload.jlptLevel))
      ? String(payload.jlptLevel)
      : "N5";
    const mode = payload.mode === "coach" ? "coach" : "partner";
    const topic = String(payload.topic || "Part-time interview").slice(0, 80);

    if (interrupted && !userText) {
      const ack = "あ、すみません。\nどうぞ話してください。";
      return jsonResponse({
        reply: ack,
        replyRuby: "あ、すみません。\nどうぞ<ruby>話<rt>はな</rt></ruby>してください。",
        en: "Oh, excuse me. Please go ahead.",
        bn: "ওহ, দুঃখিত। দয়া করে বলুন।",
        coachNoteEn: "",
        coachNoteBn: "",
        candidates: [],
        speech: prepareForSpeech(ack),
        turnId: crypto.randomUUID()
      }, 200, cors);
    }

    const prior = sanitizeHistory(payload.history);
    const systemPrompt = buildSystemPrompt({ jlptLevel, mode, topic, interrupted, spokenPrefix });
    const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...prior];
    if (userText && (!prior.length || prior[prior.length - 1].content !== userText)) {
      messages.push({ role: "user", content: userText });
    }

    const { parsed, provider } = await generateTurn(messages);

    return jsonResponse({
      ...parsed,
      provider,
      speech: prepareForSpeech(parsed.reply),
      turnId: crypto.randomUUID()
    }, 200, cors);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "server error";
    return jsonResponse({ error: { code: "INTERNAL_ERROR", message: msg } }, 500, cors);
  }
});
