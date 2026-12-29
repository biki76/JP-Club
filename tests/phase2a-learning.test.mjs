import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 2A Learning Parity Tests...');

// 1. Token-only CSS (no raw hex / rgb / rgba)
for (const cssPath of [
  'css/conjugation.css',
  'css/flashcards-hub.css',
  'css/lesson-13parts.css',
]) {
  const css = read(cssPath);
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const hexMatch = stripped.match(/#[0-9a-fA-F]{3,8}\b/);
  const rgbMatch = stripped.match(/\brgba?\s*\(/);
  assert.equal(hexMatch, null, `${cssPath} contains raw hex color: ${hexMatch?.[0]}`);
  assert.equal(rgbMatch, null, `${cssPath} contains raw rgb/rgba color: ${rgbMatch?.[0]}`);
  console.log(`  PASS: ${cssPath} is token-only`);
}

// 2. Zero UI emojis in Wave 2A HTML/JS
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
for (const filePath of [
  'conjugation.html',
  'js/conjugation.js',
  'js/flashcards-hub.js',
  'js/lesson-13parts.js',
]) {
  const src = read(filePath);
  const m = src.match(emojiRe);
  assert.equal(m, null, `${filePath} contains UI emoji: ${m?.[0]}`);
  console.log(`  PASS: ${filePath} has 0 UI emojis`);
}

// 3. conjugation.html shell + bilingual + Japanese dir
const conjHtml = read('conjugation.html');
assert.match(conjHtml, /class="shell-bottomnav"/, 'conjugation.html missing class="shell-bottomnav"');
assert.match(conjHtml, /data-shell-drawer/, 'conjugation.html missing data-shell-drawer');
assert.match(conjHtml, /data-en=/, 'conjugation.html missing data-en');
assert.match(conjHtml, /data-bn=/, 'conjugation.html missing data-bn');
console.log('  PASS: conjugation.html shell & bilingual checks');

// 4. Japanese lang/dir in JS renderers
for (const jsPath of ['js/conjugation.js', 'js/lesson-13parts.js']) {
  const js = read(jsPath);
  assert.match(js, /lang="ja" dir="ltr"/, `${jsPath} missing lang="ja" dir="ltr"`);
  console.log(`  PASS: ${jsPath} sets lang="ja" dir="ltr"`);
}

// 5. data/conjugation/core.json schema completeness
const core = JSON.parse(read('data/conjugation/core.json'));
const items = Array.isArray(core) ? core : (core.items || core.verbs || []);
assert.ok(items.length >= 20, `Expected >=20 conjugation items, found ${items.length}`);
const requiredForms = ['masu', 'te', 'nai', 'ta', 'potential', 'volitional'];
for (const item of items) {
  assert.ok(item.id || item.dictionary || item.base, `Item missing identifier: ${JSON.stringify(item)}`);
  assert.ok(item.forms && typeof item.forms === 'object', `Item missing forms: ${JSON.stringify(item)}`);
  for (const form of requiredForms) {
    assert.ok(item.forms[form], `Item ${item.id || item.dictionary} missing form '${form}'`);
  }
}
console.log(`  PASS: data/conjugation/core.json has ${items.length} valid items x 6 forms`);

// 6. sw.js v144 & Wave 2A precache files exist
const sw = read('sw.js');
assert.match(sw, /const VERSION\s*=\s*'v144'/, 'sw.js VERSION not bumped to v144');
const wave2aFiles = [
  'conjugation.html',
  'css/conjugation.css',
  'css/flashcards-hub.css',
  'css/lesson-13parts.css',
  'js/conjugation.js',
  'js/flashcards-hub.js',
  'js/lesson-13parts.js',
  'data/conjugation/core.json',
];
for (const f of wave2aFiles) {
  assert.ok(sw.includes(`'${f}'`), `sw.js missing precache entry '${f}'`);
  assert.ok(fs.existsSync(path.resolve(f)), `Precached file does not exist: ${f}`);
}
console.log('  PASS: sw.js v144 includes all 8 Wave 2A files on disk');

// 7. Wiring checks
assert.ok(read('lesson.html').includes('css/lesson-13parts.css'), 'lesson.html missing css/lesson-13parts.css');
assert.ok(read('lesson.html').includes('js/lesson-13parts.js'), 'lesson.html missing js/lesson-13parts.js');
const fc = read('flashcards.html');
assert.ok(fc.includes('css/flashcards-hub.css'), 'flashcards.html missing css/flashcards-hub.css');
assert.ok(fc.includes('js/entitlements.js'), 'flashcards.html missing js/entitlements.js');
assert.ok(fc.includes('js/flashcards-hub.js'), 'flashcards.html missing js/flashcards-hub.js');
assert.ok(read('js/shell.js').includes("'conjugation.html'"), 'js/shell.js missing conjugation.html link');
console.log('  PASS: lesson.html, flashcards.html, and js/shell.js wired');

console.log('All Phase 2A tests passed.');
