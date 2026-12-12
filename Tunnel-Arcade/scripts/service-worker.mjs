// Turns src/sw.js into the built dist/sw.js: a cache name that changes whenever any built
// file changes, and a precache list of every file in the build. Used by vite.config.js.
import { createHash } from 'node:crypto';

// `files`: [{ path, data }] for everything in the build output, `path` relative and '/'-separated.
export function renderServiceWorker(template, files) {
  const kept = files.filter((f) => f.path !== 'sw.js' && !f.path.endsWith('.map'));
  kept.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash('sha256');
  for (const f of kept) hash.update(f.path).update(f.data);
  const assets = ['./', ...kept.map((f) => `./${f.path}`)];
  return template
    .replace('__VERSION__', () => hash.digest('hex').slice(0, 12))
    .replace('__ASSETS__', () => JSON.stringify(assets, null, 2));
}
