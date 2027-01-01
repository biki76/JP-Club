import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 4A IP Cleanup & Gold-Standard Sample Tests...');

// 1. Deleted scraper script
assert.equal(fs.existsSync(path.resolve('scrape_japanivasha_n3.py')), false, 'scrape_japanivasha_n3.py must be deleted');
console.log('  PASS: scrape_japanivasha_n3.py removed');

// 2. minna-001/grammar.json cleaned
const grammar = read('data/lessons/minna-001/grammar.json');
assert.equal(grammar.includes('ミラー'), false, 'minna-001/grammar.json still contains ミラー');
assert.equal(grammar.includes('Miller'), false, 'minna-001/grammar.json still contains Miller');
assert.ok(grammar.includes('ラヒム'), 'minna-001/grammar.json should contain original character ラヒム');
console.log('  PASS: data/lessons/minna-001/grammar.json cleaned');

// 3. Gold-standard Kanji sample
const kanji = JSON.parse(read('data/gold-samples/kanji-n4-sample.json'));
assert.equal(kanji.review_status, 'needs human review');
assert.ok(Array.isArray(kanji.kanji) && kanji.kanji.length === 5, 'Expected 5 gold kanji entries');
for (const k of kanji.kanji) {
  assert.ok(k.char && k.en && k.bn && k.mnem_en && k.mnem_bn && k.strokes > 0, `Incomplete kanji entry: ${k.id}`);
}
console.log('  PASS: data/gold-samples/kanji-n4-sample.json (5 N4 kanji with BN/EN mnemonics)');

// 4. Gold-standard Shadowing sample
const sh = JSON.parse(read('data/gold-samples/shadowing-ssw-sample.json'));
assert.equal(sh.review_status, 'needs human review');
assert.ok(Array.isArray(sh.dialogues) && sh.dialogues.length === 1);
assert.ok(sh.dialogues[0].lines.length >= 6, 'Expected >= 6 dialogue lines');
for (const l of sh.dialogues[0].lines) {
  assert.ok(l.role && l.ja && l.furigana && l.en && l.bn, `Incomplete line in shadowing sample`);
}
console.log('  PASS: data/gold-samples/shadowing-ssw-sample.json (6-turn bilingual SSW clinic dialogue)');

// 5. Gold-standard JLPT N3 Original Practice Mock sample
const mock = JSON.parse(read('data/gold-samples/jlpt-n3-mock-sample.json'));
assert.equal(mock.review_status, 'needs human review');
assert.equal(mock.original_practice_mock, true);
assert.ok(mock.label_en.includes('Original Practice Mock'), 'Mock label must state Original Practice Mock');
assert.ok(Array.isArray(mock.questions) && mock.questions.length === 5, 'Expected 5 original N3 questions');
for (const q of mock.questions) {
  assert.ok(q.prompt && Array.isArray(q.options) && q.options.length === 4, `Invalid options in Q${q.num}`);
  assert.ok(q.answer >= 0 && q.answer < 4, `Invalid answer index in Q${q.num}`);
  assert.ok(q.explanation && q.explanation.includes('বাংলা:'), `Missing bilingual explanation in Q${q.num}`);
}
console.log('  PASS: data/gold-samples/jlpt-n3-mock-sample.json (5 original N3 questions)');

// 6. License doc & minimum service worker version
assert.ok(read('ASSETS_LICENSES.md').includes('Phase 4 Gold-Standard Samples'), 'ASSETS_LICENSES.md missing Phase 4 entry');
const version = read('sw.js').match(/^const VERSION\s*=\s*'v([1-9][0-9]*)';$/m);
assert.ok(version, 'sw.js must declare VERSION in the form v<number>');
assert.ok(Number(version[1]) >= 149, `sw.js VERSION must be at least v149, got v${version[1]}`);
console.log('  PASS: ASSETS_LICENSES.md & sw.js minimum version v149 verified');

console.log('All Phase 4A tests passed.');
