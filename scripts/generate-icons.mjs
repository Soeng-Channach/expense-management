/**
 * Generates PWA PNG icons with no native dependencies.
 *
 * Draws the TrackExpense logo (lit petrol gradient + a white trending-up line
 * with a soft shadow + a marigold starting point) into raw RGBA pixels, then encodes them
 * as PNG using only Node's built-in `zlib`. Run with: `node scripts/generate-icons.mjs`.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../public');
mkdirSync(outDir, { recursive: true });

// ---- tiny PNG encoder ------------------------------------------------------
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // rest (compression, filter, interlace) default 0

  // add filter byte (0) at the start of every scanline
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- drawing helpers -------------------------------------------------------
function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

// shortest distance from point (qx,qy) to the segment (ax,ay)-(bx,by)
function distToSeg(qx, qy, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((qx - ax) * dx + (qy - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(qx - (ax + t * dx), qy - (ay + t * dy));
}

// Trending-up glyph on a 0..1 grid (same proportions as the in-app logo).
const LINE = [
  [0.083, 0.708],
  [0.354, 0.4375],
  [0.5625, 0.646],
  [0.917, 0.292],
];
const HEAD = [
  [0.667, 0.292],
  [0.917, 0.292],
  [0.917, 0.542],
];

function drawIcon(size, { maskable = false, fullBleed = maskable } = {}) {
  const rgba = Buffer.alloc(size * size * 4); // transparent by default
  // Maskable icons are full-bleed squares: the launcher cuts its own shape
  // (circle, squircle…) out of them, so nothing may be transparent and the
  // glyph has to stay inside the central safe zone. Standard icons carry
  // their own rounded corners.
  const radius = fullBleed ? 0 : size * 0.225;
  const glyphScale = maskable ? 0.56 : 0.62;

  const inside = (x, y) => {
    if (radius === 0) return 1;
    const rx = Math.min(x + 0.5, size - (x + 0.5));
    const ry = Math.min(y + 0.5, size - (y + 0.5));
    if (rx >= radius || ry >= radius) return 1;
    const d = Math.hypot(radius - rx, radius - ry);
    return Math.max(0, Math.min(1, radius + 0.5 - d)); // anti-aliased corner
  };

  // Background: petrol gradient, lit from the top-left like a native icon.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cov = inside(x, y);
      if (cov <= 0) continue;
      const t = (x + y) / (size * 2);
      let r = lerp(0x2c, 0x08, t);
      let g = lerp(0x96, 0x2b, t);
      let b = lerp(0x9f, 0x33, t);
      const glow = Math.max(0, 1 - Math.hypot(x / size - 0.28, y / size - 0.12) / 0.85);
      const a = 0.2 * glow * glow;
      r = Math.round(r + (255 - r) * a);
      g = Math.round(g + (255 - g) * a);
      b = Math.round(b + (255 - b) * a);
      const i = (y * size + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = Math.round(255 * cov);
    }
  }

  // alpha-composite a colour over an already-painted pixel (never outside
  // the icon shape, so shadows do not leak past the rounded corners)
  const blend = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
    const i = (y * size + x) * 4;
    if (rgba[i + 3] === 0) return;
    const ia = 1 - a;
    rgba[i] = Math.round(r * a + rgba[i] * ia);
    rgba[i + 1] = Math.round(g * a + rgba[i + 1] * ia);
    rgba[i + 2] = Math.round(b * a + rgba[i + 2] * ia);
  };

  const at = ([u, v]) => [
    size * (0.5 + (u - 0.5) * glyphScale),
    size * (0.5 + (v - 0.5) * glyphScale),
  ];
  const line = LINE.map(at);
  const head = HEAD.map(at);
  const segs = [
    [line[0], line[1]],
    [line[1], line[2]],
    [line[2], line[3]],
    [head[0], head[1]],
    [head[1], head[2]],
  ];
  const half = size * glyphScale * 0.072; // half the stroke width
  const dot = line[0];
  const dotR = half * 1.55;

  const glyphDist = (px, py) => {
    let best = Infinity;
    for (const [a, b] of segs) {
      const d = distToSeg(px, py, a[0], a[1], b[0], b[1]);
      if (d < best) best = d;
    }
    return best;
  };

  // Soft drop shadow, then the white line on top of it.
  const drop = size * 0.022;
  const feather = size * 0.045;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const sd = Math.min(
        glyphDist(px, py - drop) - half,
        Math.hypot(px - dot[0], py - drop - dot[1]) - dotR
      );
      const shade = Math.max(0, Math.min(1, 1 - sd / feather));
      if (shade > 0) blend(x, y, 3, 26, 31, 0.34 * shade * shade);
      const cov = Math.max(0, Math.min(1, half + 0.5 - glyphDist(px, py))); // 1px AA edge
      if (cov > 0) blend(x, y, 255, 255, 255, cov);
    }
  }

  // marigold starting point
  for (let y = Math.floor(dot[1] - dotR - 1); y <= dot[1] + dotR + 1; y++) {
    for (let x = Math.floor(dot[0] - dotR - 1); x <= dot[0] + dotR + 1; x++) {
      const d = Math.hypot(x + 0.5 - dot[0], y + 0.5 - dot[1]);
      const cov = Math.max(0, Math.min(1, dotR + 0.5 - d));
      if (cov > 0) blend(x, y, 0xfb, 0xc4, 0x45, cov);
    }
  }

  return encodePNG(size, size, rgba);
}

const targets = [
  ['pwa-192x192.png', 192, {}],
  ['pwa-512x512.png', 512, {}],
  ['maskable-icon-512x512.png', 512, { maskable: true }],
  // iOS rounds the corners itself and paints transparency black.
  ['apple-touch-icon-180x180.png', 180, { fullBleed: true }],
];

for (const [name, size, opts] of targets) {
  writeFileSync(resolve(outDir, name), drawIcon(size, opts));
  console.log('generated', name);
}
