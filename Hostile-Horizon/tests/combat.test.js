import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  segDist, nearPath, sweptHit, pickMissileTarget, clipTracer, blastDamage, enemyBlastDamage,
  leadHeading, torpedoCandidates, pickTorpedoVictim,
} from '../src/combat.js';

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b}`);

// A stand-in enemy: a single hit circle, on screen unless told otherwise.
function enemy(over = {}) {
  return {
    x: 0, y: 0, r: 1, dead: false, dying: 0, air: true, boss: false, kind: 'fighter', stealth: false,
    def: {}, visible: true,
    onScreen() {
      return this.visible;
    },
    ...over,
  };
}

test('distance to a segment measures to the nearest point on it', () => {
  assert.equal(segDist(5, 3, [0, 0], [10, 0]), 3);
  assert.equal(segDist(-4, 3, [0, 0], [10, 0]), 5);
  assert.equal(segDist(13, 4, [0, 0], [10, 0]), 5);
  assert.equal(segDist(3, 4, [0, 0], [0, 0]), 5); // degenerate segment is a point
});

test('a lightning bolt only hits what it passes through', () => {
  const bolt = [[0, 20], [2, 10], [0, 0]];
  assert.ok(nearPath(bolt, 1.5, 12, 1.2));
  assert.ok(!nearPath(bolt, 6, 10, 1.2));
  assert.ok(!nearPath([[0, 0]], 0, 0, 5)); // a single point is not a path
});

test('a fast round is caught between frames, not only where it lands', () => {
  const player = {
    hitTest: (x, y, r) => Math.hypot(x - 0, y - 0) < 0.75 + r,
  };
  // From 5 units left to 5 units right in one frame: neither end touches the jet.
  assert.ok(!player.hitTest(-5, 0, 0.3) && !player.hitTest(5, 0, 0.3));
  assert.ok(sweptHit(player, -5, 0, 5, 0, 0.3));
  assert.ok(!sweptHit(player, -5, 3, 5, 3, 0.3));
  // A round that has not moved is still tested once at its position.
  assert.ok(sweptHit(player, 0, 0, 0, 0, 0.3));
});

test('missiles lock on to the nearest valid target', () => {
  const m = { x: 0, y: 0 };
  const near = enemy({ x: 5 });
  const far = enemy({ x: 15 });
  assert.equal(pickMissileTarget([far, near], m), near);
  assert.equal(pickMissileTarget([], m), null);
});

test('missiles ignore dead, dying, stealthy, untargetable, off-screen and rear targets', () => {
  const m = { x: 0, y: 0 };
  const ok = enemy({ x: 30 });
  for (const bad of [
    enemy({ x: 2, dead: true }),
    enemy({ x: 2, dying: 1 }),
    enemy({ x: 2, stealth: true }),
    enemy({ x: 2, def: { noTarget: true } }),
    enemy({ x: 2, visible: false }),
    enemy({ x: -5 }),
  ]) {
    assert.equal(pickMissileTarget([bad, ok], m), ok);
  }
  // Slightly behind is still fair game.
  const justBehind = enemy({ x: -3 });
  assert.equal(pickMissileTarget([justBehind, ok], m), justBehind);
});

test('missiles prefer aircraft and bosses, and avoid wasting themselves on rockets', () => {
  const m = { x: 0, y: 0 };
  assert.equal(pickMissileTarget([enemy({ x: 10, air: false }), enemy({ x: 30, id: 'air' })], m).id, 'air');
  assert.equal(pickMissileTarget([enemy({ x: 10 }), enemy({ x: 14, boss: true, id: 'boss' })], m).id, 'boss');
  assert.equal(pickMissileTarget([enemy({ x: 5, kind: 'rocket' }), enemy({ x: 12, id: 'jet' })], m).id, 'jet');
});

test('a tracer inside the screen is left alone', () => {
  const b = { x: 10, y: 0, vx: 82, vy: 0 };
  assert.equal(clipTracer(b, 0, 10, 40, 20, 0.95), false);
  assert.equal(b.x, 10);
});

test('a tracer whose tip crosses the right edge is pulled back so the tip sits on it', () => {
  const b = { x: 40, y: 0, vx: 82, vy: 0 };
  assert.equal(clipTracer(b, 0, 10, 40, 20, 0.95), true);
  close(b.x + 0.95, 40, 1e-9);
  assert.equal(b.y, 0);
});

test('a diagonal tracer is pulled back along its path to the edge it crossed furthest', () => {
  // Camera at x = 100. Moving up and right relative to the camera at 45 degrees.
  const b = { x: 100 + 39, y: 21, vx: 10 + 50, vy: 50 };
  assert.equal(clipTracer(b, 100, 10, 40, 20, 1), true);
  const tipX = b.x - 100 + Math.SQRT1_2;
  const tipY = b.y + Math.SQRT1_2;
  close(tipY, 20, 1e-9, 'top edge');
  assert.ok(tipX <= 40 + 1e-9);
  // It moved straight back along its path.
  close((139 - b.x), (21 - b.y), 1e-9);
});

test('tracers flying backwards or downwards clip at the left and bottom edges', () => {
  const left = { x: -41, y: 0, vx: 10 - 70, vy: 0 };
  assert.equal(clipTracer(left, 0, 10, 40, 20, 0.95), true);
  close(left.x - 0.95, -40, 1e-9);
  const down = { x: 0, y: -19.5, vx: 10, vy: -70 };
  assert.equal(clipTracer(down, 0, 10, 40, 20, 0.95), true);
  close(down.y - 0.95, -20, 1e-9);
});

test('splash damage falls off linearly to the rim and stops there', () => {
  assert.equal(blastDamage(0, 4, 20, 0.5), 20);
  assert.equal(blastDamage(2, 4, 20, 0.5), 15);
  close(blastDamage(3.999999, 4, 20, 0.5), 10, 1e-4);
  assert.equal(blastDamage(4, 4, 20, 0.5), 0);
  assert.equal(blastDamage(9, 4, 20, 0.5), 0);
});

test('an enemy bomb measures its blast to the edge of the jet', () => {
  assert.equal(enemyBlastDamage(0, 0, 0.5, 0, 4, 16), 16);
  close(enemyBlastDamage(0, 0, 2.8, 0, 4, 16), 16 * (1 - 0.6 * 0.5), 1e-9);
  assert.equal(enemyBlastDamage(0, 0, 4.8, 0, 4, 16), 0);
});

// The lead is refined only twice, so a target closing fast is missed by up to about 0.9
// units; that is still inside the hit reach (0.5 for the torpedo + 0.75 for the jet).
test('a torpedo aimed with lead meets a target that keeps its course', () => {
  const speed = 36;
  const reach = 0.5 + 0.75;
  for (const [tx, ty, tvx, tvy] of [[30, 10, 0, 0], [30, 10, 15, 0], [-20, 15, 25, -4], [10, 30, 12, 6]]) {
    const h = leadHeading(0, 0, tx, ty, tvx, tvy, speed);
    // Closest approach of the straight shot to the moving target.
    let best = Infinity;
    for (let t = 0; t < 3; t += 0.001) {
      const d = Math.hypot(Math.cos(h) * speed * t - (tx + tvx * t), Math.sin(h) * speed * t - (ty + tvy * t));
      best = Math.min(best, d);
    }
    assert.ok(best < reach, `missed by ${best}`);
  }
  close(leadHeading(0, 0, 10, 10, 0, 0, 36), Math.PI / 4, 1e-12);
});

test('torpedoes are aimed only at live, on-screen aircraft and vehicles', () => {
  const ok = enemy({ kind: 'tank' });
  const list = [
    ok,
    enemy({ dead: true }),
    enemy({ dying: 0.5 }),
    enemy({ visible: false }),
    enemy({ kind: 'meteor' }),
    enemy({ kind: 'rocket' }),
    enemy({ kind: 'watchtower' }),
  ];
  assert.deepEqual(torpedoCandidates(list), [ok]);
});

test('a torpedo goes for the player half the time, or always when no one else is around', () => {
  const player = { alive: true };
  const a = enemy({ id: 'a' });
  const b = enemy({ id: 'b' });
  assert.equal(pickTorpedoVictim(player, []), player);
  assert.equal(pickTorpedoVictim(player, [a, b], () => 0.2), player);
  const rolls = [0.7, 0.6];
  assert.equal(pickTorpedoVictim(player, [a, b], () => rolls.shift()), b);
  assert.equal(pickTorpedoVictim({ alive: false }, [a, b], () => 0.1), a);
  assert.equal(pickTorpedoVictim({ alive: false }, []), null);
});
