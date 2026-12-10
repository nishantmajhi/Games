import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, read, tags, references, localPath, textOf } from './helpers/html.mjs';
import { GAMES } from './helpers/games.mjs';

const html = read('index.html');
const all = tags(html);
const refs = references(html);
const demoUrls = new Set(GAMES.map((g) => g.demo));

test('every local link and image resolves to a file in the repository', () => {
  const missing = [];
  for (const { tag, attr, url } of refs) {
    if (demoUrls.has(url)) continue;
    const file = localPath(url);
    if (file === null) continue;
    const full = path.join(ROOT, file);
    if (!existsSync(full) || !statSync(full).isFile()) missing.push(`<${tag} ${attr}="${url}">`);
  }
  assert.deepEqual(missing, []);
});

test('local paths are relative, so the page also works opened from disk', () => {
  const rooted = refs.filter((r) => r.url.startsWith('/') && !r.url.startsWith('//')).map((r) => r.url);
  assert.deepEqual(rooted, []);
});

test('in-page links and aria references point at elements that exist', () => {
  const ids = all.map((t) => t.attrs.id).filter(Boolean);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], 'duplicate ids');
  const idSet = new Set(ids);
  for (const t of all) {
    if (t.attrs.href?.startsWith('#')) assert.ok(idSet.has(t.attrs.href.slice(1)), `href ${t.attrs.href}`);
    for (const attr of ['aria-labelledby', 'aria-describedby']) {
      for (const id of (t.attrs[attr] || '').split(/\s+/).filter(Boolean)) {
        assert.ok(idSet.has(id), `${attr}="${id}"`);
      }
    }
  }
});

test('every external link goes somewhere expected', () => {
  const allowed = new Set([
    ...GAMES.flatMap((g) => [g.demo, g.source]),
    SITE,
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
  ]);
  const unexpected = refs
    .filter((r) => /^https?:/.test(r.url) && !r.url.startsWith('https://fonts.googleapis.com/css2?'))
    .filter((r) => !allowed.has(r.url) && localPath(r.url) === null)
    .map((r) => r.url);
  assert.deepEqual(unexpected, []);
  assert.ok(refs.every((r) => !r.url.startsWith('http:')), 'no plain-http links');
});

function article(id) {
  const open = all.find((t) => t.name === 'article' && t.attrs.id === id);
  assert.ok(open, `article #${id} exists`);
  return html.slice(open.index, html.indexOf('</article>', open.end));
}

for (const game of GAMES) {
  test(`${game.name}: Play and Source code buttons point at the right demo and repository`, () => {
    const body = article(game.id);
    const links = tags(body).filter((t) => t.name === 'a' && /\bbtn\b/.test(t.attrs.class || ''));
    const hrefs = links.map((l) => l.attrs.href);
    assert.deepEqual(hrefs, [game.demo, game.source]);

    const play = body.slice(links[0].end, body.indexOf('</a>', links[0].end));
    assert.equal(textOf(play), `▶ Play ${game.name}`);
    assert.match(body, new RegExp(`<h3 id="[^"]+">${game.name}</h3>`));
  });
}

test('the hero has one Play button per game, in page order, matching the article buttons', () => {
  const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  const hero = tags(header).filter((t) => t.name === 'a').map((t) => t.attrs.href);
  assert.deepEqual(hero, GAMES.map((g) => g.demo));

  const articleOrder = all.filter((t) => t.name === 'article').map((t) => t.attrs.id);
  assert.deepEqual(articleOrder, GAMES.map((g) => g.id));
});

test('external demo and repository URLs are well formed', () => {
  for (const g of GAMES) {
    assert.match(g.demo, /^https:\/\/nishantmajhi\.github\.io\/[A-Za-z0-9_.-]+\/$/);
    assert.match(g.source, /^https:\/\/github\.com\/nishantmajhi\/[A-Za-z0-9_.-]+$/);
    assert.equal(new URL(g.demo).pathname.slice(1, -1), new URL(g.source).pathname.split('/')[2],
      'the demo path is the repository name');
  }
});
