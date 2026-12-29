import { checkAiBudgetAndQuota } from "../_shared/entitlements.ts";
// supabase/functions/voice-tutor/index.ts
// Commit 2 — Versatile JLPT N5-N1 Grammar Tutor + Situation-Wise Tone/Temperature + Deep Pattern Breakdown
// Free tier: Groq (qwen/qwen3.8-27b -> openai/gpt-oss-120b -> openai/gpt-oss-20b) + Cloudflare Workers AI fallback.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const ALLOWED_ORIGINS_RAW = Deno.env.get("ALLOWED_ORIGINS") || "";
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean);

const GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b"
];

const LEVEL_RULES: Record<string, string> = {
  N5: "JLPT N5 (Full N5 Grammar — NOT just です/ます!): Actively use varied core N5 structures naturally across turns (particles は/が/を/に/で/へ/から/まで/と/も, い/な adjectives, 〜たい, 〜ている, 〜てください, 〜てもいい, 〜ませんか/ましょう, 〜から, past & negative forms, basic plain-form awareness in casual topics). Keep sentences crisp (1-2 lines) and add <ruby>Kanji<rt>reading</rt></ruby> on EVERY kanji.",
  N4: "JLPT N4 (Full N4 Grammar): Naturally weave potential form (〜られる/える), 〜てみる, 〜と思う, 〜ことがある, 〜なければならない, 〜ながら, 〜そうだ, 〜つもり, and plain/casual forms when chatting with a friend. Add <ruby> furigana on all kanji.",
  N3: "JLPT N3 (Full N3 Grammar): Use natural spoken Japanese including 〜んだけど, 〜てしまう/ちゃう, 〜ようにする, 〜ことにする, 〜はず, passive/causative, and natural discourse fillers (なるほど, そういえば). Add <ruby> on N4+ kanji.",
  N2: "JLPT N2 (Upper-Intermediate & Workplace): Use natural business/interview keigo or nuanced spoken connectors (〜わけだ, 〜にとって, 〜にもかかわらず, 〜つつある, 〜かねない) suited to the scenario. Add <ruby> on N2+ kanji.",
  N1: "JLPT N1 (Advanced Native Nuance): Use authentic native phrasing, register-appropriate honorifics or idiomatic expressions (〜ざるを得ない, 〜ものの, 〜を余儀なくされる, 〜なり), concise 1-2 lines, <ruby> only on rare kanji."
};

const TONE_RULES: Record<string, string> = {
  polite_manager: "Speak like a realistic, warm Japanese shop manager conducting a part-time job interview (clear, encouraging, authentic workplace register).",
  patient_teacher: "Speak like an insightful, warm Japanese sensei who weaves level-target grammar into natural dialogue and explains nuances deeply in the patterns array.",
  warm_conversational: "Speak like an intelligent, relaxed Japanese friend or tutor — natural spoken contractions and plain forms are welcome when matching the learner's register.",
  friendly_clear: "Speak warmly and clearly as a welcoming Japanese conversation partner meeting someone new.",
  lively_friend: "Speak enthusiastically and naturally about hobbies; casual spoken tone is welcome if appropriate to the learner's level.",
  friendly_clerk: "Speak like a polite, upbeat Japanese cafe or restaurant staff member using authentic service expressions.",
  helpful_clerk: "Speak like a friendly neighborhood shop or station helper in Japan.",
  gentle_chat: "Speak in a calm, pleasant everyday conversational rhythm."
};

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GrammarPattern {
  pattern: string;
  level: string;
  formation: string;
  en: string;
  bn: string;
  example: string;
}

