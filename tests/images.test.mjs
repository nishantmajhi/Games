import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROOT, read, tags, meta, localPath, srcsetUrls } from './helpers/html.mjs';
import { imageSize, icoSizes } from './helpers/images.mjs';

const html = read('index.html');
const all = tags(html);
const file = (p) => path.join(ROOT, p);

test('every <img> declares the width and height of the file it shows', () => {
  for (const img of all.filter((t) => t.name === 'img')) {
    const src = localPath(img.attrs.src);
    const actual = imageSize(file(src));
    const w = Number(img.attrs.width);
    const h = Number(img.attrs.height);
    assert.ok(w > 0 && h > 0, `${src} has width and height attributes`);
    if (src.startsWith('assets/shots/')) {
      assert.deepEqual([actual.width, actual.height], [w, h], src);
    } else {
      // App icons are drawn smaller than their files: same shape, never upscaled.
      assert.equal(actual.width / actual.height, w / h, `${src} aspect ratio`);
      assert.ok(actual.width >= w, `${src} is at least ${w}px wide`);
    }
  }
});

test('srcset width descriptors match the files they name', () => {
  for (const img of all.filter((t) => t.name === 'img' && t.attrs.srcset)) {
    for (const part of img.attrs.srcset.split(',')) {
      const [url, descriptor] = part.trim().split(/\s+/);
      assert.match(descriptor, /^\d+w$/);
      assert.equal(imageSize(file(url)).width, parseInt(descriptor, 10), url);
    }
  }
});

test('every screenshot has a full-size file and a thumbnail at the expected sizes', () => {
  const shots = readdirSync(file('assets/shots'));
  const full = shots.filter((f) => !/-\d+\.webp$/.test(f));
  assert.ok(full.length > 0);
  for (const name of full) {
    assert.match(name, /\.webp$/);
    const base = name.slice(0, -5);
    const size = imageSize(file(`assets/shots/${name}`));
    const portrait = size.height > size.width;
    assert.deepEqual([size.width, size.height], portrait ? [720, 1280] : [1280, 720], name);
    const thumb = `${base}-${portrait ? 360 : 640}.webp`;
    assert.ok(shots.includes(thumb), `${thumb} exists`);
    const t = imageSize(file(`assets/shots/${thumb}`));
    assert.deepEqual([t.width, t.height], portrait ? [360, 640] : [640, 360], thumb);
  }
  assert.equal(shots.length, full.length * 2, 'no thumbnail without a full-size file');
});

test('every screenshot in assets/shots is used by the page', () => {
  const used = new Set();
  for (const t of all) {
    if (t.attrs.src) used.add(localPath(t.attrs.src));
    if (t.attrs.href) used.add(localPath(t.attrs.href));
    if (t.attrs.srcset) srcsetUrls(t.attrs.srcset).forEach((u) => used.add(localPath(u)));
  }
  const thumbs = all.filter((t) => t.attrs['data-shot']).map((t) => t.attrs['data-shot']);
  for (const shot of thumbs) used.add(`assets/shots/${shot}.webp`);
  const unused = readdirSync(file('assets/shots')).map((f) => `assets/shots/${f}`).filter((f) => !used.has(f));
  assert.deepEqual(unused, []);
});

test('the Open Graph image is a 1200x630 JPEG small enough for every link preview', () => {
  const url = meta(html, 'og:image');
  assert.match(url, /^https:\/\//, 'og:image must be an absolute URL');
  const p = localPath(url);
  assert.equal(p, 'assets/og-image.jpg');
  const size = imageSize(file(p));
  assert.deepEqual([size.width, size.height], [1200, 630]);
  assert.equal(meta(html, 'og:image:width'), String(size.width));
  assert.equal(meta(html, 'og:image:height'), String(size.height));
  // WhatsApp drops previews over about 300 KB; Facebook and X allow far more.
  assert.ok(statSync(file(p)).size < 300 * 1024, 'og-image.jpg is under 300 KB');
});

test('favicons are the sizes their links declare', () => {
  const sizes = icoSizes(file('favicon.ico')).map((s) => `${s.width}x${s.height}`);
  for (const needed of ['16x16', '32x32', '48x48']) assert.ok(sizes.includes(needed), `favicon.ico has ${needed}`);
  for (const link of all.filter((t) => t.name === 'link' && t.attrs.rel === 'icon')) {
    const p = localPath(link.attrs.href);
    if (link.attrs.sizes && link.attrs.sizes !== 'any') {
      const s = imageSize(file(p));
      assert.equal(`${s.width}x${s.height}`, link.attrs.sizes, p);
    }
    if (link.attrs.type) {
      const ext = path.extname(p);
      assert.equal(link.attrs.type, { '.svg': 'image/svg+xml', '.png': 'image/png' }[ext], p);
    }
  }
});
