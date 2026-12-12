// The showcase is served from https://nishantmajhi.github.io/Games/, not from
// the domain root. A root-relative path such as /assets/x.png would resolve
// to the domain root and miss, so every reference is resolved against the
// published address the way a browser would, and must land on a published
// file under /Games/ or on one of the games in its subfolders.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT, SITE, read, tags, references } from './helpers/html.mjs';
import { GAMES } from './helpers/games.mjs';

const require = createRequire(import.meta.url);
const { shotSources } = require('../js/gallery.js');

const html = read('index.html');
const site = new URL(SITE);
const demos = new Set(GAMES.map((g) => g.url));
const staged = read('.github/workflows/pages.yml').match(/cp -r ([^\n]+) _site\//)[1].trim().split(/\s+/);

// Where a reference ends up, as a file in the repository, or null when it
// leaves the domain or is one of the games.
function landing(url) {
  const to = new URL(url, SITE);
  if (to.origin !== site.origin || demos.has(to.href)) return null;
  assert.ok(to.pathname.startsWith(site.pathname), `${url} resolves to ${to.href}, outside ${SITE}`);
  return decodeURIComponent(to.pathname.slice(site.pathname.length)) || 'index.html';
}

function assertPublished(url) {
  const file = landing(url);
  if (file === null) return;
  const full = path.join(ROOT, file);
  assert.ok(existsSync(full) && statSync(full).isFile(), `${url} -> ${file} does not exist`);
  assert.ok(staged.some((p) => file === p || file.startsWith(`${p}/`)), `${file} is not published`);
}

test('every link, image and meta image on the page resolves inside /Games/', () => {
  const refs = references(html);
  assert.ok(refs.length > 0);
  for (const { url } of refs) assertPublished(url);
});

test('every screenshot the gallery script loads resolves inside /Games/', () => {
  const shots = tags(html).filter((t) => t.attrs['data-shot']);
  assert.ok(shots.length > 0);
  for (const sizes of [[], ['360', '720']]) {
    for (const t of shots) {
      const s = shotSources(t.attrs['data-shot'], ...sizes);
      for (const url of [s.src, s.href, ...s.srcset.split(',').map((p) => p.trim().split(/\s+/)[0])]) {
        const to = new URL(url, SITE);
        assert.ok(to.href.startsWith(SITE), `${url} resolves to ${to.href}`);
      }
    }
  }
});

test('the sitemap and robots.txt are published at the showcase root, where the domain robots.txt looks', () => {
  for (const file of ['sitemap.xml', 'robots.txt']) assert.ok(staged.includes(file), `${file} is published`);
  assert.equal(landing(`${SITE}sitemap.xml`), 'sitemap.xml');
});