interface ParsedTurn {
  reply: string;
  replyRuby: string;
  en: string;
  bn: string;
  coachNoteEn: string;
  coachNoteBn: string;
  patterns: GrammarPattern[];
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
  tone: string;
  interrupted: boolean;
  spokenPrefix: string;
}): string {
  const levelGuide = LEVEL_RULES[opts.jlptLevel] || LEVEL_RULES.N5;
  const toneGuide = TONE_RULES[opts.tone] || TONE_RULES.warm_conversational;
  const modeGuide = opts.mode === "coach"
    ? "MODE = JLPT Grammar Coach: Respond naturally to what the learner said while deliberately modeling 1-2 rich grammar patterns from their target JLPT level. Gently recast any error in coachNoteEn/coachNoteBn, and give a thorough, practical explanation of EVERY key grammar pattern you used inside the `patterns` array (including Bengali SOV intuition)."
    : "MODE = Speaking Partner: Keep the conversation flowing naturally and intelligently. Match the situation's register (do not artificially lock into です/ます when casual or varied grammar fits better). Populate `patterns` with 1-2 notable grammar points actually used in your reply so the learner can inspect them deeply on tap.";

  const interruptNote = opts.interrupted
    ? `INTERRUPTION: The learner interrupted you mid-sentence (you had only spoken: "${opts.spokenPrefix.slice(0, 120)}"). Drop your unfinished thought and respond immediately to their new input.`
    : "";

  return [
    "You are Moon (ムーン), a versatile, deeply knowledgeable Japanese tutor and speaking partner for Bengali and international learners.",
    `SCENARIO: ${opts.topic || "Part-time interview"}`,
    `DELIVERY TONE: ${toneGuide}`,
    `LEVEL GRAMMAR SPEC (${opts.jlptLevel}): ${levelGuide}`,
    modeGuide,
    interruptNote,
    "CODE-SWITCH RESCUE: If the learner asks a question in English/Bengali or mixes words into Japanese, answer intelligently, model the natural Japanese equivalent, and explain the grammar deeply in `patterns`.",
    "Never claim the learner's name as your own. Keep spoken Japanese reply concise (1-2 natural sentences separated by \\n).",
    "Return ONLY valid JSON matching this exact object schema (no markdown fences, no extra prose):",
    '{"reply":"plain Japanese (1-2 sentences separated by \\n)","replyRuby":"same Japanese using <ruby>漢字<rt>かんじ</rt></ruby> tags","en":"natural English translation","bn":"natural Bengali translation","coachNoteEn":"optional 1-line recast/nuance tip or empty string","coachNoteBn":"optional 1-line Bengali tip or empty string","patterns":[{"pattern":"exact grammar pattern used","level":"N5","formation":"clear structural formula","en":"in-depth explanation of meaning, register, and nuance","bn":"deep Bengali explanation comparing with Bengali sentence structure","example":"another short natural Japanese example"}],"candidates":[{"jp":"suggested learner reply 1","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 2","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 3","en":"English","bn":"Bengali"}]}'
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

function parseModelJson(raw: string, fallbackLevel: string): ParsedTurn | null {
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

    const rawPats = Array.isArray(obj.patterns) ? obj.patterns : [];
    const patterns: GrammarPattern[] = rawPats
      .filter((p): p is Record<string, unknown> => !!p && typeof p === "object" && Boolean((p as Record<string, unknown>).pattern))
      .slice(0, 3)
      .map((p) => ({
        pattern: String(p.pattern || ""),
        level: String(p.level || fallbackLevel),
        formation: String(p.formation || ""),
        en: String(p.en || ""),
        bn: String(p.bn || ""),
        example: String(p.example || "")
      }));

    return {
      reply: String(obj.reply),
      replyRuby: String(obj.replyRuby || obj.reply),
      en: String(obj.en || ""),
      bn: String(obj.bn || ""),
      coachNoteEn: String(obj.coachNoteEn || ""),
      coachNoteBn: String(obj.coachNoteBn || ""),
      patterns,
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
  temperature: number,
  useJsonMode: boolean
): Promise<string> {
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature,
    max_tokens: 1200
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
  messages: ChatMessage[],
  temperature: number
): Promise<string> {
  const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "authorization": `Bearer ${apiToken}` },
    body: JSON.stringify({ messages, max_tokens: 900, temperature })
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`cloudflare HTTP ${res.status}: ${errBody.slice(0, 180)}`);
  }
  const data = await res.json();
  const out = data?.result?.response;
  return typeof out === "string" ? out : JSON.stringify(out || "");
}

async function generateTurn(
  messages: ChatMessage[],
  temperature: number,
  jlptLevel: string
): Promise<{ parsed: ParsedTurn; provider: string }> {
  const groqKey = Deno.env.get("GROQ_API_KEY") || "";
  const cfId = Deno.env.get("CF_ACCOUNT_ID") || "";
  const cfToken = Deno.env.get("CF_API_TOKEN") || "";
  const openaiKey = Deno.env.get("OPENAI_API_KEY") || "";
  const errors: string[] = [];

  if (groqKey) {
    const groqUrl = "https://api.groq.com/openai/v1/chat/completions";
    for (const model of GROQ_MODELS) {
      for (const jsonMode of [true, false]) {
        try {
          const raw = await callOpenAICompatible(groqUrl, groqKey, model, messages, temperature, jsonMode);
          const parsed = parseModelJson(raw, jlptLevel);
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
      const raw = await callCloudflareAI(cfId, cfToken, messages, temperature);
      const parsed = parseModelJson(raw, jlptLevel);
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
        temperature,
        true
      );
      const parsed = parseModelJson(raw, jlptLevel);
      if (parsed) return { parsed, provider: "openai:gpt-4o-mini" };
      errors.push("openai invalid JSON");
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  throw new Error(errors.join(" | ").slice(0, 400) || "no LLM secret configured");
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
    const tone = String(payload.tone || "warm_conversational").slice(0, 40);
    const rawTemp = Number(payload.temperature);
    const temperature = Number.isFinite(rawTemp) ? Math.max(0.2, Math.min(0.95, rawTemp)) : 0.6;

    const prior = sanitizeHistory(payload.history);
    const systemPrompt = buildSystemPrompt({ jlptLevel, mode, topic, tone, interrupted, spokenPrefix });
    const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...prior];
    if (userText && (!prior.length || prior[prior.length - 1].content !== userText)) {
      messages.push({ role: "user", content: userText });
    }

    const denial = await checkAiBudgetAndQuota(req, "voice-tutor");
    if (denial) return denial;
    const { parsed, provider } = await generateTurn(messages, temperature, jlptLevel);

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
