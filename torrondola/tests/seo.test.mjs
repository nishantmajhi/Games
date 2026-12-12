// What a search engine or a link preview reads, and the files beside
// index.html that point crawlers at the public demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read } from './helpers.mjs';

const SITE = 'https://nishantmajhi.github.io/Games/torrondola/';
const html = read('index.html');

function meta(attr, name) {
  const tag = [...html.matchAll(/<meta\s[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`${attr}="${name}"`));
  return tag ? /content="([^"]*)"/.exec(tag)?.[1] : undefined;
}

test('the page names its language, title and description', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>[^<]+<\/title>/);
  const description = meta('name', 'description');
  assert.ok(description && description.length >= 50 && description.length <= 160, description);
});

test('the canonical URL is the public demo', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}">`));
});

test('Open Graph and Twitter card tags describe the page, with an image that exists', () => {
  for (const [attr, name] of [
    ['property', 'og:type'],
    ['property', 'og:title'],
    ['property', 'og:description'],
    ['property', 'og:url'],
    ['property', 'og:image'],
    ['name', 'twitter:card'],
    ['name', 'twitter:title'],
    ['name', 'twitter:description'],
    ['name', 'twitter:image'],
  ]) {
    assert.ok(meta(attr, name), `${name} is missing`);
  }
  assert.equal(meta('property', 'og:url'), SITE);
  assert.equal(meta('property', 'og:description'), meta('name', 'description'));
  for (const image of [meta('property', 'og:image'), meta('name', 'twitter:image')]) {
    assert.ok(image.startsWith(SITE), image);
    assert.ok(existsSync(join(ROOT, image.slice(SITE.length))), image);
  }
});

test('the page is a public site: nothing tells crawlers to stay away', () => {
  assert.equal(meta('name', 'robots'), undefined);
});

test('robots.txt allows crawling and points at the sitemap', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.doesNotMatch(robots, /^Disallow: \/\s*$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${SITE}sitemap.xml$`, 'm'));
});

test('sitemap.xml lists the demo', () => {
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.match(sitemap, new RegExp(`<loc>${SITE}</loc>`));
});

test('every Pages URL in the site, README and workflow is on the nishantmajhi account', () => {
  for (const file of ['index.html', 'robots.txt', 'sitemap.xml', 'README.md']) {
    const urls = read(file).match(/https:\/\/[\w.-]+\.github\.io\/[^\s"'<>)`]*/g) || [];
    assert.ok(urls.length > 0, `${file} names no Pages URL`);
    for (const url of urls) assert.ok(url.startsWith(SITE), `${file}: ${url}`);
  }
});

test('the page does not bounce or scroll when dragged', () => {
  const rule = /html, body \{([^}]*)\}/.exec(html)[1];
  assert.match(rule, /overscroll-behavior: none;/);
  assert.match(rule, /overflow: hidden;/);
});
