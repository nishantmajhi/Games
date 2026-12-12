import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepBomb, lobBomb, bombImpact, angleDiff, turnToward } from '../src/ballistics.js';

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b}`);

function fly(x, y, vx, vy, seconds, step) {
  const b = { x, y, vx, vy };
  for (let s = 0; s < seconds; s += step) stepBomb(b, step);
  return b;
}

test('a bomb falls under gravity and loses a little speed to drag', () => {
  const b = { x: 0, y: 0, vx: 20, vy: 0 };
  stepBomb(b, 0.1);
  close(b.vy, -3 * 0.992, 1e-9);
  close(b.vx, 20 * 0.992, 1e-9);
  close(b.x, b.vx * 0.1, 1e-9);
  close(b.y, b.vy * 0.1, 1e-9);
});

test('a lobbed bomb lands on its target when flown with the game physics', () => {
  for (const [fx, fy, tx, ty, t] of [
    [0, 10, 30, 0, 1.5],
    [5, -2, -20, 6, 1.2],
    [0, 0, 50, 0, 2.5],
  ]) {
    const [vx, vy] = lobBomb(fx, fy, tx, ty, t);
    const b = fly(fx, fy, vx, vy, t, 1 / 60);
    close(b.x, tx, 0.05, 'x');
    close(b.y, ty, 0.05, 'y');
  }
});

test('the impact predictor agrees with a simulated drop', () => {
  const hit = bombImpact(0, 20, 15, 0, 0);
  assert.ok(hit);
  const b = { x: 0, y: 20, vx: 15, vy: 0 };
  let t = 0;
  while (b.y > 0) {
    stepBomb(b, 1 / 30);
    t += 1 / 30;
  }
  close(hit.t, t, 1e-9);
  close(hit.x, b.x, 1e-9);
  // Free fall from 20 units takes a little over a second.
  assert.ok(hit.t > 1.1 && hit.t < 1.3, String(hit.t));
});

test('the impact predictor gives up on a bomb that never comes down in time', () => {
  assert.equal(bombImpact(0, 0, 0, 200, -10), null);
});

test('angle differences wrap the short way round', () => {
  close(angleDiff(0.1, -0.1), 0.2, 1e-12);
  close(angleDiff(Math.PI - 0.1, -Math.PI + 0.1), -0.2, 1e-12);
  close(angleDiff(-Math.PI + 0.1, Math.PI - 0.1), 0.2, 1e-12);
  close(angleDiff(5 * Math.PI, 0), Math.PI, 1e-9);
});

test('turning is limited per step and goes the short way', () => {
  close(turnToward(0, 1, 0.25), 0.25, 1e-12);
  close(turnToward(0, -1, 0.25), -0.25, 1e-12);
  close(turnToward(0, 0.1, 0.25), 0.1, 1e-12);
  // From just below +PI to just above -PI is a small turn upward, not a full sweep down.
  close(turnToward(Math.PI - 0.05, -Math.PI + 0.05, 0.5), Math.PI + 0.05, 1e-12);
});
