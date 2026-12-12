import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bendAt, rollAt } from '../src/world/bend.js';
import { difficultyAt, THEME_LENGTH, MODES } from '../src/config.js';
import { chooseObstacle, mulberry32 } from '../src/logic/patterns.js';
import { themeIndexAt } from '../src/world/tunnel.js';
import { THEMES } from '../src/world/themes.js';

test('difficulty starts at 0, rises steadily and is capped at 1', () => {
  assert.equal(difficultyAt(0), 0);
  let prev = 0;
  for (let d = 0; d <= 20000; d += 100) {
    const v = difficultyAt(d);
    assert.ok(v >= prev && v <= 1);
    prev = v;
  }
  assert.equal(difficultyAt(1e6), 1);
});

test('the tunnel bend is smooth, bounded and scales with strength', () => {
  const out = [0, 0];
  const k = 0.00042;
  let prev = bendAt(0, 1, [0, 0]);
  for (let s = 0; s < 20000; s += 5) {
    bendAt(s, 1, out);
    assert.ok(Math.abs(out[0]) <= k + 1e-12 && Math.abs(out[1]) <= k + 1e-12);
    assert.ok(Math.abs(out[0] - prev[0]) < k * 0.05, 'no sudden kinks');
    prev = [...out];
  }
  assert.ok(bendAt(1234, 0, [9, 9]).every((v) => v === 0), 'zero strength means a straight tunnel');
  const half = bendAt(1234, 0.5, [0, 0]);
  const full = bendAt(1234, 1, [0, 0]);
  assert.ok(Math.abs(half[0] * 2 - full[0]) < 1e-15);
});

test('the tunnel roll is bounded by its strength', () => {
  for (let s = 0; s < 20000; s += 7) {
    assert.ok(Math.abs(rollAt(s, 0.6)) <= 1.35 * 0.6 + 1e-12);
  }
  assert.equal(rollAt(500, 0), 0);
});

test('tunnel styles change every THEME_LENGTH and cycle through all four', () => {
  assert.equal(THEMES.length, 4);
  assert.equal(themeIndexAt(-50), 0);
  assert.equal(themeIndexAt(0), 0);
  assert.equal(themeIndexAt(THEME_LENGTH - 1), 0);
  assert.equal(themeIndexAt(THEME_LENGTH), 1);
  assert.equal(themeIndexAt(THEME_LENGTH * 3.5), 3);
  assert.equal(themeIndexAt(THEME_LENGTH * 4), 0);
});

test('obstacle choice is reproducible from the seed', () => {
  const run = (seed) => {
    const rng = mulberry32(seed);
    return Array.from({ length: 50 }, (_, i) => chooseObstacle(rng, i / 50, 'mines'));
  };
  assert.deepEqual(run(7), run(7));
  assert.notDeepEqual(run(7), run(8));
});

test('both modes are defined with their labels', () => {
  assert.deepEqual(Object.keys(MODES), ['classic', 'mines']);
  assert.equal(MODES.classic.mines, false);
  assert.equal(MODES.mines.mines, true);
});
