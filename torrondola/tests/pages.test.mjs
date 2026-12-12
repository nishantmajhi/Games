// The GitHub Pages workflow publishes a copy of the files it names, not the
// whole repository, so every file the service worker precaches must be in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './helpers.mjs';
import { loadWorker } from './worker.mjs';

// The game is published by the Games repository's workflow, into _site/torrondola/.
const workflow = read('../.github/workflows/pages.yml');
const staged = /cp -r ([^\n]+) \.\.\/_site\/torrondola\//.exec(workflow)[1].split(/\s+/);

const published = (file) => staged.some((s) => file === s || file.startsWith(`${s}/`));

test('every precached file is published', () => {
  for (const asset of loadWorker().run('ASSETS')) {
    const file = asset.replace(/^\.\//, '');
    if (file) assert.ok(published(file), `${file} is precached but not published`);
  }
});

test('robots.txt and sitemap.xml are published; tests, tools and notes are not', () => {
  for (const file of ['robots.txt', 'sitemap.xml']) assert.ok(published(file), file);
  for (const file of ['tests/sw.test.mjs', 'tools/make-icons.mjs', 'README.md', 'review.md', 'LICENSE']) {
    assert.ok(!published(file), file);
  }
});

test('the suite runs before anything is deployed', () => {
  assert.ok(workflow.indexOf('node --test') < workflow.indexOf('upload-pages-artifact'));
});
