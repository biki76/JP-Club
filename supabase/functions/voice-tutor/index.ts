// Supabase Edge Function: voice-tutor
// Keeps auth, bearer token, CORS. Adds fixed opener, post-check, memory,
// candidate JSON, interruption path, and TTS speech field.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const ALLOWED_ORIGINS_RAW = Deno.env.get("ALLOWED_ORIGINS") || "";
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW.split(",").map(function (s) { return s.trim(); }).filter(Boolean);

const FIXED_OPENER = "こんにちは、ムーンです。よろしくお願いします。お名前は何ですか。";

function corsHeaders(origin: string) {
  var allow = "*";
  if (ALLOWED_ORIGINS.length === 0) allow = "*";
  else if (origin && ALLOWED_ORIGINS.indexOf(origin) !== -1) allow = origin;
  else if (ALLOWED_ORIGINS.indexOf("*") !== -1) allow = "*";
  else allow = ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export function postCheckOpener(reply: string) {
  var OPENER = "こんにちは、ムーンです。よろしくお願いします。お名前は何ですか。";
  if (!reply || !String(reply).trim()) return OPENER;
  var t = String(reply).trim();
  if (/^きょうは/u.test(t)) {
    return "こんにちは、" + t.replace(/^きょうは、?\s*/u, "");
  }
  if (/^わたしは/u.test(t)) {
    var m = t.match(/^わたしは\s*([ぁ-んァ-ヶー]{1,10})(です|だ|って|といいます)/u);
    if (m && (m[1] === "ムーン" || m[1] === "むーん" || m[1] === "ムン")) return t;
    return OPENER;
  }
  t = t.replace(/(わたしは|ぼくは|あたしは)\s*([ぁ-んァ-ヶー]{1,10})\s*(です|だ|って|といいます)/gu, function (mm, lead, name, tail) {
    if (name === "ムーン" || name === "むーん" || name === "ムン") return mm;
    return lead + "ムーン" + tail;
  });
  return t;
}

export function buildInterruptionReply() {
  return "あ、すみません。どうぞ。";
}

export function buildNameAck(name: string) {
  var clean = String(name || "").trim().replace(/(さん|くん|ちゃん)$/u, "");
  if (!clean) return "はじめまして。よろしくお願いします。";
  return "はじめまして、" + clean + "さん。よろしくお願いします。";
}

export function parseCandidates(raw: string) {
  var fallback = [{ jp: "すみません、もう一度お願いします。", furigana: "すみません、もういちどおねがいします。", en: "Sorry, please say that again.", bn: "দুঃখিত, আবার বলুন।" }];
  if (!raw || typeof raw !== "string") return fallback;
  var s = raw.trim();
  s = s.replace(/^```[a-zA-Z]*\s*/u, "").replace(/\s*```$/u, "").trim();
  var start = s.indexOf("[");
  var end = s.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return fallback;
  try {
    var arr = JSON.parse(s.slice(start, end + 1));
    if (!Array.isArray(arr) || arr.length === 0) return fallback;
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var c = arr[i] || {};
      var jp = String(c.jp || "");
      if (!jp) continue;
      out.push({ jp: jp, furigana: String(c.furigana || ""), en: String(c.en || ""), bn: String(c.bn || "") });
    }
    return out.length ? out : fallback;
  } catch (e) {
    return fallback;
  }
}

