// The install metadata and the icons it points at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, read } from './helpers.mjs';

const manifest = JSON.parse(read('manifest.webmanifest'));
const png = (rel) => readFileSync(join(ROOT, rel));
const size = (buf) => [buf.readUInt32BE(16), buf.readUInt32BE(20)];

test('every manifest icon is a PNG of the size it claims, with a maskable one', () => {
  for (const icon of manifest.icons) {
    const buf = png(icon.src);
    assert.equal(buf.subarray(1, 4).toString(), 'PNG', icon.src);
    const [w, h] = icon.sizes.split('x').map(Number);
    assert.deepEqual(size(buf), [w, h], icon.src);
  }
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
});

test('the icons index.html links are the sizes it says', () => {
  const html = read('index.html');
  const favicon = /<link rel="icon" type="image\/png" sizes="(\d+)x\1" href="([^"]+)">/.exec(html);
  assert.ok(favicon);
  assert.deepEqual(size(png(favicon[2])), [Number(favicon[1]), Number(favicon[1])]);
  const touch = /<link rel="apple-touch-icon" href="([^"]+)">/.exec(html);
  assert.ok(touch);
  png(touch[1]);
});

test('the manifest stays inside the folder it is served from, so it works as a project site', () => {
  for (const key of ['id', 'start_url', 'scope']) assert.equal(manifest[key], './', key);
  for (const icon of manifest.icons) assert.ok(!icon.src.startsWith('/'), icon.src);
});

test('the page and the manifest agree on colours and name', () => {
  const html = read('index.html');
  assert.match(html, new RegExp(`<meta name="theme-color" content="${manifest.theme_color}">`));
  assert.match(html, new RegExp(`<meta name="apple-mobile-web-app-title" content="${manifest.short_name}">`));
});

test('the icons in icons/ are what tools/make-icons.mjs draws today', () => {
  const dir = mkdtempSync(join(tmpdir(), 'torrondola-icons-'));
  try {
    cpSync(join(ROOT, 'tools'), join(dir, 'tools'), { recursive: true });
    execFileSync(process.execPath, [join(dir, 'tools', 'make-icons.mjs')], { stdio: 'pipe' });
    for (const name of ['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
      assert.ok(readFileSync(join(dir, 'icons', name)).equals(png(`icons/${name}`)), name);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
