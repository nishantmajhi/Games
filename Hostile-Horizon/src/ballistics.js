// Flight physics and aiming shared by the player's weapons and the enemies.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One step of gravity-bomb flight (world frame): gravity 30 plus light air drag on both
// axes. Player bombs, enemy bombs and the bosses' aiming all use this, so a boss's lob
// lands where the bomb really falls.
export function stepBomb(b, dt) {
  b.vy -= 30 * dt;
  b.vx *= 1 - 0.08 * dt;
  b.vy *= 1 - 0.08 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

// Launch velocity (world frame) that brings a gravity bomb from (fx, fy) to (tx, ty)
// after `t` seconds. Starts from the drag-free answer and corrects it against a simulated
// flight.
export function lobBomb(fx, fy, tx, ty, t) {
  let vx = (tx - fx) / t;
  let vy = (ty - fy + 15 * t * t) / t;
  const step = 1 / 60;
  for (let it = 0; it < 3; it++) {
    const b = { x: fx, y: fy, vx, vy };
    for (let s = 0; s < t; s += step) stepBomb(b, step);
    vx += (tx - b.x) / t;
    vy += (ty - b.y) / t;
  }
  return [vx, vy];
}

// Where a gravity bomb released now crosses height `ty`. Returns the time and the world
// x, or null if it does not get there within four seconds.
export function bombImpact(x, y, vx, vy, ty) {
  const step = 1 / 30;
  const b = { x, y, vx, vy };
  for (let t = 0; t < 4; t += step) {
    stepBomb(b, step);
    if (b.y <= ty) return { t: t + step, x: b.x };
  }
  return null;
}

// Signed difference a - b, wrapped into (-PI, PI].
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Turns `angle` toward `target` the short way round, by at most `maxStep`.
export function turnToward(angle, target, maxStep) {
  return angle + clamp(angleDiff(target, angle), -maxStep, maxStep);
}
