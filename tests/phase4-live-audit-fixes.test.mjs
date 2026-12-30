import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Live Audit UI Hotfix Tests (v150)...');

const tv2 = read('css/theme-v2.css');
assert.ok(tv2.includes('z-index:var(--z-header, 400);'), '[data-shell-header] must sit above Slimo using --z-header');
assert.ok(!tv2.includes('margin-top:-22px;'), '[data-shell-bottomnav] a.is-study svg must not protrude as a floating circle');
assert.ok(tv2.includes('color:var(--on-primary);'), 'Study icon must use --on-primary');
console.log('  PASS: css/theme-v2.css header z-index & flat Study icon verified');

const slimoCss = read('css/slimo.css');
assert.ok(slimoCss.includes('--slimo-z:          1;'), 'Slimo z-index must stay strictly below header');
assert.ok(slimoCss.includes('isolation: isolate;'), '.slimo-playground must isolate stacking context');
console.log('  PASS: css/slimo.css stacking isolation verified');

const aai = read('css/ask-ai-sheet.css');
assert.ok(aai.includes('display: inline-flex;') && aai.includes('align-items: center;') && aai.includes('text-decoration: none;'), '.aai-btn must center VIP Plans link cleanly');
assert.equal(aai.match(/#[0-9a-fA-F]{3,8}\b/), null, 'ask-ai-sheet.css must remain token-only');
console.log('  PASS: css/ask-ai-sheet.css button alignment & token-only CSS verified');

const fc = read('css/flashcards.css');
assert.ok(fc.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'), '.fc-stats must render 2x2 grid on mobile');
assert.ok(fc.includes('padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));'), '.fc-card-wrap must clear bottom nav');
console.log('  PASS: css/flashcards.css mobile 2x2 stats grid & safe bottom padding verified');

const vip = read('css/vip.css');
assert.ok(vip.includes('overflow-wrap: anywhere;') && vip.includes('table-layout: fixed;'), 'css/vip.css must wrap comparison table cells on mobile');
console.log('  PASS: css/vip.css mobile comparison table wrapping verified');

for (const fname of ['flashcards.html', 'my-reading.html', 'translate.html', 'tutor.html', 'auth.html', 'auth-callback.html']) {
  assert.ok(read(fname).includes('css/cloud.css'), `${fname} must load css/cloud.css`);
}
console.log('  PASS: all 6 cloud-enabled pages include css/cloud.css');

assert.match(read('sw.js'), /const VERSION\s*=\s*'v150'/, 'sw.js must be bumped to v150');
console.log('  PASS: sw.js bumped to v150');

console.log('All live audit hotfix tests passed.');
