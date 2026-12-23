// The aurora: what the glass has to bend. Painted small (about 96×60) and scaled up, which keeps
// it soft and costs about 1 ms a frame, twelve times a second.
//
// Every pixel is a mix of the theme's own colours (base, three blobs, ribbon) and nothing else.
// So the lightest and darkest background is known in advance, and test/glass.test.mjs can prove
// that text stays readable over all of it.

export const hexToRgb = (hex) => {
  const n = parseInt(hex.trim().replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const TAU = Math.PI * 2;
// where each blob lives, how far it drifts, how big it is, and its strongest mix
const BLOBS = [
  { x: 0.2, y: 0.16, r: 0.5, drift: 0.09, speed: 0.021, phase: 0, max: 0.84 },
  { x: 0.84, y: 0.3, r: 0.46, drift: 0.11, speed: 0.017, phase: 2.1, max: 0.85 },
  { x: 0.52, y: 0.96, r: 0.52, drift: 0.12, speed: 0.013, phase: 4.2, max: 0.8 },
];
const RIBBONS = [
  { y: 0.3, amp: 0.13, freq: 1.35, width: 0.045, speed: 0.03, phase: 0.4, max: 0.5 },
  { y: 0.62, amp: 0.16, freq: 0.95, width: 0.07, speed: -0.022, phase: 2.6, max: 0.36 },
];

/** Day is brighter than night, and the light travels from left to right with the sun. */
export function daylight(hour) {
  const h = ((hour % 24) + 24) % 24;
  const level = 0.5 + 0.5 * Math.cos(((h - 13) / 24) * TAU); // 1 at 13:00, 0 at 01:00
  return { level, shift: Math.sin(((h - 7) / 24) * TAU) * 0.08 };
}

/**
 * Fills an RGBA buffer with one frame.
 * @param {Uint8ClampedArray} out  w * h * 4 bytes
 * @param {{ base, blobs: number[][], ribbon: number[] }} palette  rgb triples
 * @param {number} t     seconds
 * @param {number} hour  0–24, local
 */
export function paintAurora(out, w, h, palette, t, hour) {
  const { level, shift } = daylight(hour);
  const glow = 0.68 + 0.32 * level;
  const aspect = w / h;
  const blobs = BLOBS.map((b, i) => ({
    ...b,
    cx: (b.x + shift + Math.sin(t * b.speed * TAU + b.phase) * b.drift) * aspect,
    cy: b.y + Math.cos(t * b.speed * TAU * 0.8 + b.phase) * b.drift,
    inv: 1 / (b.r * b.r),
    m: b.max * glow,
    c: palette.blobs[i],
  }));
  const [br, bg, bb] = palette.base;
  const [rr, rg, rb] = palette.ribbon;
  let k = 0;
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const x = u * aspect;
      let r = br; let g = bg; let b = bb;
      for (const s of blobs) {
        const d = ((x - s.cx) ** 2 + (y - s.cy) ** 2) * s.inv;
        const a = s.m / (1 + d * 2.2) ** 2;
        r += (s.c[0] - r) * a; g += (s.c[1] - g) * a; b += (s.c[2] - b) * a;
      }
      for (const s of RIBBONS) {
        const line = s.y + Math.sin(u * s.freq * TAU + t * s.speed * TAU + s.phase) * s.amp + Math.sin(u * 3.1 * TAU - t * s.speed * 3) * s.amp * 0.18;
        const d = (y - line) / s.width;
        // a crisp upper edge and a long tail below, like a curtain of light
        const fall = d < 0 ? 1 / (1 + d * d * 5) ** 2 : 1 / (1 + d * d * 0.35) ** 2;
        const a = s.max * glow * fall * (0.55 + 0.45 * Math.sin(u * 2.3 * TAU + t * 0.09 + s.phase));
        if (a > 0) { r += (rr - r) * a; g += (rg - g) * a; b += (rb - b) * a; }
      }
      out[k++] = r; out[k++] = g; out[k++] = b; out[k++] = 255;
    }
  }
  return out;
}
