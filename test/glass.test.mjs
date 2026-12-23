// 2.0 glass: text stays readable over anything the aurora can paint, and the lens never folds.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { paintAurora, hexToRgb, daylight } from '../src/shared/aurora.js';
import { lensShape, lensPixels, bendAt, roundedRect } from '../src/shared/lens-map.js';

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
      for (const sat of [1, 1.45]) {
        const lens = over(t['lens-dim'], saturate(c, sat));
        say(`text on lens over ${c}`, t.text, lens, 4.5);
        say(`muted on lens over ${c}`, t.muted, lens, 4.5);
      }
    }
    // "Clear glass" all the way up is the least there ever is between text and what's behind it
    for (const c of hull) for (const [layer, clear] of [['tint-a', 'clear-a'], ['tint-b', 'clear-b'], ['lens-dim', 'clear-lens']]) {
      const [r, g, b] = rgba(t[layer]); assert.ok(Number(t[clear]) <= rgba(t[layer])[3], `${theme}: ${clear} is clearer than ${layer}`);
      for (const sat of layer === 'lens-dim' ? [1, 1.5] : [1]) { const bg = over(`rgba(${r}, ${g}, ${b}, ${t[clear]})`, saturate(c, sat)); say(`text on the clearest ${layer} over ${c}`, t.text, bg, 4.5); say(`muted on the clearest ${layer} over ${c}`, t.muted, bg, 4.5); }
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

test('lens: the bend never folds, whatever the size', () => {
  for (const [w, h] of [[300, 300], [520, 46], [40, 40], [1200, 64], [90, 28]]) {
    for (const want of [{ rim: 26, depth: 12 }, { rim: 60, depth: 200 }, { rim: 4, depth: 40 }]) {
      const s = lensShape(w, h, want);
      let last = -Infinity;
      for (let d = 0; d <= s.rim + 4; d += 0.25) {
        const at = d + bendAt(d, s); // the point you see at distance d from the edge
        assert.ok(at > last, `${w}×${h} rim ${s.rim} depth ${s.depth}: folds at ${d}`);
        last = at;
      }
    }
  }
});

test('lens: a pressed button magnifies without folding', () => {
  for (const zoom of [0.05, 0.12, 0.25]) {
    const s = lensShape(120, 40, { rim: 14, depth: 6, zoom }); let last = -Infinity;
    for (let x = 0; x <= 60; x += 0.5) { const at = x + bendAt(x, s) + (60 - x) * zoom; assert.ok(at > last, `zoom ${zoom} folds at ${x}`); last = at; }
    const { data } = lensPixels(120, 40, 20, s); assert.ok(Math.max(...data) <= 255 && s.peak > s.depth);
  }
});

test('lens: the middle is untouched and the rim pulls inwards on every side', () => {
  const s = lensShape(200, 100, { rim: 20, depth: 9 });
  const { W, H, data } = lensPixels(200, 100, 30, s);
  const px = (x, y) => data.slice((y * W + x) * 4, (y * W + x) * 4 + 2);
  assert.deepEqual([...px(100, 50)], [128, 128]);
  assert.ok(px(1, 50)[0] > 200 && px(W - 2, 50)[0] < 60, 'left samples right, right samples left');
  assert.ok(px(100, 1)[1] > 200 && px(100, H - 2)[1] < 60, 'top samples down, bottom samples up');
  assert.ok(roundedRect(100, 50, 200, 100, 30) < 0 && roundedRect(0, 0, 200, 100, 30) > 0);
});
