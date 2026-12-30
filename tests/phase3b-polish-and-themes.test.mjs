import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 3B Polish, 404 Fixes & WCAG Accent Tests...');

function hexToLum(hex) {
  const h = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(hex1, hex2) {
  const l1 = hexToLum(hex1);
  const l2 = hexToLum(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// 1. Verify all 6 WCAG AA+ accent presets (light & dark >= 4.5:1)
const tokens = read('css/tokens.css');
const accents = ['indigo', 'emerald', 'crimson', 'amber', 'teal', 'violet'];
for (const acc of accents) {
  for (const mode of ['light', 'dark']) {
    const sel = mode === 'light'
      ? `html[data-accent="${acc}"]`
      : `html[data-theme="dark"][data-accent="${acc}"]`;
    const idx = tokens.indexOf(sel);
    assert.ok(idx !== -1, `Missing ${sel} in css/tokens.css`);
    const block = tokens.slice(idx, tokens.indexOf('}', idx));
    const primary = block.match(/--primary:\s*(#[0-9A-Fa-f]{6})/)?.[1];
    const onPrimary = block.match(/--on-primary:\s*(#[0-9A-Fa-f]{6})/)?.[1];
    assert.ok(primary && onPrimary, `Missing --primary or --on-primary in ${sel}`);
    const ratio = contrastRatio(primary, onPrimary);
    assert.ok(ratio >= 4.5, `${sel} contrast ${ratio.toFixed(2)}:1 < 4.5:1 (${primary} vs ${onPrimary})`);
    console.log(`  PASS: ${sel} contrast ${ratio.toFixed(2)}:1 (${primary} / ${onPrimary})`);
  }
}

// 2. Theme Accent API & shell drawer picker
const themeJs = read('js/theme.js');
assert.ok(themeJs.includes('setAccent:'), 'js/theme.js missing setAccent');
assert.ok(themeJs.includes('getAccent:'), 'js/theme.js missing getAccent');
const shellJs = read('js/shell.js');
assert.ok(shellJs.includes('data-accent-choice'), 'js/shell.js missing accent picker in drawer');
const shellCss = read('css/shell.css');
const addedShellCss = shellCss.slice(shellCss.indexOf('Phase 3B: Accent preset picker'));
assert.ok(addedShellCss.includes('var(--on-primary)'), 'css/shell.css accent picker missing --on-primary');
assert.equal(addedShellCss.match(/#[0-9a-fA-F]{3,8}\b/), null, 'Phase 3B shell.css has raw hex');
console.log('  PASS: Accent API & token-only drawer picker verified');

// 3. 404 fixes verified
const cmdPalette = read('js/cmd-palette.js');
assert.equal(cmdPalette.includes('content/index.json'), false, 'js/cmd-palette.js still fetches 404 content/index.json');
assert.ok(cmdPalette.includes('data/lessons/index.json'), 'js/cmd-palette.js should fetch data/lessons/index.json');
assert.ok(fs.existsSync(path.resolve('data/lessons/index.json')), 'data/lessons/index.json missing on disk');

const tutorHtml = read('tutor.html');
assert.equal(tutorHtml.includes('assets/img/moon-avatar.png'), false, 'tutor.html still references 404 moon-avatar.png');
assert.ok(tutorHtml.includes('href="home.html"'), 'tutor.html missing Home shell affordance link');
console.log('  PASS: Both 404s fixed & tutor.html Home link added');

// 4. sw.js v147
assert.match(read('sw.js'), /const VERSION\s*=\s*'v147'/, 'sw.js VERSION not bumped to v147');
console.log('  PASS: sw.js bumped to v147');

console.log('All Phase 3B tests passed.');
