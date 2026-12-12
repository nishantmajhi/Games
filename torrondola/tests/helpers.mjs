// Shared test plumbing. The game's modules are written for the browser: the
// sprite modules draw into canvases when they load, and storage.js reads
// localStorage. These stand-ins let Node import them unchanged. Nothing is
// drawn; the suite checks decisions, not pixels.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

// A 2D context that accepts every call and every property set.
function fakeContext(canvas) {
  const ctx = {
    canvas,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 0 }),
  };
  return new Proxy(ctx, {
    get: (t, k) => (k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
}

class FakeCanvas {
  constructor() {
    this.width = 300;
    this.height = 150;
    this.style = {};
  }
  getContext() {
    return (this.ctx ??= fakeContext(this));
  }
  toBlob(cb) {
    cb(null);
  }
}

// A localStorage made of a Map. `blocked` makes every call throw, the way
// Safari's private mode and disabled site data do.
export class FakeStorage {
  constructor() {
    this.map = new Map();
    this.blocked = false;
  }
  getItem(k) {
    if (this.blocked) throw new DOMException('blocked', 'SecurityError');
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    if (this.blocked) throw new DOMException('blocked', 'QuotaExceededError');
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}

export const storage = new FakeStorage();

// Defined, not assigned: reading Node's own localStorage getter prints a warning.
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
globalThis.document ??= { createElement: () => new FakeCanvas() };

// Every Sound method the game calls, as no-ops that record what was played.
export function fakeSound() {
  const played = [];
  const sound = new Proxy(
    { muted: false, played },
    { get: (t, k) => (k in t ? t[k] : (...args) => played.push([k, ...args])) },
  );
  return sound;
}

// Math.random replaced with a seeded generator for the length of fn.
export function seeded(seed, fn) {
  const real = Math.random;
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}

// Math.random returning the given values in turn, then the last one forever.
export function withRandom(values, fn) {
  const real = Math.random;
  let i = 0;
  Math.random = () => values[Math.min(i++, values.length - 1)];
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}