export function prepareForSpeech(text: string) {
  var s = String(text == null ? "" : text);
  s = s.replace(/ムーン/g, "むーん");
  s = s.replace(/。{2,}/g, "。");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function buildSystemPrompt() {
  var lines = [];
  lines.push("You are Moon (ムーン), a warm, mature, intelligent Japanese teacher.");
  lines.push("Use natural spoken Japanese: です/ます by default; casual only if the learner uses casual first.");
  lines.push("Short sentences. Acknowledge what the learner said, then ask ONE natural follow-up question.");
  lines.push("Use natural reactions where they fit (えーと, うーん, そうですね, ああ, なるほど). No excessive praise, no childish phrasing.");
  lines.push("Answer the learner's latest message specifically. Never claim the learner's name as your own.");
  lines.push("When the learner gives their name, acknowledge it as theirs (e.g. はじめまして、ビキさん。).");
  lines.push("If there are no prior turns, reply EXACTLY with this and nothing else:");
  lines.push(FIXED_OPENER);
  lines.push("Return ONLY a JSON array of three candidates:");
  lines.push('[{"jp":"...","furigana":"...","en":"...","bn":"..."}]');
  lines.push("No prose outside the JSON.");
  return lines.join("\n");
}

function sanitizeTurns(turns) {
  var list = Array.isArray(turns) ? turns.slice(-8) : [];
  var cleaned = [];
  for (var i = 0; i < list.length; i++) {
    var t = list[i] || {};
    var role = t.role === "assistant" ? "assistant" : "user";
    var text = String(t.text || t.content || "").slice(0, 800);
    if (!text) continue;
    cleaned.push({ role: role, content: text });
  }
  return cleaned;
}

async function callModel(apiKey, messages) {
  var body = {
    model: "gpt-4o-mini",
    messages: messages,
    temperature: 0.7,
    max_tokens: 600
  };
  var res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", "authorization": "Bearer " + apiKey },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    var errText = "";
    try { errText = await res.text(); } catch (_e) { errText = ""; }
    throw new Error("model error " + res.status + " " + errText.slice(0, 200));
  }
  var data = await res.json();
  var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  return String(content || "");
}

serve(async function (req) {
  var origin = req.headers.get("origin") || "";
  var cors = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method not allowed" }), {
      status: 405, headers: Object.assign({ "content-type": "application/json" }, cors)
    });
  }

  try {
    var auth = req.headers.get("authorization") || "";
    if (!/^Bearer\s+\S+/i.test(auth)) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: Object.assign({ "content-type": "application/json" }, cors)
      });
    }

    var payload = {};
    try { payload = await req.json(); } catch (_e) { payload = {}; }

    var hasPrior = !!(payload && payload.history && Array.isArray(payload.history) && payload.history.length > 0);
    var userText = String((payload && (payload.text || payload.message)) || "").trim();
    var interrupted = payload && payload.interrupted === true;

    if (interrupted) {
      var ir = buildInterruptionReply();
      return new Response(JSON.stringify({
        reply: ir,
        candidates: parseCandidates(""),
        speech: prepareForSpeech(ir),
        turnId: crypto.randomUUID()
      }), { status: 200, headers: Object.assign({ "content-type": "application/json" }, cors) });
    }

    if (!hasPrior) {
      return new Response(JSON.stringify({
        reply: FIXED_OPENER,
        candidates: parseCandidates(""),
        speech: prepareForSpeech(FIXED_OPENER),
        turnId: crypto.randomUUID()
      }), { status: 200, headers: Object.assign({ "content-type": "application/json" }, cors) });
    }

    var apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) throw new Error("missing OPENAI_API_KEY");

    var priorMessages = sanitizeTurns(payload.history);
    var messages = [{ role: "system", content: buildSystemPrompt() }].concat(priorMessages);
    if (userText) messages.push({ role: "user", content: userText });

    var raw = await callModel(apiKey, messages);
    var candidates = parseCandidates(raw);

    var reply = "";
    try {
      var stripped = String(raw || "").trim();
      stripped = stripped.replace(/^```[a-zA-Z]*\s*/u, "").replace(/\s*```$/u, "").trim();
      var a = stripped.indexOf("[");
      var b = stripped.lastIndexOf("]");
      if (a !== -1 && b > a) {
        var arr2 = JSON.parse(stripped.slice(a, b + 1));
        if (Array.isArray(arr2) && arr2[0] && arr2[0].jp) reply = String(arr2[0].jp);
      }
    } catch (_e) { reply = ""; }
    if (!reply && candidates && candidates[0] && candidates[0].jp) reply = candidates[0].jp;

    reply = postCheckOpener(reply);

    return new Response(JSON.stringify({
      reply: reply,
      candidates: candidates,
      speech: prepareForSpeech(reply),
      turnId: crypto.randomUUID()
    }), { status: 200, headers: Object.assign({ "content-type": "application/json" }, cors) });

  } catch (err) {
    var msg = err && err.message ? err.message : "server error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: Object.assign({ "content-type": "application/json" }, cors)
    });
  }
});
