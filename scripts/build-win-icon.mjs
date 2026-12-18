import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const BUILD_DIR = path.join(ROOT, "build");
fs.mkdirSync(BUILD_DIR, { recursive: true });

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeDib32(size, rgba) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const andRowStride = Math.ceil(size / 32) * 4;
  const andSize = andRowStride * size;
  const dib = Buffer.alloc(headerSize + xorSize + andSize, 0);

  dib.writeUInt32LE(headerSize, 0);
  dib.writeInt32LE(size, 4);
  dib.writeInt32LE(size * 2, 8);
  dib.writeUInt16LE(1, 12);
  dib.writeUInt16LE(32, 14);
  dib.writeUInt32LE(0, 16);
  dib.writeUInt32LE(xorSize, 20);

  // Bottom-up BGRA XOR mask
  let xorOffset = headerSize;
  for (let y = size - 1; y >= 0; y--) {
    for (let x = 0; x < size; x++) {
      const src = (y * size + x) * 4;
      dib[xorOffset++] = rgba[src + 2]; // B
      dib[xorOffset++] = rgba[src + 1]; // G
      dib[xorOffset++] = rgba[src];     // R
      dib[xorOffset++] = rgba[src + 3]; // A
    }
  }

  // Bottom-up 1bpp AND mask (1 = transparent, 0 = opaque)
  const andBase = headerSize + xorSize;
  for (let y = size - 1; y >= 0; y--) {
    const dstRow = (size - 1 - y) * andRowStride;
    for (let x = 0; x < size; x++) {
      const alpha = rgba[(y * size + x) * 4 + 3];
      if (alpha === 0) {
        const byteIdx = andBase + dstRow + (x >> 3);
        dib[byteIdx] |= 0x80 >> (x & 7);
      }
    }
  }

  return dib;
}

function hexToRgba(hex, a = 255) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    a,
  ];
}

function renderCabinetIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const bg = hexToRgba("#070c15");
  const outerRim = hexToRgba("#1e3a5f");
  const panelBg = hexToRgba("#111b29");
  const sky = hexToRgba("#38bdf8");
  const teal = hexToRgba("#2dd4bf");
  const amber = hexToRgba("#f5b33c");
  const orange = hexToRgba("#fb923c");

  const setPx = (x, y, col) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (y * size + x) * 4;
    const a = col[3] / 255;
    if (a >= 0.999) {
      buf[idx] = col[0];
      buf[idx + 1] = col[1];
      buf[idx + 2] = col[2];
      buf[idx + 3] = 255;
    } else if (a > 0) {
      const inv = 1 - a;
      buf[idx] = Math.round(col[0] * a + buf[idx] * inv);
      buf[idx + 1] = Math.round(col[1] * a + buf[idx + 1] * inv);
      buf[idx + 2] = Math.round(col[2] * a + buf[idx + 2] * inv);
      buf[idx + 3] = 255;
    }
  };

  const inRoundedRect = (x, y, rx, ry, rw, rh, rad) => {
    if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) return false;
    const cx = x < rx + rad ? rx + rad : x >= rx + rw - rad ? rx + rw - rad - 1 : x;
    const cy = y < ry + rad ? ry + rad : y >= ry + rh - rad ? ry + rh - rad - 1 : y;
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= rad * rad;
  };

  const fillRect = (rx, ry, rw, rh, col) => {
    const x0 = Math.max(0, Math.round(rx));
    const y0 = Math.max(0, Math.round(ry));
    const x1 = Math.min(size, Math.round(rx + rw));
    const y1 = Math.min(size, Math.round(ry + rh));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) setPx(x, y, col);
    }
  };

  // Rounded dark CAD badge background
  const pad = Math.max(1, Math.round(size * 0.03));
  const rad = Math.max(3, Math.round(size * 0.18));
  const strokeW = Math.max(1, Math.round(size * 0.025));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inRoundedRect(x, y, pad, pad, size - pad * 2, size - pad * 2, rad)) {
        const inner = inRoundedRect(
          x,
          y,
          pad + strokeW,
          pad + strokeW,
          size - (pad + strokeW) * 2,
          size - (pad + strokeW) * 2,
          Math.max(1, rad - strokeW),
        );
        setPx(x, y, inner ? bg : outerRim);
      }
    }
  }

  // Cabinet blueprint box
  const u = size / 512;
  const cx = 92 * u;
  const cy = 114 * u;
  const cw = 328 * u;
  const ch = 280 * u;
  const border = Math.max(2, Math.round(16 * u));

  // Inner dark fill
  fillRect(cx, cy, cw, ch, panelBg);

  // Subtle colored quadrant zones inside cabinet (blue, teal, amber)
  fillRect(cx + border, cy + border, (cw - border * 2) * 0.5, (ch - border * 2) * 0.36, [23, 50, 88, 255]);
  fillRect(cx + border + (cw - border * 2) * 0.5, cy + border, (cw - border * 2) * 0.5, (ch - border * 2) * 0.36, [18, 73, 71, 255]);
  fillRect(cx + border, cy + border + (ch - border * 2) * 0.36, cw - border * 2, (ch - border * 2) * 0.32, [27, 46, 71, 255]);
  fillRect(cx + border, cy + border + (ch - border * 2) * 0.68, cw - border * 2, (ch - border * 2) * 0.32, [87, 55, 14, 255]);

  // Cabinet divisions (horizontal shelves + vertical dividers)
  const divW = Math.max(1, Math.round(12 * u));
  fillRect(cx, cy + 104 * u, cw, divW, amber);
  fillRect(cx, cy + 196 * u, cw, divW, amber);
  fillRect(cx + 82 * u, cy, divW, ch, sky);
  fillRect(cx + 164 * u, cy, divW, ch, teal);
  fillRect(cx + 246 * u, cy, divW, ch, sky);

  // Outer glowing sky-amber frame
  fillRect(cx, cy, cw, border, amber);
  fillRect(cx, cy + ch - border, cw, border, amber);
  fillRect(cx, cy, border, ch, amber);
  fillRect(cx + cw - border, cy, border, ch, amber);

  // CNC spindle router dot at bottom center
  const spCx = 256 * u;
  const spCy = 398 * u;
  const spR = Math.max(2, 28 * u);
  for (let y = Math.floor(spCy - spR); y <= Math.ceil(spCy + spR); y++) {
    for (let x = Math.floor(spCx - spR); x <= Math.ceil(spCx + spR); x++) {
      const dist = Math.hypot(x - spCx, y - spCy);
      if (dist <= spR) {
        setPx(x, y, dist <= spR * 0.55 ? orange : amber);
      }
    }
  }

  return buf;
}

function buildIco(icoEntries) {
  // icoEntries: [{ size, data }]
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(icoEntries.length, 4);

  const dirEntries = [];
  let offset = 6 + icoEntries.length * 16;

  for (const entry of icoEntries) {
    const dir = Buffer.alloc(16);
    dir[0] = entry.size >= 256 ? 0 : entry.size;
    dir[1] = entry.size >= 256 ? 0 : entry.size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(entry.data.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += entry.data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...icoEntries.map((e) => e.data)]);
}

const sizes = [16, 32, 48, 256];
const rgbaFrames = sizes.map((size) => ({ size, rgba: renderCabinetIconRgba(size) }));
const icoEntries = rgbaFrames.map(({ size, rgba }) => ({
  size,
  data: size >= 256 ? encodePng(size, size, rgba) : encodeDib32(size, rgba),
}));
const png256Entry = rgbaFrames.find((f) => f.size === 256);
const png256 = encodePng(256, 256, png256Entry.rgba);
const ico = buildIco(icoEntries);

const outPng = path.join(BUILD_DIR, "icon.png");
const outIco = path.join(BUILD_DIR, "icon.ico");
fs.writeFileSync(outPng, png256);
fs.writeFileSync(outIco, ico);

console.log(`Generated desktop icons: build/icon.png (${png256.length} bytes), build/icon.ico (${ico.length} bytes)`);
