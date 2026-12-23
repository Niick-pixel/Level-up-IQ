// Colours you choose yourself, kept readable: the hue stays, the lightness moves until text works.
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
export const luminance = (h) => { const [r, g, b] = rgb(h).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));

/** The nearest version of `accent` that can be read on every one of `grounds`, and the ink to write on it. */
export function fitAccent(accent, grounds, min = 4.5) {
  const light = luminance(grounds[0]) > 0.4;
  let out = accent;
  for (let t = 0; t <= 1; t += 0.04) { out = mix(accent, light ? '#000000' : '#ffffff', t); if (grounds.every((g) => contrast(out, g) >= min)) break; }
  const ink = ['#14121c', '#ffffff'].sort((a, b) => contrast(b, out) - contrast(a, out))[0];
  return { accent: out, ink };
}
