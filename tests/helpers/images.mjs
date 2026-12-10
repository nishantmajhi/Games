// Reads the pixel size of the image formats this site uses straight from the
// file header, so the tests need no image library.

import { readFileSync } from 'node:fs';

function png(buf) {
  if (buf.toString('latin1', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function jpeg(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const length = buf.readUInt16BE(i + 2);
    // SOF0-SOF15 carry the frame size, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
    }
    i += 2 + length;
  }
  return null;
}

function webp(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('latin1', 12, 16);
  if (chunk === 'VP8X') {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  if (chunk === 'VP8 ') {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  return null;
}

function svg(buf) {
  const text = buf.toString('utf8');
  if (!/<svg[\s>]/.test(text)) return null;
  const tag = text.match(/<svg[^>]*>/)[0];
  const attr = (name) => {
    const m = tag.match(new RegExp(`\\s${name}="([\\d.]+)(px)?"`));
    return m ? Number(m[1]) : null;
  };
  const viewBox = tag.match(/viewBox="([^"]+)"/);
  const box = viewBox ? viewBox[1].trim().split(/[\s,]+/).map(Number) : null;
  return { width: attr('width') ?? box?.[2] ?? null, height: attr('height') ?? box?.[3] ?? null, viewBox: box };
}

export function imageSize(file) {
  const buf = readFileSync(file);
  const size = png(buf) ?? jpeg(buf) ?? webp(buf) ?? svg(buf);
  if (!size) throw new Error(`unrecognised image format: ${file}`);
  return size;
}

// The sizes stored in an .ico directory. A stored 0 means 256.
export function icoSizes(file) {
  const buf = readFileSync(file);
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) throw new Error(`not an .ico file: ${file}`);
  const count = buf.readUInt16LE(4);
  const sizes = [];
  for (let n = 0; n < count; n++) {
    const entry = 6 + n * 16;
    sizes.push({ width: buf[entry] || 256, height: buf[entry + 1] || 256 });
  }
  return sizes;
}
