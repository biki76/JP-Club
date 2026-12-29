import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 2B AI & Tools Tests...');

// 1. Token-only CSS (0 raw hex / rgb / rgba) and --on-primary contrast
for (const cssPath of [
  'css/translate.css',
  'css/my-reading.css',
  'css/ask-ai-sheet.css',
  'css/kanji-lookup-tools.css',
]) {
  const css = read(cssPath);
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(stripped.match(/#[0-9a-fA-F]{3,8}\b/), null, `${cssPath} has raw hex color`);
  assert.equal(stripped.match(/\brgba?\s*\(/), null, `${cssPath} has raw rgb/rgba color`);
  assert.equal(stripped.includes('var(--primary-ink)'), false, `${cssPath} uses --primary-ink instead of --on-primary`);
  console.log(`  PASS: ${cssPath} is token-only with safe contrast`);
}

// 2. Zero UI emojis in Wave 2B HTML/JS
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
for (const filePath of [
  'translate.html',
  'my-reading.html',
  'js/translate.js',
  'js/my-reading.js',
  'js/ask-ai-sheet.js',
  'js/kanji-lookup-tools.js',
]) {
  const m = read(filePath).match(emojiRe);
  assert.equal(m, null, `${filePath} contains UI emoji: ${m?.[0]}`);
  console.log(`  PASS: ${filePath} has 0 UI emojis`);
}

// 3. New pages shell, bilingual, and lang="ja" dir="ltr"
for (const page of ['translate.html', 'my-reading.html']) {
  const html = read(page);
  assert.match(html, /class="shell-bottomnav"/, `${page} missing class="shell-bottomnav"`);
  assert.match(html, /data-shell-drawer/, `${page} missing data-shell-drawer`);
  assert.match(html, /data-en=/, `${page} missing data-en`);
  assert.match(html, /data-bn=/, `${page} missing data-bn`);
  assert.match(html, /lang="ja" dir="ltr"/, `${page} missing lang="ja" dir="ltr"`);
  console.log(`  PASS: ${page} shell & bilingual checks`);
}

// 4. Server-backed quota keys match Phase 1 migration
assert.ok(read('js/translate.js').includes("'translate_daily'"), 'js/translate.js missing translate_daily quota key');
assert.ok(read('js/my-reading.js').includes("'my_reading_photos_daily'"), 'js/my-reading.js missing my_reading_photos_daily quota key');
assert.ok(read('js/ask-ai-sheet.js').includes("'ai_tutor_daily'"), 'js/ask-ai-sheet.js missing ai_tutor_daily quota key');
console.log('  PASS: Quota feature keys match Phase 1 schema');

// 5. Wiring checks
for (const page of ['lesson.html', 'readers.html', 'jlpt-exam.html']) {
  const html = read(page);
  assert.ok(html.includes('css/ask-ai-sheet.css'), `${page} missing css/ask-ai-sheet.css`);
  assert.ok(html.includes('js/ask-ai-sheet.js'), `${page} missing js/ask-ai-sheet.js`);
}
const dict = read('dictionary.html');
assert.ok(dict.includes('css/kanji-lookup-tools.css'), 'dictionary.html missing css/kanji-lookup-tools.css');
assert.ok(dict.includes('js/kanji-lookup-tools.js'), 'dictionary.html missing js/kanji-lookup-tools.js');
const shell = read('js/shell.js');
assert.ok(shell.includes("'translate.html'"), 'js/shell.js missing translate.html');
assert.ok(shell.includes("'my-reading.html'"), 'js/shell.js missing my-reading.html');
console.log('  PASS: Wiring verified across all target pages & shell.js');

// 6. sw.js v145 precache check
const sw = read('sw.js');
assert.match(sw, /const VERSION\s*=\s*'v145'/, 'sw.js VERSION not bumped to v145');
const wave2bFiles = [
  'translate.html',
  'css/translate.css',
  'js/translate.js',
  'my-reading.html',
  'css/my-reading.css',
  'js/my-reading.js',
  'css/ask-ai-sheet.css',
  'js/ask-ai-sheet.js',
  'css/kanji-lookup-tools.css',
  'js/kanji-lookup-tools.js',
];
for (const f of wave2bFiles) {
  assert.ok(sw.includes(`'${f}'`), `sw.js missing '${f}'`);
  assert.ok(fs.existsSync(path.resolve(f)), `Missing file on disk: ${f}`);
}
console.log('  PASS: sw.js v145 includes all 10 Wave 2B files on disk');

console.log('All Phase 2B tests passed.');
