import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SITE = 'https://nishantmajhi.github.io/Games/Hostile-Horizon/';
const html = read('index.html');
const meta = (attr, name) => {
  const m = html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`));
  return m && m[1];
};

test('the page declares its language, title and description', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>Hostile Horizon<\/title>/);
  assert.ok(meta('name', 'description').length > 50);
});

test('canonical, Open Graph, sitemap and robots all point at the Pages URL', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}" />`));
  assert.equal(meta('property', 'og:url'), SITE);
  assert.ok(meta('property', 'og:image').startsWith(SITE));
  assert.ok(meta('name', 'twitter:image').startsWith(SITE));
  assert.match(read('public/sitemap.xml'), new RegExp(`<loc>${SITE}</loc>`));
  assert.match(read('public/robots.txt'), new RegExp(`Sitemap: ${SITE}sitemap.xml`));
});

test('every Pages URL in the site, README and workflow is on the nishantmajhi account', () => {
  for (const file of ['index.html', 'public/robots.txt', 'public/sitemap.xml', 'README.md']) {
    const urls = read(file).match(/https:\/\/[\w.-]+\.github\.io\/[^\s"'<)]*/g) || [];
    assert.ok(urls.length > 0, `${file} names no Pages URL`);
    for (const url of urls) assert.ok(url.startsWith(SITE), `${file}: ${url}`);
  }
});

test('the social preview image exists', () => {
  const image = meta('property', 'og:image').slice(SITE.length);
  assert.ok(readFileSync(new URL(`../public/${image}`, import.meta.url)).length > 0);
});

// The game is published from the Games repository, whose Pages workflow builds
// it into /Games/Hostile-Horizon/.
test('the Games Pages workflow builds for the /Games/Hostile-Horizon/ base path and tests first', () => {
  const wf = read('../.github/workflows/pages.yml');
  assert.match(wf, /BASE_PATH: \/Games\/Hostile-Horizon\//);
  assert.ok(wf.indexOf('npm test') < wf.indexOf('npm run build'));
  assert.match(wf, /actions\/deploy-pages@/);
});
