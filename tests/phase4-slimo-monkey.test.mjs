import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(p, 'utf8');
const js = read('js/slimo.js');
for (const banned of ['slimo-tail', 'slimo-antennae', 'slimo-arms', 'slimo-legs']) {
  assert.ok(!js.includes(banned), `Extra ${banned} must be removed`);
}
assert.ok(js.includes('is-bulb-green') && js.includes('5000'));
const css = read('css/slimo.css');
assert.ok(css.includes('slimo-bulb-beep') && css.includes('#22c55e') && css.includes('width: 84px !important;'));
assert.match(read('sw.js'), /const VERSION\s*=\s*'v158'/);
console.log('All clean Slimo v158 tests passed.');
