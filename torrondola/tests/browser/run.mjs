#!/usr/bin/env node
// Drives the real game in headless Chrome.
//
// The node suite checks the rules and the service worker's handlers in a fake
// worker global. This serves the game over loopback, opens it in Chrome and
// works it through the DevTools protocol: it boots, takes input, ends a run,
// keeps its settings, installs its service worker, opens offline and picks up
// a deploy.
//
// No dependencies: the server is node:http, Chrome is driven with Node's own
// WebSocket. It prints SKIP and exits 0 when no Chrome or Edge is found, which
// is why it is not part of `node --test`, where a skip would read as a pass.
//
// Usage: node tests/browser/run.mjs   (CHROME=<path> to pick a browser)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..');

const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

// A static server that can be stopped (offline) and given replacement files
// (a deploy). no-cache keeps Chrome's HTTP cache out of what is observed.
class AppServer {
  constructor(dir) {
    this.dir = dir;
    this.overrides = new Map();
    this.port = 0;
    this.server = null;
  }

  handle(req, res) {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const headers = { 'content-type': TYPES[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-cache' };
    if (this.overrides.has(rel)) return res.writeHead(200, headers).end(this.overrides.get(rel));
    const file = resolve(this.dir, rel);
    if (!file.startsWith(resolve(this.dir) + sep)) return res.writeHead(403).end();
    try {
      res.writeHead(200, headers).end(readFileSync(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  }

  start() {
    this.server = createServer((req, res) => this.handle(req, res));
    return new Promise((ok, fail) => {
      this.server.once('error', fail);
      this.server.listen(this.port, '127.0.0.1', () => {
        this.port = this.server.address().port;
        ok();
      });
    });
  }

  stop() {
    const server = this.server;
    this.server = null;
    return new Promise((ok) => {
      server.close(() => ok());
      server.closeAllConnections();
    });
  }

  url(p = '') {
    return `http://127.0.0.1:${this.port}/${p}`;
  }
}

async function launchChrome(chrome) {
  const profile = mkdtempSync(join(tmpdir(), 'torrondola-chrome-'));
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-component-update',
      '--autoplay-policy=no-user-gesture-required',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  child.stderr.resume();

  let port = 0;
  for (const end = Date.now() + 30000; Date.now() < end && !port; await sleep(50)) {
    if (child.exitCode !== null) throw new Error(`Chrome exited with ${child.exitCode}`);
    try {
      port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]) || 0;
    } catch {
      // not written yet
    }
  }
  if (!port) throw new Error('Chrome never opened a DevTools port');

  let wsUrl = null;
  for (const end = Date.now() + 30000; Date.now() < end && !wsUrl; await sleep(50)) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)?.webSocketDebuggerUrl ?? null;
    } catch {
      // not up yet
    }
  }
  if (!wsUrl) throw new Error('no page target appeared');

  const page = new Page(wsUrl);
  await page.open();
  return {
    page,
    close() {
      page.close();
      child.kill();
      for (let i = 0; i < 20; i++) {
        try {
          rmSync(profile, { recursive: true, force: true });
          return;
        } catch {
          const until = Date.now() + 100; // Chrome holds the profile for a moment after exit
          while (Date.now() < until);
        }
      }
    },
  };
}

class Page {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.exceptions = [];
  }

  open() {
    return new Promise((ok, fail) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener('open', async () => {
        try {
          await this.send('Runtime.enable');
          await this.send('Page.enable');
          ok();
        } catch (e) {
          fail(e);
        }
      });
      this.ws.addEventListener('error', () => fail(new Error('DevTools websocket error')));
      this.ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { ok: res, fail: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const d = msg.params.exceptionDetails;
          this.exceptions.push(`${d.text} ${d.exception?.description ?? ''}`.trim());
        }
      });
    });
  }

  send(method, params = {}) {
    return new Promise((ok, fail) => {
      const id = this.nextId++;
      this.pending.set(id, { ok, fail });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const out = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (out.exceptionDetails) {
      throw new Error(`in page: ${out.exceptionDetails.exception?.description ?? out.exceptionDetails.text}`);
    }
    return out.result.value;
  }

  async goto(url) {
    await this.send('Page.navigate', { url });
    await this.waitFor("document.readyState === 'complete' && location.href !== 'about:blank'");
  }

  async reload() {
    const before = await this.eval('performance.timeOrigin');
    await this.send('Page.reload', { ignoreCache: false });
    await this.waitFor(`performance.timeOrigin !== ${before} && document.readyState === 'complete'`);
  }

  async waitFor(expression, timeoutMs = 15000) {
    let last = null;
    for (const end = Date.now() + timeoutMs; Date.now() < end; await sleep(50)) {
      try {
        if (await this.eval(expression)) return;
      } catch (e) {
        last = e; // the context can vanish mid-navigation
      }
    }
    throw new Error(`timed out waiting for: ${expression}${last ? ` (${last.message})` : ''}`);
  }

  // A real tap: pointer events at a point on the canvas, in CSS pixels.
  async tap(x, y) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
  }

  async key(code, key = code) {
    for (const type of ['keyDown', 'keyUp']) await this.send('Input.dispatchKeyEvent', { type, code, key });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // already closed
    }
  }
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const game = (expr) => `window.torrondola && (${expr})`;

// A fresh visit: no service worker, no caches, no saved data.
async function fresh(page, server) {
  await page.goto(server.url());
  await page.eval(`(async () => {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
    localStorage.clear();
    return true;
  })()`);
  await page.goto(server.url());
  page.exceptions.length = 0;
}

