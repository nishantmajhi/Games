// Runs sw.js in a Node vm context that plays the part of a service worker
// global: a fake CacheStorage, a scripted network, and the install, activate
// and fetch events dispatched by hand.
import vm from 'node:vm';
import { read } from './helpers.mjs';

export const BASE = 'https://example.github.io/torrondola/';

const keyOf = (req, ignoreSearch) => {
  const url = new URL(typeof req === 'string' ? req : req.url, BASE);
  if (ignoreSearch) url.search = '';
  return url.href;
};

class FakeCache {
  constructor(network) {
    this.entries = new Map();
    this.network = network;
  }
  async match(req, { ignoreSearch = false } = {}) {
    const want = keyOf(req, ignoreSearch);
    for (const [url, res] of this.entries) {
      if (keyOf(url, ignoreSearch) === want) return res.clone();
    }
    return undefined;
  }
  async put(req, res) {
    this.entries.set(keyOf(req), res);
  }
  async addAll(requests) {
    const responses = await Promise.all(requests.map((r) => this.network(r)));
    responses.forEach((res, i) => {
      if (!res.ok) throw new TypeError(`addAll: ${res.status} for ${keyOf(requests[i])}`);
    });
    responses.forEach((res, i) => this.entries.set(keyOf(requests[i]), res));
  }
}

class FakeCacheStorage {
  constructor(network) {
    this.stores = new Map();
    this.network = network;
  }
  async open(name) {
    if (!this.stores.has(name)) this.stores.set(name, new FakeCache(this.network));
    return this.stores.get(name);
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name) {
    return this.stores.delete(name);
  }
  async match(req, opts) {
    for (const cache of this.stores.values()) {
      const hit = await cache.match(req, opts);
      if (hit) return hit;
    }
    return undefined;
  }
}

// network(request) returns a Response, or throws to act as being offline.
export function loadWorker({ network = () => new Response('x'), caches = {} } = {}) {
  const log = [];
  const fetchFn = async (input, init) => {
    const req = input instanceof Request ? input : new Request(new URL(input, BASE), init);
    log.push(req);
    return network(req);
  };
  const storage = new FakeCacheStorage((r) => fetchFn(typeof r === 'string' ? new URL(r, BASE).href : r));
  for (const [name, entries] of Object.entries(caches)) {
    const cache = new FakeCache(storage.network);
    for (const [url, res] of Object.entries(entries)) cache.entries.set(url, res);
    storage.stores.set(name, cache);
  }

  const handlers = {};
  const calls = { skipWaiting: 0, claim: 0 };
  // Relative URLs resolve against the worker's location, as they do in a browser.
  class WorkerRequest extends Request {
    constructor(input, init) {
      super(typeof input === 'string' ? new URL(input, BASE) : input, init);
    }
  }
  const self = {
    location: new URL('sw.js', BASE),
    caches: storage,
    fetch: fetchFn,
    Request: WorkerRequest,
    Response,
    URL,
    console,
    addEventListener: (type, fn) => (handlers[type] = fn),
    skipWaiting: () => {
      calls.skipWaiting++;
      return Promise.resolve();
    },
    clients: {
      claim: () => {
        calls.claim++;
        return Promise.resolve();
      },
    },
  };
  self.self = self;
  const context = vm.createContext(self);
  vm.runInContext(read('sw.js'), context, { filename: 'sw.js' });

  return {
    stores: storage.stores,
    networkLog: log,
    calls,
    run: (expr) => vm.runInContext(expr, context),
    get: (path) => new Request(new URL(path, BASE)),
    navigate: (path) => {
      const req = new Request(new URL(path, BASE));
      Object.defineProperty(req, 'mode', { value: 'navigate' });
      return req;
    },
    async lifecycle(type) {
      const waits = [];
      handlers[type]({ waitUntil: (p) => waits.push(p) });
      await Promise.all(waits);
    },
    // Resolves to { handled, response } once the response and every waitUntil settle.
    async dispatchFetch(request) {
      let responded = null;
      const waits = [];
      handlers.fetch({
        request,
        respondWith: (p) => (responded = Promise.resolve(p)),
        waitUntil: (p) => waits.push(p),
      });
      if (!responded) return { handled: false };
      const response = await responded;
      await Promise.all(waits);
      return { handled: true, response };
    },
  };
}
