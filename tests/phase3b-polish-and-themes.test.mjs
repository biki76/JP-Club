import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(path.resolve(p), 'utf8');

console.log('Running Phase 3B Polish, 404 Fixes & WCAG Accent Tests...');

function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

function luminance(rgb) {
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hexToRgb(hex1));
  const l2 = luminance(hexToRgb(hex2));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// 1. Verify all 6 WCAG AA+ accent presets (light & dark >= 4.5:1)
const tokens = read('css/tokens.css');
const badge = read('css/design-system.css').match(/\.badge--primary\s*\{([^}]+)\}/)?.[1];
assert.ok(badge, 'Missing primary badge rule');
const tint = badge.match(/color-mix\(in srgb, var\(--primary\) (\d+)%, var\(--surface\)\)/);
const badgeInk = badge.match(/(?:^|;)\s*color:\s*var\((--[\w-]+)\)/)?.[1];
assert.ok(tint && badgeInk, 'Expected a primary tint and token-based badge text color');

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
    const themeSelector = mode === 'light' ? ':root' : 'html[data-theme="dark"]';
    const surface = tokens.split(themeSelector)[1]?.split('}')[0].match(/--surface:\s*(#[0-9A-Fa-f]{6})/)?.[1];
    const foreground = block.match(new RegExp(badgeInk + ':\\s*(#[0-9A-Fa-f]{6})'))?.[1];
    assert.ok(surface && foreground, `Missing badge color tokens for ${sel}`);
    const amount = Number(tint[1]) / 100;
    const backdrop = hexToRgb(surface).map((channel, i) => channel * (1 - amount) + hexToRgb(primary)[i] * amount);
    const l1 = luminance(hexToRgb(foreground));
    const l2 = luminance(backdrop);
    const badgeRatio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    assert.ok(badgeRatio >= 4.5, `${sel} badge contrast ${badgeRatio.toFixed(2)}:1 < 4.5:1`);
    console.log(`  PASS: ${sel} filled contrast ${ratio.toFixed(2)}:1; badge contrast ${badgeRatio.toFixed(2)}:1`);
  }
}

// 2. Theme Accent API & shell drawer picker
const themeJs = read('js/theme.js');
function element(attributes = {}) {
  return {
    style: {},
    getAttribute: (name) => attributes[name] ?? null,
    setAttribute: (name, value) => { attributes[name] = String(value); },
  };
}

const accentKey = 'nihongo_accent';
for (const failWrite of [false, true]) {
  const storage = new Map([[accentKey, 'emerald']]);
  const window = new EventTarget();
  const root = element();
  const buttons = accents.map((accent) => element({ 'data-accent-choice': accent }));
  const document = Object.assign(new EventTarget(), {
    documentElement: root,
    querySelector: () => null,
    querySelectorAll: (selector) => selector === '[data-accent-choice]' ? buttons : [],
  });
  vm.runInNewContext(themeJs, {
    window, document, CustomEvent,
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem(key, value) {
        if (failWrite) throw new Error('Storage write rejected');
        storage.set(key, value);
      },
    },
  }, { filename: 'js/theme.js' });

  function assertAccent(accent) {
    assert.equal(root.getAttribute('data-accent'), accent);
    assert.equal(window.Theme.getAccent(), accent);
    assert.deepEqual(
      buttons.filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.getAttribute('data-accent-choice')),
      [accent],
    );
  }

  assertAccent('emerald');
  window.Theme.setAccent('amber');
  assertAccent('amber');
  assert.equal(storage.get(accentKey), failWrite ? 'emerald' : 'amber');

  storage.set(accentKey, 'violet');
  window.dispatchEvent(Object.assign(new Event('storage'), { key: accentKey, newValue: 'violet' }));
  assertAccent('violet');
}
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

// 4. sw.js version is at least the Phase 3B release (v147)
const version = read('sw.js').match(/^const VERSION\s*=\s*'v([1-9][0-9]*)';/m);
assert.ok(version, 'sw.js must declare VERSION in the form v<number>');
assert.ok(Number(version[1]) >= 147, `sw.js VERSION must be at least v147, got v${version[1]}`);
console.log(`  PASS: sw.js v${version[1]} meets the Phase 3B minimum (v147)`);

console.log('All Phase 3B tests passed.');
