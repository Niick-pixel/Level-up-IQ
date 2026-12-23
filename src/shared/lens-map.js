// The displacement map that makes glass bend what's behind it (used by ui/glass/lens.js).
//
// Red moves pixels sideways, green up and down; 128 means "don't move". Only a rim is bent, along
// the edge's normal, like the curved edge of a real slab of glass.
//
// Bend = depth · (1 − s/rim)², with s the distance from the edge. If depth were larger than
// rim / 2, neighbouring points would swap places and the image would fold into flat streaks
// (seen in the Phase 0 spike). So depth is limited to just under that, and to less while the slab also zooms.

/** The rim and bend that fit a panel: never folded, never wider than half of it. */
export function lensShape(w, h, { rim = 26, depth = 12, zoom = 0 } = {}) {
  const r = Math.max(4, Math.min(rim, Math.min(w, h) / 2));
  const d = Math.min(depth, r * (0.96 - zoom) / 2);
  // zoom: the whole slab also enlarges a little, like a magnifying glass. peak: the longest shift in the map.
  return { rim: r, depth: d, zoom, peak: d + zoom * Math.hypot(w, h) / 2 };
}

/** How far a point `s` pixels in from the edge is moved inwards. */
export const bendAt = (s, { rim, depth }) => (s >= rim ? 0 : depth * (1 - Math.max(0, s) / rim) ** 2);

/** Signed distance to a rounded rectangle (negative inside). */
export function roundedRect(x, y, w, h, radius) {
  const r = Math.min(radius, Math.min(w, h) / 2);
  const qx = Math.abs(x - w / 2) - w / 2 + r;
  const qy = Math.abs(y - h / 2) - h / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/**
 * RGBA pixels of the map. `step` > 1 draws it smaller (the filter scales it back up).
 * Use with feDisplacementMap scale = 2 * peak.
 */
export function lensPixels(w, h, radius, shape, step = 1) {
  const W = Math.max(1, Math.round(w / step));
  const H = Math.max(1, Math.round(h / step));
  const out = new Uint8ClampedArray(W * H * 4);
  const sx = w / W; const sy = h / H;
  const { zoom = 0, peak = shape.depth } = shape;
  let k = 0;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++, k += 4) {
      const x = (i + 0.5) * sx; const y = (j + 0.5) * sy;
      const s = -roundedRect(x, y, w, h, radius);
      let r = 128 + ((w / 2 - x) * zoom / peak) * 127; let g = 128 + ((h / 2 - y) * zoom / peak) * 127;
      if (s < shape.rim) {
        const nx = roundedRect(x + 0.5, y, w, h, radius) - roundedRect(x - 0.5, y, w, h, radius);
        const ny = roundedRect(x, y + 0.5, w, h, radius) - roundedRect(x, y - 0.5, w, h, radius);
        const l = Math.hypot(nx, ny) || 1;
        const m = bendAt(s, shape) / peak;
        r -= (nx / l) * m * 127;
        g -= (ny / l) * m * 127;
      }
      out[k] = r; out[k + 1] = g; out[k + 2] = 128; out[k + 3] = 255;
    }
  }
  return { W, H, data: out };
}
