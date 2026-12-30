import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running UI Hotfix Tests (Ask AI, JLPT Exam, Study CTA & Slimo Playground)...');

const aai = read('css/ask-ai-sheet.css');
assert.ok(aai.includes('z-index: var(--z-fab, 500);'), 'Ask AI FAB must use --z-fab above --z-bottomnav');
assert.ok(aai.includes('z-index: var(--z-modal, 800);'), 'Ask AI backdrop must use --z-modal');
assert.ok(aai.includes('z-index: calc(var(--z-modal, 800) + 1);'), 'Ask AI sheet must sit above modal backdrop');
assert.equal(aai.match(/#[0-9a-fA-F]{3,8}\b/), null, 'ask-ai-sheet.css must remain token-only');
console.log('  PASS: css/ask-ai-sheet.css sits above bottom nav and stays token-only');

const ex = read('css/jlpt-exam.css');
assert.ok(ex.includes('display: inline-flex;'), '.ex-btn must use inline-flex');
assert.ok(ex.includes('gap: var(--s-2);'), '.ex-btn must space icon and label');
assert.ok(ex.includes('color: var(--on-primary);'), '.ex-btn-primary must use --on-primary');
assert.ok(ex.includes('.slimo-widget--float'), 'css/jlpt-exam.css must hide floating Slimo on mobile exam screens');
console.log('  PASS: css/jlpt-exam.css button spacing, contrast, and mobile Slimo hide verified');

const shellCss = read('css/shell.css');
assert.ok(
  shellCss.includes('nav.shell-bottomnav a.is-study') &&
  shellCss.includes('background: var(--primary) !important;') &&
  shellCss.includes('color: var(--on-primary) !important;') &&
  shellCss.includes('stroke: var(--on-primary) !important;'),
  'Study CTA button must use --primary background and --on-primary text/icon in light mode'
);
console.log('  PASS: css/shell.css Study CTA button contrast verified');

const slimoJs = read('js/slimo.js');
assert.ok(slimoJs.includes("document.querySelector('.hero__phrase')"), 'Slimo must mount strictly inside .hero__phrase');
assert.ok(!slimoJs.includes('document.body.appendChild(widget)'), 'Slimo must never float over document.body');
assert.ok(slimoJs.includes('slimo-playground') && slimoJs.includes('slimo-widget--playground'), 'Slimo must mount inside playground container');
assert.ok(slimoJs.includes('pointerdown') && slimoJs.includes('is-hop'), 'Slimo must react to touch with hop animation');
assert.ok(slimoJs.includes('prefers-reduced-motion: reduce'), 'Slimo must respect prefers-reduced-motion');
console.log('  PASS: js/slimo.js restricted to home Daily Phrase playground with touch & motion prefs');

const slimoCss = read('css/slimo.css');
assert.ok(slimoCss.includes('.slimo-playground'), 'css/slimo.css must style .slimo-playground');
assert.ok(slimoCss.includes('.slimo-widget--playground'), 'css/slimo.css must style inline playground widget');
assert.ok(slimoCss.includes('@keyframes slimo-hop'), 'css/slimo.css must define hop keyframes');
assert.ok(slimoCss.includes('.slimo-widget--float') && slimoCss.includes('display: none !important;'), 'css/slimo.css must hide floating Slimo');
console.log('  PASS: css/slimo.css playground styles & floating guard verified');

assert.match(read('sw.js'), /const VERSION\s*=\s*'v149'/, 'sw.js must be bumped to v149');
console.log('  PASS: sw.js bumped to v149');

console.log('All UI hotfix tests passed.');
