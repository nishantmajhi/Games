import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hash1, hash2, noise1, noise2, fbm1, fbm2, rng } from '../src/noise.js';

const inUnit = (v) => v >= 0 && v < 1;

test('hashes are deterministic, in [0, 1), and change with the seed', () => {
  for (let i = -50; i < 50; i++) {
    assert.equal(hash1(i, 3), hash1(i, 3));
    assert.ok(inUnit(hash1(i)));
    assert.ok(inUnit(hash2(i, i * 7, 9)));
  }
  let differ = 0;
  for (let i = 0; i < 100; i++) if (hash1(i, 1) !== hash1(i, 2)) differ++;
  assert.ok(differ > 95);
  assert.notEqual(hash2(1, 2), hash2(2, 1));
});

test('value noise passes through the lattice hashes and is continuous between them', () => {
  for (let i = -5; i < 5; i++) {
    assert.equal(noise1(i, 4), hash1(i, 4));
    assert.equal(noise2(i, i + 1, 4), hash2(i, i + 1, 4));
  }
  for (let x = -3; x < 3; x += 0.01) {
    assert.ok(Math.abs(noise1(x + 0.001) - noise1(x)) < 0.01);
    assert.ok(Math.abs(noise2(x + 0.001, 0.5) - noise2(x, 0.5)) < 0.01);
  }
});

test('fractal noise stays within [0, 1]', () => {
  for (let x = -20; x < 20; x += 0.37) {
    const a = fbm1(x, 7);
    const b = fbm2(x, x * 0.5, 7, 5);
    assert.ok(a >= 0 && a <= 1);
    assert.ok(b >= 0 && b <= 1);
  }
});

test('the seeded generator repeats for the same seed and differs for another', () => {
  const a = rng(42);
  const b = rng(42);
  const c = rng(43);
  const sa = Array.from({ length: 20 }, a);
  assert.deepEqual(sa, Array.from({ length: 20 }, b));
  assert.notDeepEqual(sa, Array.from({ length: 20 }, c));
  assert.ok(sa.every(inUnit));
});

test('the seeded generator is roughly uniform', () => {
  const r = rng(7);
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 10000; i++) buckets[Math.floor(r() * 10)]++;
  for (const n of buckets) assert.ok(n > 850 && n < 1150, String(n));
});
