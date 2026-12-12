// sw.js: what it precaches, and how its install, activate and fetch handlers
// behave, run in a fake service-worker global (tests/worker.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, read } from './helpers.mjs';
import { BASE, loadWorker } from './worker.mjs';

const OFFLINE = () => {
  throw new TypeError('Failed to fetch');
};
const assets = () => loadWorker().run('ASSETS');
const cacheName = (worker) => worker.run('CACHE');

async function installed(network) {
  const worker = loadWorker({ network: network ?? ((req) => new Response(`file ${new URL(req.url).pathname}`)) });
  await worker.lifecycle('install');
  await worker.lifecycle('activate');
  return worker;
}

// Every file the app loads: the page, what it links, and the module graph from main.js.
function filesTheAppLoads() {
  const files = new Set(['index.html']);
  const html = read('index.html');
  for (const m of html.matchAll(/(?:href|src)="([^"#:]+)"/g)) files.add(m[1]);
  for (const icon of JSON.parse(read('manifest.webmanifest')).icons) files.add(icon.src);
  const queue = ['src/main.js'];
  while (queue.length) {
    const file = queue.pop();
    for (const m of read(file).matchAll(/^import\s[^'"]*['"](\.[^'"]+)['"]/gm)) {
      const dep = join(file, '..', m[1]).replaceAll('\\', '/');
      if (!files.has(dep)) queue.push(dep);
      files.add(dep);
    }
  }
  return files;
}

test('the precache list holds every file the app loads, and nothing that does not exist', () => {
  const list = assets().map((a) => a.replace(/^\.\//, ''));
  for (const file of filesTheAppLoads()) assert.ok(list.includes(file), `${file} is loaded but not precached`);
  for (const file of list) {
    if (file) assert.ok(existsSync(join(ROOT, file)), `${file} is precached but does not exist`);
  }
  assert.ok(list.includes(''), 'the start URL itself');
  assert.equal(new Set(list).size, list.length, 'no duplicates');
});

test('every module in src/ and every icon is precached, so the game works offline', () => {
  const list = assets();
  for (const dir of ['src', 'icons']) {
    for (const f of readdirSync(join(ROOT, dir))) assert.ok(list.includes(`./${dir}/${f}`), `${dir}/${f}`);
  }
});

test('install caches every precached file and takes over without waiting', async () => {
  const worker = await installed();
  const cache = worker.stores.get(cacheName(worker));
  for (const file of assets()) assert.ok(cache.entries.has(new URL(file, BASE).href), file);
  assert.equal(worker.calls.skipWaiting, 1);
  assert.equal(worker.calls.claim, 1);
});

test('regression: install fetches past the HTTP cache', async () => {
  // addAll with plain URLs may be answered from the browser's HTTP cache
  // (GitHub Pages sends max-age=600), so a new version's cache could be
  // filled with the previous deploy's files.
  const worker = loadWorker();
  await worker.lifecycle('install');
  assert.equal(worker.networkLog.length, assets().length);
  assert.deepEqual([...new Set(worker.networkLog.map((r) => r.cache))], ['reload']);
});

test('install fails if a file cannot be fetched, so a broken deploy never takes over', async () => {
  const worker = loadWorker({
    network: (req) => (req.url.endsWith('cards.js') ? new Response('', { status: 404 }) : new Response('x')),
  });
  await assert.rejects(worker.lifecycle('install'));
});

test('activate deletes older torrondola caches and leaves other apps on the same origin alone', async () => {
  // Every project site on a github.io account shares one origin, and so one CacheStorage.
  const worker = loadWorker({
    caches: {
      'torrondola-v8': { [`${BASE}src/game.js`]: new Response('old') },
      'torrondola-v9': {},
      'another-app-v3': {},
    },
  });
  await worker.lifecycle('install');
  await worker.lifecycle('activate');
  assert.deepEqual([...worker.stores.keys()].sort(), ['another-app-v3', cacheName(worker)].sort());
});

test('a cached file is served at once and refreshed in the background', async () => {
  let version = 'v1';
  const worker = await installed((req) => new Response(`${version} ${new URL(req.url).pathname}`));
  version = 'v2';
  const first = await worker.dispatchFetch(worker.get('src/game.js'));
  assert.equal(await first.response.text(), 'v1 /torrondola/src/game.js');
  const second = await worker.dispatchFetch(worker.get('src/game.js'));
  assert.equal(await second.response.text(), 'v2 /torrondola/src/game.js');
});

test('a query string does not miss the cache', async () => {
  const worker = await installed();
  const { response } = await worker.dispatchFetch(worker.get('src/game.js?v=2'));
  assert.equal(await response.text(), 'file /torrondola/src/game.js');
});

test('offline, the app opens from the cache, including from a link with a query string', async () => {
  let online = true;
  const worker = await installed((req) => (online ? new Response(`file ${new URL(req.url).pathname}`) : OFFLINE()));
  online = false;
  for (const path of ['', 'index.html?utm_source=homescreen', 'src/main.js']) {
    const { response } = await worker.dispatchFetch(path.startsWith('src') ? worker.get(path) : worker.navigate(path));
    assert.equal(response.status, 200, path);
  }
  const { response } = await worker.dispatchFetch(worker.navigate('somewhere/else'));
  assert.equal(await response.text(), 'file /torrondola/index.html', 'an unknown page falls back to the app');
});

test('offline, a file that was never cached is a network error', async () => {
  let online = true;
  const worker = await installed((req) => (online ? new Response('x') : OFFLINE()));
  online = false;
  const { response } = await worker.dispatchFetch(worker.get('nowhere.png'));
  assert.equal(response.type, 'error');
});

test('an error response is passed through and never stored', async () => {
  let failing = false;
  const worker = await installed((req) =>
    failing ? new Response('oops', { status: 500 }) : new Response(`file ${new URL(req.url).pathname}`),
  );
  failing = true;
  const fresh = await worker.dispatchFetch(worker.get('late.png'));
  assert.equal(fresh.response.status, 500);
  assert.equal(await worker.stores.get(cacheName(worker)).match(`${BASE}late.png`), undefined);
  await worker.dispatchFetch(worker.get('src/game.js'));
  const kept = await worker.stores.get(cacheName(worker)).match(`${BASE}src/game.js`);
  assert.equal(await kept.text(), 'file /torrondola/src/game.js', 'a 500 does not replace a good copy');
});

test('requests other than same-origin GETs are left to the browser', async () => {
  const worker = await installed();
  const post = await worker.dispatchFetch(new Request(`${BASE}x`, { method: 'POST', body: 'x' }));
  assert.equal(post.handled, false);
  const other = await worker.dispatchFetch(new Request('https://elsewhere.example/a.js'));
  assert.equal(other.handled, false);
});
