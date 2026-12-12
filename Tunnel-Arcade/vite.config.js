import { defineConfig } from 'vite';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { renderServiceWorker } from './scripts/service-worker.mjs';

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

// Writes dist/sw.js from src/sw.js with a precache list of every built file.
function serviceWorker() {
  let root;
  let outDir;
  return {
    name: 'tunnel-service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir).map((full) => ({
        path: relative(outDir, full).split(sep).join('/'),
        data: readFileSync(full),
      }));
      const template = readFileSync(join(root, 'src/sw.js'), 'utf8');
      writeFileSync(join(outDir, 'sw.js'), renderServiceWorker(template, files));
    },
  };
}

export default defineConfig({
  // Relative base so the build works from any sub-path (e.g. GitHub Pages).
  base: './',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
  plugins: [serviceWorker()],
});
