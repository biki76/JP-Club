import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 3A Localization & RTL Tests...');

const locales = ['vi', 'zh', 'id', 'ko', 'fil', 'ne', 'hi', 'ur'];
const maps = {};
const union = new Set();

for (const code of locales) {
  const data = JSON.parse(read(`content/i18n/${code}.json`));
  assert.ok(data && data.strings && typeof data.strings === 'object', `${code}.json missing strings map`);
  maps[code] = data.strings;
  for (const k of Object.keys(data.strings)) union.add(k);
}

const MIN_BASELINE_KEYS = 364;
assert.ok(union.size >= MIN_BASELINE_KEYS, `Expected at least ${MIN_BASELINE_KEYS} baseline keys, found ${union.size}`);

const commercialRe = /minna no nihongo|shin\s*kanzen|mimi\s*kara|sou\s*matome/i;
const requiredKeys = [
  'Email', 'Menu', 'Upgrade VIP', 'Conjugation', 'Translate', 'My Reading',
  "Today's phrase", 'Play all', 'Ask AI', 'Refund Policy', 'Beginner Course',
];

for (const code of locales) {
  const m = maps[code];
  const keys = Object.keys(m);
  assert.equal(keys.length, union.size, `${code}.json has ${keys.length}/${union.size} keys`);
  for (const req of requiredKeys) {
    assert.ok(typeof m[req] === 'string' && m[req].trim().length > 0, `${code}.json missing required key "${req}"`);
  }
  for (const [k, v] of Object.entries(m)) {
    assert.ok(typeof v === 'string' && v.trim().length > 0, `${code}.json has empty value for "${k}"`);
    assert.equal(commercialRe.test(k), false, `${code}.json still contains commercial textbook key "${k}"`);
  }
  console.log(`  PASS: content/i18n/${code}.json (${keys.length} keys, 100% parity, 0 empty, 0 textbook strings)`);
}

// RTL CSS checks
const uiLangCss = read('css/ui-lang.css');
assert.ok(uiLangCss.includes('Phase 3A: Complete RTL mirroring'), 'css/ui-lang.css missing Phase 3A RTL block');
assert.ok(uiLangCss.includes('html[dir="rtl"] .aai-fab'), 'css/ui-lang.css missing Ask AI RTL mirroring');
assert.ok(uiLangCss.includes('unicode-bidi: isolate;'), 'css/ui-lang.css missing Japanese LTR isolation');
const addedPart = uiLangCss.slice(uiLangCss.indexOf('Phase 3A: Complete RTL mirroring'));
assert.equal(addedPart.match(/#[0-9a-fA-F]{3,8}\b/), null, 'Phase 3A RTL CSS contains raw hex');
assert.equal(addedPart.match(/\brgba?\s*\(/), null, 'Phase 3A RTL CSS contains raw rgb/rgba');
console.log('  PASS: css/ui-lang.css RTL mirroring & Japanese LTR isolation verified');

// sw.js v146 precache check
const sw = read('sw.js');
assert.match(sw, /const VERSION\s*=\s*'v146'/, 'sw.js VERSION not bumped to v146');
for (const code of ['en', ...locales]) {
  const f = `content/i18n/${code}.json`;
  assert.ok(sw.includes(`'${f}'`), `sw.js missing '${f}'`);
  assert.ok(fs.existsSync(path.resolve(f)), `Missing file on disk: ${f}`);
}
console.log('  PASS: sw.js v146 precaches all 9 locale files on disk');

console.log('All Phase 3A tests passed.');
