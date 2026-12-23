// 2.0 glass: text stays readable over anything the aurora can paint.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { paintAurora, hexToRgb, daylight } from '../src/shared/aurora.js';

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
const rgba = (v) => (v.startsWith('#') ? [...hexToRgb(v), 1] : v.match(/[\d.]+/g).map(Number));
const over = (top, under) => { const [r, g, b, a] = rgba(top); return [r, g, b].map((c, i) => c * a + under[i] * (1 - a)); };
const lum = (rgb) => { const [r, g, b] = rgb.map((c) => { const x = Math.min(255, Math.max(0, c)) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const saturate = ([r, g, b], s) => { const l = 0.213 * r + 0.715 * g + 0.072 * b; return [r, g, b].map((c) => l + (c - l) * s); };

/** The lightest and darkest pixels over a day of drifting, plus the pure palette colours as a hard limit. */
function extremes(t) {
  const palette = { base: hexToRgb(t.bg), blobs: [1, 2, 3].map((i) => hexToRgb(t[`blob-${i}`])), ribbon: hexToRgb(t.ribbon) };
  let lo = palette.base; let hi = palette.base;
  const see = (p) => { if (lum(p) < lum(lo)) lo = p; if (lum(p) > lum(hi)) hi = p; };
  const buf = new Uint8ClampedArray(48 * 30 * 4);
  for (let hour = 0; hour < 24; hour += 2) for (let s = 0; s < 300; s += 37) {
    paintAurora(buf, 48, 30, palette, s, hour);
    for (let i = 0; i < buf.length; i += 4) see([buf[i], buf[i + 1], buf[i + 2]]);
  }
  const hull = [palette.base, ...palette.blobs, palette.ribbon];
  assert.ok(lum(hi) <= Math.max(...hull.map(lum)) + 0.01 && lum(lo) >= Math.min(...hull.map(lum)) - 0.01, 'only palette mixes');
  return { lo, hi, hull };
}

for (const theme of THEMES) {
  test(`${theme}: text on glass passes AA on the lightest and darkest aurora`, () => {
    const t = tokens(theme);
    const { hull, lo, hi } = extremes(t); // the hull is stricter than what is ever painted
    const say = (what, fg, bg, min) => assert.ok(ratio(hexToRgb(fg), bg) >= min, `${theme}: ${what} is ${ratio(hexToRgb(fg), bg).toFixed(2)}, needs ${min}`);
    // titles and intro lines sit on the bare aurora, so it has to stay quiet enough by itself
    for (const c of [lo, hi]) {
      say(`title on the aurora ${c.map(Math.round)}`, t.text, c, 4.5);
      say(`muted on the aurora ${c.map(Math.round)}`, t.muted, c, 4.5);
    }
    for (const c of hull) {
      for (const layer of ['tint-a', 'tint-b']) {
        const bg = over(t[layer], c);
        say(`text on ${layer} over ${c}`, t.text, bg, 4.5);
        say(`muted on ${layer} over ${c}`, t.muted, bg, 4.5);
        say(`figures on ${layer} over ${c}`, t.figure, bg, 4.5);
      }
      for (const sat of [1, 1.4]) { // dialogs and the Now panel: 65% of the theme's solid colour over what the kit lets through
        const sheet = over(`rgba(${hexToRgb(t.solid).join(', ')}, 0.65)`, saturate(c, sat));
        say(`text on a dialog over ${c}`, t.text, sheet, 4.5);
        say(`muted on a dialog over ${c}`, t.muted, sheet, 4.5);
      }
    }
    // "Clear glass" all the way up is the least there ever is between text and what's behind it
    for (const c of hull) for (const [layer, clear] of [['tint-a', 'clear-a'], ['tint-b', 'clear-b']]) {
      const [r, g, b] = rgba(t[layer]); assert.ok(Number(t[clear]) <= rgba(t[layer])[3], `${theme}: ${clear} is clearer than ${layer}`);
      { const bg = over(`rgba(${r}, ${g}, ${b}, ${t[clear]})`, c); say(`text on the clearest ${layer} over ${c}`, t.text, bg, 4.5); say(`muted on the clearest ${layer} over ${c}`, t.muted, bg, 4.5); }
    }
    // the fine rings, drawn over the aurora, also pass behind titles
    const ink = Number(css.match(/--ring-ink:\s*([\d.]+)/)[1]); const [rr, rg, rb] = hexToRgb(t.ribbon);
    for (const c of [lo, hi]) { const line = over(`rgba(${rr}, ${rg}, ${rb}, ${ink})`, c); say('title over a ring', t.text, line, 4.5); say('muted over a ring', t.muted, line, 4.5); }
    say('text on solid', t.text, hexToRgb(t.solid), 7);
    say('muted on solid', t.muted, hexToRgb(t.solid), 4.5);
    say('Gym accent ink', t['gym-ink'], hexToRgb(t['gym-accent']), 4.5);
    say('Life accent ink', t['accent-ink'], hexToRgb(t.accent), 4.5);
  });
}

test('aurora: brighter by day than by night', () => {
  assert.ok(daylight(13).level > 0.99 && daylight(1).level < 0.01);
  assert.equal(daylight(25).level, daylight(1).level);
});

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
