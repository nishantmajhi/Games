import test from 'node:test';
import assert from 'node:assert/strict';
import { Shake, MAX_OFFSET } from '../src/shake.js';

const DT = 1 / 60;

// Runs `seconds` of shake, calling kick(frame) before each frame; returns the path.
function run(shake, seconds, kick = () => {}) {
  const path = [];
  for (let i = 0; i < seconds * 60; i++) {
    kick(i);
    shake.update(DT);
    path.push([shake.x, shake.y]);
  }
  return path;
}
const peak = (path) => Math.max(...path.flat().map(Math.abs));

test('no number of explosions moves the camera past the limit', () => {
  const s = new Shake();
  assert.ok(peak(run(s, 10, () => { for (let k = 0; k < 5; k++) s.add(2); })) <= MAX_OFFSET);
  // At most 2% of the 48-unit-tall view.
  assert.ok(MAX_OFFSET / 48 < 0.02);
});

test('the camera glides: no frame-to-frame jumps even at full shake', () => {
  const s = new Shake();
  const path = run(s, 5, () => s.add(2));
  for (let i = 1; i < path.length; i++) {
    assert.ok(Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) < MAX_OFFSET);
  }
});

test('a long barrage settles down instead of shaking at full strength', () => {
  const s = new Shake();
  const path = run(s, 6, (i) => { if (i % 5 === 0) s.add(1); });
  assert.ok(peak(path.slice(-120)) < peak(path.slice(0, 60)) * 0.75);
});

test('a bigger blast shakes more, and it dies away within a second', () => {
  const small = new Shake();
  small.add(0.24);
  const big = new Shake();
  big.add(2);
  const smallPeak = peak(run(small, 1));
  assert.ok(smallPeak > 0);
  assert.ok(peak(run(big, 1)) > smallPeak * 3);
  assert.equal(big.trauma, 0);
  assert.ok(big.x === 0);
});
