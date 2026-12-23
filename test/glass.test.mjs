// Theme colours that don't depend on what's behind them, and who may use the glass kit. Text on glass and on the
// wallpaper is measured in real pixels: npm run contrast:check.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/renderer/theme.css', import.meta.url), 'utf8');
const THEMES = ['night', 'dusk', 'forest', 'sand', 'day'];
function tokens(theme) {
  const out = {};
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!sel.includes(`[data-theme="${theme}"]`)) continue;
    for (const [, k, v] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[k] = v.trim();
  }
  return out;
}
const hexToRgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (rgb) => { const [r, g, b] = rgb.map((c) => { const x = Math.min(255, Math.max(0, c)) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const theme of THEMES) {
  test(`${theme}: text on solid and accent ink pass AA`, () => {
    const t = tokens(theme);
    const say = (what, fg, bg, min) => assert.ok(ratio(hexToRgb(fg), bg) >= min, `${theme}: ${what} is ${ratio(hexToRgb(fg), bg).toFixed(2)}, needs ${min}`);
    say('text on solid', t.text, hexToRgb(t.solid), 7);
    say('muted on solid', t.muted, hexToRgb(t.solid), 4.5);
    say('Gym accent ink', t['gym-ink'], hexToRgb(t['gym-accent']), 4.5);
    say('Life accent ink', t['accent-ink'], hexToRgb(t.accent), 4.5);
  });
}

test('glass: a dialog is 65% solid at most, and the kit is only used through use.js', () => {
  const use = fs.readFileSync(new URL('../src/renderer/ui/liquid/use.css', import.meta.url), 'utf8');
  assert.match(use, /\.lg-sheet\[data-on\] \{ --lg-fill: color-mix\(in srgb, var\(--solid\) 65%, transparent\)/);
  const dir = new URL('../src/renderer/', import.meta.url);
  for (const f of fs.readdirSync(dir, { recursive: true }).map((x) => x.replaceAll('\\', '/'))) {
    if (!/\.(js|css)$/.test(f) || f.startsWith('ui/liquid/')) continue;
    const s = fs.readFileSync(new URL(f, dir), 'utf8');
    if (f.endsWith('.css')) assert.ok(!/backdrop-filter/.test(s), `${f} has glass of its own`);
    else if (f !== 'dev/glass.js') assert.ok(!/liquid\/glass\.js/.test(s), `${f} uses the kit directly`);
  }
});

test('glass: Forty never turns it off by itself because frames run slow', () => {
  const q = fs.readFileSync(new URL('../src/renderer/ui/glass/quality.js', import.meta.url), 'utf8');
  assert.deepEqual([...q.matchAll(/learned = ('\w+'|null)/g)].map((m) => m[1]).filter((x) => x !== 'null'), ["'balanced'"]);
});
