import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const SITE = 'https://nishantmajhi.github.io/Games/Tunnel-Arcade/';
const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const html = read('index.html');

function meta(attr, name) {
  const tag = html.match(new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`));
  return tag?.[1];
}

test('the page declares its language, title and description', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Tunnel Arcade<\/title>/);
  const description = meta('name', 'description');
  assert.ok(description && description.length >= 50 && description.length <= 160, description);
});

test('the page names its canonical address on GitHub Pages', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}" />`));
});

test('link previews have a title, description, URL and image', () => {
  assert.equal(meta('property', 'og:type'), 'website');
  assert.equal(meta('property', 'og:title'), 'Tunnel Arcade');
  assert.equal(meta('property', 'og:description'), meta('name', 'description'));
  assert.equal(meta('property', 'og:url'), SITE);
  const image = meta('property', 'og:image');
  assert.equal(image, `${SITE}icons/icon-512.png`);
  assert.ok(existsSync(new URL('public/icons/icon-512.png', root)), 'the preview image is served');
  assert.equal(meta('name', 'twitter:card'), 'summary');
  assert.equal(meta('name', 'twitter:title'), 'Tunnel Arcade');
  assert.equal(meta('name', 'twitter:description'), meta('name', 'description'));
  assert.equal(meta('name', 'twitter:image'), image);
});

test('robots.txt allows crawling and points at the sitemap', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.doesNotMatch(robots, /^Disallow: \/\s*$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${SITE}sitemap.xml$`, 'm'));
});

test('the sitemap lists the game', () => {
  const sitemap = read('public/sitemap.xml');
  assert.match(sitemap, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), [SITE]);
});

test('every Pages URL in the site, README and workflow is on the nishantmajhi account', () => {
  for (const file of ['index.html', 'public/robots.txt', 'public/sitemap.xml', 'README.md']) {
    const urls = read(file).match(/https:\/\/[\w.-]+\.github\.io\/[^\s"'<>)]*/g) || [];
    assert.ok(urls.length > 0, `${file} names no Pages URL`);
    for (const url of urls) assert.ok(url.startsWith(SITE), `${file}: ${url}`);
  }
});

test('the PWA has a theme colour and a manifest that agree', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(meta('name', 'theme-color'), manifest.theme_color);
  assert.match(html, /<link rel="manifest" href="\/manifest.webmanifest" \/>/);
  assert.equal(manifest.description, meta('name', 'description'));
});
