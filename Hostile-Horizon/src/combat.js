// Hit tests, targeting and damage falloff for weapons and hazards. No rendering here:
// entities only need x, y and the hitTest / onScreen methods the game gives them.

// Distance from point (px, py) to the segment a-b ([x, y] pairs).
export function segDist(px, py, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len));
  return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
}

// Whether a circle of radius `r` at (x, y) touches the polyline `pts`.
export function nearPath(pts, x, y, r) {
  for (let i = 1; i < pts.length; i++) {
    if (segDist(x, y, pts[i - 1], pts[i]) < r) return true;
  }
  return false;
}

// Hit test along the path a round moved this frame, so very fast shells cannot skip
// through the target between frames.
export function sweptHit(target, x0, y0, x1, y1, r) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    if (target.hitTest(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r)) return true;
  }
  return false;
}

// The enemy a homing missile locks on to: something on screen and not far behind it,
// preferring the nearest, then aircraft over ground targets, bosses over escorts, and
// anything over incoming rockets. Stealthy targets (a Nightwing with its bay shut) and
// kinds marked noTarget cannot be locked.
export function pickMissileTarget(enemies, m) {
  let best = null;
  let bestScore = Infinity;
  for (const e of enemies) {
    if (e.dead || e.dying > 0 || e.def.noTarget || e.stealth || !e.onScreen(-2)) continue;
    const dx = e.x - m.x;
    const dy = e.y - m.y;
    if (dx < -4) continue;
    const score = Math.hypot(dx, dy) + (e.air ? 0 : 25) + (e.kind === 'rocket' ? 10 : 0) - (e.boss ? 5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

// A player tracer may travel all the way to the edge of the screen but never past it. If
// its tip (`half` ahead of its centre along the flight path, in the camera frame) has
// crossed an edge, pull it back along the path so the tip sits exactly on the edge, and
// return true.
export function clipTracer(b, camX, scroll, edgeX, edgeY, half) {
  const rvx = b.vx - scroll;
  const len = Math.hypot(rvx, b.vy) || 1;
  const tipX = b.x - camX + (rvx / len) * half;
  const tipY = b.y + (b.vy / len) * half;
  // How far past the screen edge the tip went, measured back along the flight path.
  let over = 0;
  if (tipX > edgeX && rvx > 0) over = Math.max(over, (tipX - edgeX) * len / rvx);
  if (tipX < -edgeX && rvx < 0) over = Math.max(over, (tipX + edgeX) * len / rvx);
  if (tipY > edgeY && b.vy > 0) over = Math.max(over, (tipY - edgeY) * len / b.vy);
  if (tipY < -edgeY && b.vy < 0) over = Math.max(over, (tipY + edgeY) * len / b.vy);
  if (over <= 0) return false;
  b.x -= (rvx / len) * over;
  b.y -= (b.vy / len) * over;
  return true;
}

// Splash damage at distance `d` from a blast of `radius`: full at the centre, falling
// linearly to (1 - edgeLoss) of full at the rim, none beyond it.
export function blastDamage(d, radius, damage, edgeLoss) {
  return d < radius ? damage * (1 - edgeLoss * (d / radius)) : 0;
}

// Damage an enemy bomb's blast does to the player. Distance is measured to the edge of
// the jet (0.8 units from its centre), and the blast keeps 40% at its rim.
export function enemyBlastDamage(px, py, x, y, radius, damage) {
  const d = Math.max(0, Math.hypot(px - x, py - y) - 0.8);
  return blastDamage(d, radius, damage, 0.6);
}

// Heading for an unguided shot from (x, y) at `speed` that meets a target moving at
// (tvx, tvy) from (tx, ty), assuming it keeps going straight. Two refinement passes.
export function leadHeading(x, y, tx, ty, tvx, tvy, speed) {
  let t = Math.hypot(tx - x, ty - y) / speed;
  for (let k = 0; k < 2; k++) t = Math.hypot(tx + tvx * t - x, ty + tvy * t - y) / speed;
  return Math.atan2(ty + tvy * t - y, tx + tvx * t - x);
}

// Enemies a vigilante torpedo can be aimed at: alive, on screen, and not a projectile or
// a watchtower.
export function torpedoCandidates(enemies) {
  return enemies.filter((e) => !e.dead && e.dying <= 0 && e.onScreen(2) && e.kind !== 'meteor' && e.kind !== 'rocket' && e.kind !== 'watchtower');
}

// The torpedo's target: the player half the time (always if nothing else is on screen),
// otherwise a random candidate; null if there is no one to aim at. `random` is
// Math.random in play.
export function pickTorpedoVictim(player, candidates, random = Math.random) {
  if (player.alive && (!candidates.length || random() < 0.5)) return player;
  return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null;
}
