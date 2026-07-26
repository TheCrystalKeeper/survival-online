/**
 * Generates simple placeholder PNGs (no external deps).
 * Overwrite these files with your own art later.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
    }
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePng(path, width, height, rgbaAt) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = rgbaAt(x, y);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);

  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
}

function circle(cx, cy, radius, color) {
  return (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d <= radius ? color : [0, 0, 0, 0];
  };
}

function compose(layers) {
  return (x, y) => {
    let out = [0, 0, 0, 0];
    for (const layer of layers) {
      const c = layer(x, y);
      if (c[3] === 0) continue;
      const a = c[3] / 255;
      out = [
        Math.round(c[0] * a + out[0] * (1 - a)),
        Math.round(c[1] * a + out[1] * (1 - a)),
        Math.round(c[2] * a + out[2] * (1 - a)),
        Math.max(out[3], c[3]),
      ];
    }
    return out;
  };
}

const size = 64;
const mid = (size - 1) / 2;

writePng(
  join(root, 'public/assets/player.png'),
  size,
  size,
  circle(mid, mid, 14, [94, 200, 255, 255]),
);

writePng(
  join(root, 'public/assets/objects/tree.png'),
  size,
  size,
  compose([
    circle(mid, 48, 6, [110, 70, 40, 255]),
    circle(mid, 28, 18, [46, 140, 60, 255]),
    circle(mid - 6, 22, 10, [56, 160, 70, 255]),
  ]),
);

writePng(
  join(root, 'public/assets/objects/rock.png'),
  size,
  size,
  compose([
    circle(mid, mid + 4, 16, [120, 120, 125, 255]),
    circle(mid - 8, mid, 10, [145, 145, 150, 255]),
    circle(mid + 8, mid + 2, 9, [100, 100, 105, 255]),
  ]),
);

writePng(
  join(root, 'public/assets/objects/mineral.png'),
  size,
  size,
  compose([
    circle(mid, mid + 6, 12, [90, 70, 130, 255]),
    circle(mid, mid - 4, 10, [170, 90, 220, 255]),
    circle(mid + 4, mid - 10, 5, [220, 180, 255, 255]),
  ]),
);

console.log('Wrote placeholder PNGs to public/assets/');
