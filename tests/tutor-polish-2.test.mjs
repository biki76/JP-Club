import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function loadTutorVoice() {
  const src = fs.readFileSync(path.join(repoRoot, 'js/tutor-voice.js'), 'utf8');
  const noop = () => {};
  const fakeEl = () => ({
    setAttribute: noop, getAttribute: () => null, appendChild: noop,
    addEventListener: noop, style: {}, options: [], textContent: '', innerHTML: '',
    scrollTop: 0, scrollHeight: 0,
    classList: { add: noop, remove: noop, toggle: noop }
  });
  const windowObj = {
    addEventListener: noop, speechSynthesis: null,
    localStorage: { getItem: () => null, setItem: noop },
    TutorVoice: null, prepareForSpeech: null
  };
  const documentObj = {
    readyState: 'complete', addEventListener: noop,
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    createElement: fakeEl,
    createDocumentFragment: () => ({ appendChild: noop }),
    body: fakeEl()
  };
  const navigatorObj = { mediaDevices: null };
  const fetchMock = async () => ({ ok: true, json: async () => ({}) });
  const fn = new Function(
    'window', 'document', 'navigator', 'localStorage', 'setTimeout', 'clearTimeout', 'fetch', 'SpeechSynthesisUtterance',
    src + '\nreturn { prepareForSpeech: window.prepareForSpeech, TutorVoice: window.TutorVoice };'
  );
  return fn(windowObj, documentObj, navigatorObj, windowObj.localStorage, () => 0, noop, fetchMock, function () {});
}

function extractServerFunctions() {
  const src = fs.readFileSync(path.join(repoRoot, 'supabase/functions/voice-tutor/index.ts'), 'utf8');

  function extractFn(name) {
    const re = new RegExp('export\\s+function\\s+' + name + '\\s*\\(');
    const m = re.exec(src);
    if (!m) throw new Error('function not found: ' + name);
    const start = m.index;
    let i = src.indexOf('{', start);
    let depth = 0;
    for (; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') { depth--; if (depth === 0) { i++; break; } }
    }
    let body = src.slice(start, i);
    body = body
      .replace(/^export\s+/, '')
      .replace(/:\s*string\b/g, '')
      .replace(/:\s*number\b/g, '')
      .replace(/:\s*boolean\b/g, '')
      .replace(/:\s*any\b/g, '')
      .replace(/:\s*void\b/g, '');
    return body;
  }

  const names = ['postCheckOpener', 'buildInterruptionReply', 'buildNameAck', 'parseCandidates'];
  const parts = names.map(extractFn).join('\n');
  const factory = new Function(parts + '\nreturn { ' + names.join(', ') + ' };');
  return factory();
}

const server = extractServerFunctions();
const client = loadTutorVoice();

test('opener post-check replaces きょうは with こんにちは、', () => {
  const out = server.postCheckOpener('きょうはいい天気ですね。');
  assert.ok(out.startsWith('こんにちは、'));
  assert.ok(!out.startsWith('きょうは'));
});

test('new session keeps fixed opener', () => {
  const out = server.postCheckOpener('');
  assert.equal(out, 'こんにちは、ムーンです。よろしくお願いします。お名前は何ですか。');
});

test('non-ムーン self-introduction is corrected', () => {
  const out = server.postCheckOpener('わたしはビキです。');
  assert.ok(out.includes('ムーン'));
  assert.ok(!out.includes('わたしはビキ'));
});

test('name input produces an acknowledgement, not an echo', () => {
  const out = server.buildNameAck('ビキ');
  assert.ok(out.includes('ビキ'));
  assert.ok(out.includes('さん'));
  assert.ok(!out.includes('ムーンさん'));
});

test('prepareForSpeech expands ムーン, keeps fillers, does not change its input', () => {
  const input = 'ムーンです。えーと、そうですね。';
  const out = client.prepareForSpeech(input);
  assert.notEqual(out, input);
  assert.ok(out.includes('むーん'));
  assert.ok(out.includes('えーと'));
  assert.equal(input, 'ムーンです。えーと、そうですね。');
});

test('interruption returns short acknowledgement', () => {
  const out = server.buildInterruptionReply();
  assert.ok(out === 'あ、すみません。どうぞ。' || out === 'はい、どうぞ。');
});

test('candidate parser: valid JSON', () => {
  const out = server.parseCandidates('[{"jp":"テスト","furigana":"てすと","en":"test","bn":"পরীক্ষা"}]');
  assert.equal(out.length, 1);
  assert.equal(out[0].jp, 'テスト');
});

test('candidate parser: fenced JSON', () => {
  const out = server.parseCandidates('```json\n[{"jp":"a","furigana":"b","en":"c","bn":"d"}]\n```');
  assert.equal(out.length, 1);
  assert.equal(out[0].jp, 'a');
});

test('candidate parser: invalid JSON falls back', () => {
  const out = server.parseCandidates('not json at all');
  assert.ok(Array.isArray(out));
  assert.ok(out.length >= 1);
  assert.ok(out[0].jp);
});
