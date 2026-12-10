import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, read, references, localPath } from './helpers/html.mjs';
import { GAMES } from './helpers/games.mjs';

const workflow = read('.github/workflows/pages.yml');

// The paths the "Stage the site" step copies into _site.
function staged() {
  const m = workflow.match(/cp -r ([^\n]+) _site\//);
  assert.ok(m, 'pages.yml copies the site into _site/');
  return m[1].trim().split(/\s+/);
}

const isStaged = (file, list) => list.some((p) => file === p || file.startsWith(`${p}/`));

test('the deploy runs the test suite before it uploads anything', () => {
  const testAt = workflow.indexOf('run: node --test');
  assert.ok(testAt > 0, 'node --test runs');
  assert.ok(testAt < workflow.indexOf('upload-pages-artifact'));
  assert.match(workflow, /branches: \[main\]/);
});

test('every file the page uses is published', () => {
  const list = staged();
  for (const p of list) assert.ok(existsSync(path.join(ROOT, p)), `${p} exists`);
  const demos = new Set(GAMES.map((g) => g.demo));
  const needed = new Set(['index.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', '.nojekyll']);
  for (const { url } of references(read('index.html'))) {
    const file = localPath(url);
    if (file !== null && !demos.has(url)) needed.add(file);
  }
  for (const file of needed) assert.ok(isStaged(file, list), `${file} is published`);
});

test('notes, tests and repository files are not published', () => {
  const list = staged();
  for (const file of ['README.md', 'review.md', 'LICENSE', 'tests', '.github', '.gitignore']) {
    assert.ok(!isStaged(file, list), `${file} stays out of the site`);
  }
});
