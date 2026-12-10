import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, read, tags, meta, textOf } from './helpers/html.mjs';
import { GAMES } from './helpers/games.mjs';

const html = read('index.html');
const all = tags(html);

test('the page has a language, a title and a description of sensible length', () => {
  assert.equal(all.find((t) => t.name === 'html').attrs.lang, 'en');
  const title = textOf(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.ok(title.length >= 10 && title.length <= 60, `title "${title}"`);
  const description = meta(html, 'description');
  assert.ok(description.length >= 50 && description.length <= 300, 'meta description');
  for (const g of GAMES) assert.ok(description.includes(g.name), `description names ${g.name}`);
});

test('canonical and og:url are the showcase\'s project-site address', () => {
  assert.equal(SITE, 'https://nishantmajhi.github.io/games/');
  const canonical = all.find((t) => t.name === 'link' && t.attrs.rel === 'canonical');
  assert.equal(canonical.attrs.href, SITE);
  assert.equal(meta(html, 'og:url'), SITE);
});

test('Open Graph and Twitter card tags are complete and agree', () => {
  for (const key of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:image', 'og:image:alt']) {
    assert.ok(meta(html, key), `${key} is set`);
  }
  assert.equal(meta(html, 'twitter:card'), 'summary_large_image');
  assert.equal(meta(html, 'twitter:title'), meta(html, 'og:title'));
  assert.equal(meta(html, 'twitter:description'), meta(html, 'og:description'));
  assert.equal(meta(html, 'twitter:image'), meta(html, 'og:image'));
  assert.equal(meta(html, 'twitter:image:alt'), meta(html, 'og:image:alt'));
});

test('the page is not marked noindex: it is the public showcase', () => {
  assert.equal(meta(html, 'robots'), undefined);
});

test('overscroll bounce is off on the scrolling root', () => {
  const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const rule = style.match(/html,\s*body\s*\{([^}]*)\}/);
  assert.ok(rule, 'an html, body rule exists');
  assert.match(rule[1], /overscroll-behavior:\s*none/);
});

// The showcase is a project site under /games/, so crawlers never read this
// robots.txt: only the domain root's is read, and that one lives in the
// nishantmajhi.github.io repository, which disallows /secret-prompts/ and
// names this sitemap. The file is kept, harmless, blocking nothing.
test('robots.txt blocks nothing and names the sitemap', () => {
  const robots = read('robots.txt');
  const lines = robots.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.equal(lines[0], 'User-agent: *');
  assert.ok(!lines.some((l) => /^Disallow:\s*\S/.test(l)), 'nothing is disallowed');
  assert.ok(lines.includes(`Sitemap: ${SITE}sitemap.xml`));
});

// A sitemap may list only URLs under the path it is served from, so
// /games/sitemap.xml cannot list the games' own /Hostile-Horizon/ and so on.
// Each game has its own sitemap, which the root robots.txt names.
test('sitemap.xml lists the showcase, and nothing outside /games/', () => {
  const xml = read('sitemap.xml');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(xml.match(/<url>/g).length, locs.length, 'one <loc> per <url>');
  assert.deepEqual(locs, [SITE]);
});

test('every Pages and GitHub URL in the site, README and workflow is on the nishantmajhi account', () => {
  const demos = new Set(GAMES.map((g) => g.demo));
  const sources = new Set(GAMES.map((g) => g.source));
  for (const file of ['index.html', 'robots.txt', 'sitemap.xml', 'README.md', '.github/workflows/pages.yml']) {
    const text = read(file);
    const pages = text.match(/https:\/\/[\w.-]+\.github\.io\/[^\s"'<>)`]*/g) || [];
    assert.ok(pages.length > 0, `${file} names no Pages URL`);
    for (const url of pages) assert.ok(url.startsWith(SITE) || demos.has(url), `${file}: ${url}`);
    for (const url of text.match(/https:\/\/github\.com\/[^\s"'<>)`]*/g) || []) {
      assert.ok(sources.has(url) || url.startsWith('https://github.com/twitter/'), `${file}: ${url}`);
    }
  }
});

test('.nojekyll is present so Pages serves the files as they are', () => {
  assert.ok(existsSync(path.join(ROOT, '.nojekyll')));
});
