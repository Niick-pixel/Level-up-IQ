// Generates the app and tray icons as PNGs with no external dependencies. Run: npm run icons
// The mark: a ring that is 40 % lit. When your mind says you're done, you're at 40 %.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const RING = { r: 0.6, half: 0.13, share: 0.4 }; // in a square from -1 to 1
const TRAY = { r: 0.74, half: 0.22, share: 0.4 }; // thicker, because it is 16 pixels wide
const LIT = [255, 122, 61], DIM = [91, 93, 109], TOP = [51, 52, 63], BOTTOM = [16, 17, 23], CORNER = 0.48;

/** 2 on the lit part (round ends included), 1 on the rest of the ring, 0 elsewhere. */
function ringAt(u, v, { r, half, share }) {
  const turn = (Math.atan2(u, -v) / (2 * Math.PI) + 1) % 1; // clockwise from the top
  const on = Math.abs(Math.hypot(u, v) - r) <= half;
  const end = share * 2 * Math.PI;
  const cap = Math.hypot(u, v + r) <= half || Math.hypot(u - Math.sin(end) * r, v + Math.cos(end) * r) <= half;
  return cap || (on && turn <= share) ? 2 : on ? 1 : 0;
}
const inTile = (u, v) => Math.hypot(Math.max(0, Math.abs(u) - 1 + CORNER), Math.max(0, Math.abs(v) - 1 + CORNER)) <= CORNER;

function render(size, { mono = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const ss = 6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 2 - 1, v = ((y + (sy + 0.5) / ss) / size) * 2 - 1;
          const part = ringAt(u, v, mono ? TRAY : RING);
          let c, a = 1;
          if (mono) { c = [255, 255, 255]; a = [0, 0.4, 1][part]; }
          else if (!inTile(u, v)) continue;
          else c = part === 2 ? LIT : part ? DIM : TOP.map((t, i) => t + (BOTTOM[i] - t) * ((v + 1) / 2));
          for (let i = 0; i < 3; i++) sum[i] += c[i] * a;
          sum[3] += a;
        }
      }
      const i = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) px[i + k] = sum[3] ? sum[k] / sum[3] : 0;
      px[i + 3] = (sum[3] / (ss * ss)) * 255;
    }
  }
  return encodePNG(size, px);
}

const ROOT = path.join(__dirname, '..');
fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), render(256));
fs.writeFileSync(path.join(ROOT, 'assets', 'icon.png'), render(256));
fs.writeFileSync(path.join(ROOT, 'assets', 'tray.png'), render(16, { mono: true }));
fs.writeFileSync(path.join(ROOT, 'assets', 'tray@2x.png'), render(32, { mono: true }));
console.log('Icons written.');
