/**
 * Generates html/fixtures/background-source.png — a synthetic "sunset landscape"
 * photo used by examples/overflow-clipping.ts to demo overflow clipping.
 *
 * No image dependencies: encodes a PNG by hand (RGB, 8-bit, filter None)
 * using only node:zlib for DEFLATE. Run with: tsx scripts/gen-background-source.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const W = 640;
const H = 360;

type RGB = [number, number, number];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clampByte = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---- scene layout -------------------------------------------------------
const horizonY = Math.round(H * 0.645);

const skyTop: RGB = [36, 27, 74]; // deep indigo
const skyMid: RGB = [193, 71, 96]; // rose
const skyLow: RGB = [247, 165, 74]; // warm orange
const skyHorizon: RGB = [255, 221, 128]; // pale gold

const sunX = W * 0.66;
const sunY = horizonY * 0.55;
const sunR = 54;
const sunCore: RGB = [255, 247, 214];
const sunEdge: RGB = [255, 194, 92];

const farCol: RGB = [78, 54, 96];
const nearCol: RGB = [30, 22, 46];

// Precompute mountain ridge heights (top y per column) for two layers.
const mountFar = new Float64Array(W);
const mountNear = new Float64Array(W);
for (let x = 0; x < W; x++) {
  const u = x / W;
  mountFar[x] = horizonY - 30 - 20 * Math.sin(u * 7 + 0.6) - 8 * Math.sin(u * 17 + 1.2);
  mountNear[x] = horizonY - 6 - 34 * Math.max(0, Math.sin(u * 4.2 + 2.1)) - 14 * Math.abs(Math.sin(u * 11 + 0.3));
}

function skyColor(y: number): RGB {
  const t = y / horizonY;
  if (t < 0.45) return mix(skyTop, skyMid, t / 0.45);
  if (t < 0.78) return mix(skyMid, skyLow, (t - 0.45) / 0.33);
  return mix(skyLow, skyHorizon, (t - 0.78) / 0.22);
}

function applySun(col: RGB, x: number, y: number): RGB {
  const dist = Math.hypot(x - sunX, y - sunY);
  if (dist <= sunR) {
    const t = dist / sunR;
    return mix(sunCore, sunEdge, t * t);
  }
  const glow = Math.max(0, 1 - (dist - sunR) / (sunR * 3.5));
  const g = glow * glow * 0.75;
  return [col[0] + (sunEdge[0] - col[0]) * g, col[1] + (sunEdge[1] - col[1]) * g, col[2] + (sunEdge[2] - col[2]) * g];
}

function groundColor(x: number, y: number): RGB {
  const t = Math.min(1, (y - horizonY) / (H - horizonY));
  const base = mix([120, 66, 74], [22, 15, 34], Math.min(1, t * 1.1));
  const reflect = Math.max(0, 1 - Math.abs(x - sunX) / 70) * Math.max(0, 1 - t * 1.6);
  const shimmer = 0.5 + 0.5 * Math.sin(y * 0.7 + x * 0.02);
  const r = reflect * shimmer * 0.6;
  return [base[0] + (255 - base[0]) * r * 0.7, base[1] + (200 - base[1]) * r * 0.7, base[2] + (120 - base[2]) * r * 0.5];
}

function colorAt(x: number, y: number): RGB {
  let col: RGB;
  if (y < horizonY) {
    col = applySun(skyColor(y), x, y);
    if (y >= (mountNear[x] ?? 0)) col = nearCol;
    else if (y >= (mountFar[x] ?? 0)) col = farCol;
  } else {
    col = groundColor(x, y);
  }
  // soft vignette for a photographic feel
  const nx = x / W - 0.5;
  const ny = y / H - 0.5;
  const vig = 1 - (nx * nx + ny * ny) * 0.55;
  return [col[0] * vig, col[1] * vig, col[2] * vig];
}

// ---- PNG encoding -------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = (CRC_TABLE[(c ^ (buf[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const stride = W * 3;
const raw = Buffer.alloc((stride + 1) * H);
for (let y = 0; y < H; y++) {
  const rowStart = y * (stride + 1);
  raw[rowStart] = 0; // filter type: None
  for (let x = 0; x < W; x++) {
    const [r, g, b] = colorAt(x, y);
    const p = rowStart + 1 + x * 3;
    raw[p] = clampByte(r);
    raw[p + 1] = clampByte(g);
    raw[p + 2] = clampByte(b);
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type: RGB
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const outUrl = new URL('../html/fixtures/background-source.png', import.meta.url);
mkdirSync(dirname(fileURLToPath(outUrl)), { recursive: true });
writeFileSync(outUrl, png);
console.log(`wrote html/fixtures/background-source.png (${W}x${H}, ${png.byteLength} bytes)`);