const swReady = `navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller || 'wait')`;

const checks = [
  {
    name: 'the game boots to the title screen and runs, with no errors',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(game("torrondola.state === 'title' && torrondola.time > 0.5"));
      const size = await page.eval("[document.getElementById('screen').width, document.getElementById('screen').height]");
      assert(size[0] > 0 && size[1] > 0, `canvas ${size}`);
      assert(page.exceptions.length === 0, page.exceptions.join('\n'));
    },
  },
  {
    name: 'a tap starts a game, and Space drops the block onto the tower',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(game("torrondola.state === 'title'"));
      await page.tap(100, 300);
      await page.waitFor(game("torrondola.state === 'play'"));
      await page.waitFor(game('torrondola.hang && torrondola.hang.age > 0.3'));
      // Release as the swing passes the middle, so the block lands.
      await page.waitFor(game('Math.abs(Math.sin(torrondola.phase)) < 0.08'));
      await page.key('Space', ' ');
      await page.waitFor(game('torrondola.floors === 1 && torrondola.score > 0'), 5000);
      assert(page.exceptions.length === 0, page.exceptions.join('\n'));
    },
  },
  {
    name: 'P pauses and freezes the swing; P again resumes',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.tap(100, 300);
      await page.waitFor(game('torrondola.hang'));
      await page.key('KeyP', 'p');
      await page.waitFor(game('torrondola.paused'));
      const phase = await page.eval('torrondola.phase');
      await sleep(300);
      assert((await page.eval('torrondola.phase')) === phase, 'the crane kept swinging while paused');
      await page.key('KeyP', 'p');
      await page.waitFor(game('!torrondola.paused && torrondola.phase !== ' + phase));
    },
  },
  {
    name: 'a run that ends shows the results card, and Esc goes back to the title',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.tap(100, 300);
      await page.waitFor(game('torrondola.hang'));
      // The last life, and a block dropped well clear of the tower.
      await page.eval(`(() => {
        const t = torrondola;
        t.lives = 1;
        t.falling = { x: t.blockX(0) + 200, y: -56, vx: 0, vy: 0, block: t.hang.block };
        t.hang = null;
        return true;
      })()`);
      await page.waitFor(game("torrondola.state === 'over' && torrondola.overT > 1"), 8000);
      const summary = await page.eval('({ floors: torrondola.summary.floors, score: torrondola.summary.score })');
      assert(summary.floors === 0 && summary.score === 0, JSON.stringify(summary));
      assert(page.exceptions.length === 0, page.exceptions.join('\n'));
      await page.key('Escape');
      await page.waitFor(game("torrondola.state === 'title'"));
    },
  },
  {
    name: 'M mutes, and the setting survives a reload',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(game('true'));
      await page.key('KeyM', 'm');
      const saved = await page.eval("JSON.parse(localStorage.getItem('torrondola-save-v1'))");
      assert(saved?.muted === true, JSON.stringify(saved));
      await page.reload();
      await page.waitFor(game("torrondola.sound.muted === true"));
    },
  },
  {
    name: 'the service worker installs and precaches every file it lists',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(swReady);
      const names = await page.eval('caches.keys()');
      const ours = names.filter((n) => n.startsWith('torrondola-'));
      assert(ours.length === 1, String(names));
      const count = await page.eval(`caches.open(${JSON.stringify(ours[0])}).then((c) => c.keys()).then((k) => k.length)`);
      const listed = (readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/^  '\.\/[^']*',$/gm) || []).length;
      assert(listed > 15 && count >= listed, `${count} cached of ${listed} listed`);
    },
  },
  {
    name: 'offline, the installed game still opens and plays',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(swReady);
      await page.reload(); // now under the worker's control
      await page.waitFor('!!navigator.serviceWorker.controller');
      await server.stop();
      try {
        await page.reload();
        await page.waitFor(game("torrondola.state === 'title' && torrondola.time > 0.3"));
        await page.tap(100, 300);
        await page.waitFor(game("torrondola.state === 'play'"));
        assert(page.exceptions.length === 0, page.exceptions.join('\n'));
      } finally {
        await server.start();
      }
    },
  },
  {
    name: 'a deploy reaches the player on the next visit without a VERSION bump',
    async fn({ page, server }) {
      await fresh(page, server);
      await page.waitFor(swReady);
      await page.reload();
      await page.waitFor('!!navigator.serviceWorker.controller');
      const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
      server.overrides.set('index.html', html.replace('<title>Torrondola</title>', '<title>Deployed</title>'));
      try {
        await page.reload(); // served from the cache, refreshed behind it
        await sleep(300);
        await page.reload();
        await page.waitFor("document.title === 'Deployed'", 5000);
      } finally {
        server.overrides.clear();
      }
    },
  },
];

async function main() {
  const chrome = CHROMES.find((c) => existsSync(c));
  if (!chrome) {
    console.log('SKIP: no Chrome or Edge found. Set CHROME=<path to chrome> to run these checks.');
    return 0;
  }
  const server = new AppServer(ROOT);
  await server.start();
  const browser = await launchChrome(chrome);
  const results = [];
  try {
    for (const { name, fn } of checks) {
      try {
        await fn({ page: browser.page, server });
        results.push({ name, ok: true });
      } catch (e) {
        results.push({ name, ok: false, detail: e.message });
      }
    }
  } finally {
    browser.close();
    if (server.server) await server.stop();
  }
  for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'}  ${r.name}${r.ok ? '' : `\n        ${r.detail}`}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed, ${results.length} checks`);
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err.stack || String(err));
    process.exit(1);
  },
);
