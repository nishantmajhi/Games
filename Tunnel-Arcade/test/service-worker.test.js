import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderServiceWorker } from '../scripts/service-worker.mjs';

const TEMPLATE = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
const file = (path, text = path) => ({ path, data: Buffer.from(text) });

function assetsOf(sw) {
  return JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1]);
}
const versionOf = (sw) => sw.match(/const CACHE = 'tunnel-arcade-([0-9a-f]+)'/)[1];

test('the template has each placeholder exactly once', () => {
  assert.equal(TEMPLATE.split('__VERSION__').length, 2);
  assert.equal(TEMPLATE.split('__ASSETS__').length, 2);
});

test('every built file is precached, plus the start URL, sorted', () => {
  const sw = renderServiceWorker(TEMPLATE, [
    file('index.html'),
    file('assets/index-abc.js'),
    file('icons/icon-192.png'),
    file('assets/index-abc.css'),
  ]);
  assert.deepEqual(assetsOf(sw), [
    './',
    './assets/index-abc.css',
    './assets/index-abc.js',
    './icons/icon-192.png',
    './index.html',
  ]);
  assert.ok(!sw.includes('__VERSION__') && !sw.includes('__ASSETS__'));
});

test('the service worker itself and source maps are not precached', () => {
  const sw = renderServiceWorker(TEMPLATE, [file('sw.js'), file('assets/a.js'), file('assets/a.js.map')]);
  assert.deepEqual(assetsOf(sw), ['./', './assets/a.js']);
});

test('the cache name changes when any file changes, and only then', () => {
  const build = [file('index.html', '<html>'), file('assets/a.js', 'one')];
  const v1 = versionOf(renderServiceWorker(TEMPLATE, build));
  const v2 = versionOf(renderServiceWorker(TEMPLATE, [...build].reverse()));
  const v3 = versionOf(renderServiceWorker(TEMPLATE, [file('index.html', '<html>'), file('assets/a.js', 'two')]));
  assert.match(v1, /^[0-9a-f]{12}$/);
  assert.equal(v1, v2, 'file order on disk must not matter');
  assert.notEqual(v1, v3);
});

test('file names are inserted literally', () => {
  const sw = renderServiceWorker(TEMPLATE, [file("odd-$&-$'.png")]);
  assert.deepEqual(assetsOf(sw), ['./', "./odd-$&-$'.png"]);
});

test('the generated worker only claims its own caches', () => {
  const sw = renderServiceWorker(TEMPLATE, [file('index.html')]);
  const own = new RegExp(sw.match(/const OWN_CACHES = \/(.+)\/;/)[1]);
  assert.ok(own.test(`tunnel-arcade-${versionOf(sw)}`));
  assert.ok(own.test('tunnel-trouble-0123456789ab'), 'caches from before the rename are cleaned up');
  assert.ok(!own.test('some-other-app-v1'));
});
