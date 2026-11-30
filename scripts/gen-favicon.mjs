/**
 * 生成 favicon.ico（32×32，PNG-in-ICO），无依赖。
 *   node scripts/gen-favicon.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const W = 32;
const H = 32;
const raw = Buffer.alloc((W * 4 + 1) * H);
const PURPLE = [0x5f, 0x00, 0x80];
const WHITE = [0xff, 0xff, 0xff];

for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    const o = y * (W * 4 + 1) + 1 + x * 4;
    const r = 8;
    const inside = (x >= 2 && x < W - 2 && y >= 2 && y < H - 2);
    /* K 字母：竖线 + 两条斜线（用简单几何近似） */
    const stem = x >= 9 && x <= 13 && y >= 8 && y <= 24;
    const diag1 = Math.abs(x - 13 - (y - 8) * 0.62) < 2.2 && y >= 8 && y <= 16;
    const diag2 = Math.abs(x - 13 - (24 - y) * 0.62) < 2.2 && y >= 16 && y <= 24;
    const k = stem || diag1 || diag2;
    const c = inside ? (k ? WHITE : PURPLE) : [255, 255, 255];
    raw[o] = c[0];
    raw[o + 1] = c[1];
    raw[o + 2] = c[2];
    raw[o + 3] = inside ? 255 : 0;
  }
}

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const dir = Buffer.alloc(16);
dir[0] = W;
dir[1] = H;
dir[2] = 0;
dir[3] = 0;
dir.writeUInt16LE(1, 4);
dir.writeUInt16LE(32, 6);
dir.writeUInt32LE(png.length, 8);
dir.writeUInt32LE(22, 12);
const ico = Buffer.concat([header, dir, png]);
const out = path.resolve(import.meta.dirname, '..', 'public', 'favicon.ico');
fs.writeFileSync(out, ico);
console.log('favicon.ico', ico.length, 'bytes');
