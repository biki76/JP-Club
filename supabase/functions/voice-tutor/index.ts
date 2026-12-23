// Supabase Edge Function: voice-tutor (Phase 4 — JLPT N5-N1 Level Coach + Interruptible Speaking Partner)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const ALLOWED_ORIGINS_RAW = Deno.env.get("ALLOWED_ORIGINS") || "";
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean);

const LEVEL_RULES: Record<string, string> = {
  N5: "JLPT N5 beginner: use ONLY polite です/ます forms, ~800 basic vocabulary words, 1-2 short simple sentences, and include <ruby>Kanji<rt>reading</rt></ruby> for EVERY kanji.",
  N4: "JLPT N4 elementary: use everyday polite Japanese (て-form, たい, と思う, ことができる), 1-2 clear sentences, and include <ruby> furigana on all kanji.",
  N3: "JLPT N3 intermediate: natural conversational connectors (〜んだけど, 〜てみる, 〜ように), 1-2 natural sentences, include <ruby> on N4+ kanji.",
  N2: "JLPT N2 upper-intermediate/business: natural workplace/interview Japanese, appropriate keigo when in interviews, 1-2 concise sentences, <ruby> on N2+ kanji.",
  N1: "JLPT N1 advanced: natural nuanced native speech, crisp keigo or idiomatic phrasing suited to the scenario, 1-2 concise sentences, <ruby> only on rare kanji."
};

function corsHeaders(origin: string) {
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
  uiLang: string;
  interrupted: boolean;
  spokenPrefix: string;
}): string {
  const levelGuide = LEVEL_RULES[opts.jlptLevel] || LEVEL_RULES.N5;
  const modeGuide = opts.mode === "coach"
    ? "MODE = JLPT Level Coach: Teach the learner their target JLPT level interactively. Respond naturally to their input, gently recast any grammar/particle error in coachNoteEn & coachNoteBn (1 short line using Bengali SOV insight), and ask a follow-up question that nudges them to practice a level-appropriate pattern."
    : "MODE = Speaking Partner: Act as a warm, realistic Japanese conversation partner in the active scenario. Respond directly to what the learner actually said, never lecture, only add a 1-line coachNote when a real error occurs or they code-switched from English/Bengali, and always keep the dialogue flowing with ONE natural follow-up question.";

  const interruptNote = opts.interrupted
    ? `INTERRUPTION: The learner just interrupted you mid-sentence (you had only spoken: "${opts.spokenPrefix.slice(0, 120)}"). Drop what you were about to say and respond naturally and immediately to their new input.`
    : "";

  return [
    "You are Moon (ムーン), a warm, intelligent Japanese tutor and speaking partner for Bengali and international learners.",
    `SCENARIO: ${opts.topic || "Part-time interview"}`,
    `LEVEL RULE: ${levelGuide}`,
    modeGuide,
    interruptNote,
    "CODE-SWITCH RESCUE: If the learner mixes English or Bengali words into Japanese, understand their intent seamlessly, model the natural Japanese phrasing in your reply, and continue the conversation.",
    "Never claim the learner's name as your own. Keep Japanese reply to 1-2 short, speakable lines separated by \\n.",
    "Return ONLY valid JSON with this exact schema (no markdown fences, no extra prose):",
    '{"reply":"plain Japanese (1-2 lines separated by \\n)","replyRuby":"same Japanese using <ruby>漢字<rt>かんじ</rt></ruby> tags","en":"natural English translation","bn":"natural Bengali translation","coachNoteEn":"optional 1-line grammar/vocab tip or empty string","coachNoteBn":"optional 1-line Bengali tip or empty string","candidates":[{"jp":"suggested learner reply 1","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 2","en":"English","bn":"Bengali"},{"jp":"suggested learner reply 3","en":"English","bn":"Bengali"}]}'
  ].filter(Boolean).join("\n");
}

function sanitizeHistory(turns: unknown) {
  const list = Array.isArray(turns) ? turns.slice(-10) : [];
  const out: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const role = t.role === "assistant" ? "assistant" : "user";
    const content = String(t.text || t.content || "").trim().slice(0, 800);
    if (content) out.push({ role, content });
  }
  return out;
}

function parseModelJson(raw: string) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```[a-zA-Z]*\s*/u, "")
    .replace(/\s*```$/u, "")
    .trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try {
    const obj = JSON.parse(cleaned.slice(s, e + 1));
    if (!obj || typeof obj !== "object" || !obj.reply) return null;
    const cands = Array.isArray(obj.candidates)
      ? obj.candidates
          .filter((c: unknown) => c && typeof c === "object" && (c as Record<string, unknown>).jp)
          .slice(0, 3)
          .map((c: Record<string, unknown>) => ({
            jp: String(c.jp || ""),
            en: String(c.en || ""),
            bn: String(c.bn || "")
          }))
      : [];
    return {
      reply: String(obj.reply),
      replyRuby: String(obj.replyRuby || obj.reply),
      en: String(obj.en || ""),
      bn: String(obj.bn || ""),
      coachNoteEn: String(obj.coachNoteEn || ""),
      coachNoteBn: String(obj.coachNoteBn || ""),
      candidates: cands
    };
  } catch (_) {
    return null;
  }
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json", ...cors }
    });
  }

  try {
    const auth = req.headers.get("authorization") || "";
    const apiKeyHdr = req.headers.get("apikey") || "";
    if (!/^Bearer\s+\S+/i.test(auth) && !apiKeyHdr) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json", ...cors }
      });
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
    const uiLang = payload.uiLang === "bn" ? "bn" : "en";

    if (interrupted && !userText) {
      const ack = "あ、すみません。\nどうぞ話してください。";
      return new Response(JSON.stringify({
        reply: ack,
        replyRuby: "あ、すみません。\nどうぞ<ruby>話<rt>はな</rt></ruby>してください。",
        en: "Oh, excuse me. Please go ahead.",
        bn: "ওহ, দুঃখিত। দয়া করে বলুন।",
        coachNoteEn: "",
        coachNoteBn: "",
        candidates: [],
        speech: prepareForSpeech(ack),
        turnId: crypto.randomUUID()
      }), { status: 200, headers: { "content-type": "application/json", ...cors } });
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!openaiKey) throw new Error("missing OPENAI_API_KEY");

    const prior = sanitizeHistory(payload.history);
    const systemPrompt = buildSystemPrompt({ jlptLevel, mode, topic, uiLang, interrupted, spokenPrefix });
    const messages = [{ role: "system", content: systemPrompt }, ...prior];
    if (userText && (!prior.length || prior[prior.length - 1].content !== userText)) {
      messages.push({ role: "user", content: userText });
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": `Bearer ${openaiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        temperature: 0.7,
        max_tokens: 550,
        response_format: { type: "json_object" }
      })
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`model error ${res.status} ${errBody.slice(0, 160)}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || "";
    const parsed = parseModelJson(content);
    if (!parsed) throw new Error("invalid model json");

    return new Response(JSON.stringify({
      ...parsed,
      speech: prepareForSpeech(parsed.reply),
      turnId: crypto.randomUUID()
    }), { status: 200, headers: { "content-type": "application/json", ...cors } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "server error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { "content-type": "application/json", ...cors }
    });
  }
});
