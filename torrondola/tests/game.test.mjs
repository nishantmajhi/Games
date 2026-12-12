// The rules, driven through the Game class the way main.js drives it: press(),
// tapCard(), togglePause() and update(dt). Landings are set up by putting a
// block just above the tower at a chosen offset and letting it fall.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSound, seeded, storage, withRandom } from './helpers.mjs';
import { Game } from '../src/game.js';
import { BH, BW, CFG } from '../src/config.js';
import { computeMods } from '../src/cards.js';

const DT = 1 / 60;

beforeEach(() => {
  storage.map.clear();
  storage.blocked = false;
});

function newGame(save = {}) {
  const sound = fakeSound();
  const game = new Game(sound, save);
  return { game, sound };
}

function playing(save) {
  const { game, sound } = newGame(save);
  game.press();
  assert.equal(game.state, 'play');
  return { game, sound };
}

// Runs the simulation until cond() holds; fails rather than loop forever.
function until(game, cond, seconds = 30) {
  for (let t = 0; t < seconds; t += DT) {
    if (cond()) return;
    game.update(DT);
  }
  assert.fail(`condition not reached in ${seconds}s`);
}

// A block falling straight down onto the tower, dx px off the top floor's centre.
function drop(game, dx, { gold = false } = {}) {
  const n = game.blocks.length;
  game.hang = null;
  game.falling = {
    x: game.blockX(n - 1) + dx,
    y: -(n + 1) * BH,
    vx: 0,
    vy: 0,
    block: { ox: 0, sprite: null, style: 0, gold, squash: 0 },
  };
  until(game, () => !game.falling);
}

// Blessings held, as if they had been picked.
function bless(game, owned) {
  Object.assign(game.owned, owned);
  game.mods = computeMods(game.owned);
}

// Adds floors without playing them, for tests that need a tall tower.
function stack(game, floors) {
  for (let i = 0; i < floors; i++) game.blocks.push({ ox: 0, sprite: null, style: 0, squash: 0 });
  game.reached = Math.max(game.reached, game.floors);
}

// --- starting, pausing, leaving ------------------------------------------------

test('a tap on the title starts a game with three lives and the music on', () => {
  const { game, sound } = newGame();
  assert.equal(game.state, 'title');
  game.press();
  assert.equal(game.state, 'play');
  assert.equal(game.lives, 3);
  assert.equal(game.score, 0);
  assert.equal(game.floors, 0);
  assert.ok(sound.played.some(([k, on]) => k === 'music' && on === true));
});

test('a real drop: the crane lowers a block, a press releases it and it lands', () => {
  seeded(7, () => {
    const { game } = playing();
    until(game, () => game.hang && game.hang.age > CFG.readyAfter);
    // Wait for the swing to pass the middle, so the block lands on the tower.
    until(game, () => Math.abs(Math.sin(game.phase)) < 0.05);
    game.press();
    assert.equal(game.hang, null);
    assert.ok(game.falling);
    until(game, () => !game.falling);
    assert.equal(game.floors, 1);
    assert.ok(game.score > 0);
  });
});

test('a block cannot be dropped the instant it arrives', () => {
  const { game } = playing();
  until(game, () => game.hang);
  game.hang.age = 0;
  game.press();
  assert.ok(game.hang, 'still hanging');
});

test('pausing freezes the game, and a press resumes it', () => {
  const { game } = playing();
  until(game, () => game.hang);
  game.togglePause();
  assert.equal(game.paused, true);
  const phase = game.phase;
  game.update(0.5);
  assert.equal(game.phase, phase);
  game.press();
  assert.equal(game.paused, false);
  assert.ok(game.hang, 'the press resumed rather than dropping the block');
});

test('pause only applies to a game in progress', () => {
  const { game } = newGame();
  game.togglePause();
  assert.equal(game.paused, false);
  game.autoPause();
  assert.equal(game.paused, false);
  game.press();
  game.autoPause();
  assert.equal(game.paused, true);
  game.autoPause();
  assert.equal(game.paused, true, 'autoPause never un-pauses');
});

test('restart and quit from the pause menu keep a best score already beaten', () => {
  const { game } = playing({ best: 10 });
  drop(game, 0);
  drop(game, 0);
  const score = game.score;
  game.togglePause();
  game.restart();
  assert.equal(game.state, 'play');
  assert.equal(game.paused, false);
  assert.equal(game.score, 0);
  assert.equal(game.save.best, score);
  assert.equal(game.save.bestFloors, 2);
  assert.equal(JSON.parse(storage.map.get('torrondola-save-v1')).best, score);

  drop(game, 0);
  game.togglePause();
  game.quit();
  assert.equal(game.state, 'title');
  assert.equal(game.save.best, score, 'a lower score does not replace the best');
  assert.equal(game.save.bestFloors, 2);
});

// --- landings and points ---------------------------------------------------------

test('a perfect drop snaps to the centre and scores 25 times the combo', () => {
  const { game } = playing();
  drop(game, 2);
  assert.equal(game.floors, 1);
  assert.equal(game.blocks[1].ox, game.blocks[0].ox, 'snapped dead centre');
  assert.equal(game.score, 25);
  drop(game, -3);
  assert.equal(game.score, 25 + 50);
  drop(game, 0);
  assert.equal(game.score, 25 + 50 + 75);
  assert.equal(game.combo, 3);
  assert.equal(game.bestCombo, 3);
});

test('a perfect drop calms the sway', () => {
  const { game } = playing();
  stack(game, 3);
  game.lean = 0.01;
  game.leanVel = 0.02;
  drop(game, 0);
  assert.ok(Math.abs(game.lean) < 0.01 * 0.5);
});

test('a good drop scores 15 and breaks the combo; an OK drop scores 10 and shoves the tower', () => {
  const { game } = playing();
  drop(game, 0);
  drop(game, 0);
  assert.equal(game.combo, 2);
  drop(game, 6);
  assert.equal(game.combo, 0);
  assert.equal(game.score, 25 + 50 + 15);
  const before = game.leanVel;
  drop(game, 20);
  assert.equal(game.score, 25 + 50 + 15 + 10);
  assert.ok(game.leanVel > before, 'pushed toward the side it landed on');
  assert.equal(game.blocks[4].ox - game.blocks[3].ox > 15, true, 'an OK landing stays where it fell');
});

test('landing zones: 3 px perfect, 8 px good, half a block OK, beyond that a miss', () => {
  const kind = (dx, owned = {}) => {
    const { game } = playing();
    bless(game, owned);
    drop(game, dx);
    if (game.floors === 0) return 'miss';
    return game.score === 25 ? 'perfect' : game.score === 15 ? 'good' : 'ok';
  };
  assert.equal(kind(3), 'perfect');
  assert.equal(kind(3.5), 'good');
  assert.equal(kind(-8), 'good');
  assert.equal(kind(8.5), 'ok');
  assert.equal(kind(BW / 2), 'ok');
  assert.equal(kind(-(BW / 2 + 0.5)), 'miss');
  assert.equal(kind(5, { calamita: 1 }), 'perfect');
});

test('blessings change the points: DOPPIO doubles perfects, AZZARDO doubles everything', () => {
  {
    const { game } = playing();
    bless(game, { doppio: 1 });
    drop(game, 0);
    assert.equal(game.score, 50);
    drop(game, 6);
    assert.equal(game.score, 50 + 15, 'DOPPIO does not touch good drops');
  }
  {
    const { game } = playing();
    bless(game, { azzardo: 1 });
    drop(game, 0);
    drop(game, 6);
    assert.equal(game.score, 50 + 30);
  }
});

test('PAZIENZA keeps the combo through a good drop but not through an OK one', () => {
  const { game } = playing();
  bless(game, { pazienza: 1 });
  drop(game, 0);
  drop(game, 6);
  assert.equal(game.combo, 1);
  drop(game, 0);
  assert.equal(game.combo, 2);
  drop(game, 20);
  assert.equal(game.combo, 0);
});

test('a golden floor is worth three times the points', () => {
  const { game } = playing();
  drop(game, 0, { gold: true });
  assert.equal(game.score, 75);
  drop(game, 6, { gold: true });
  assert.equal(game.score, 75 + 45);
});

test('golden floors never come before floor 4 or on a blessing floor', () => {
  const { game } = playing();
  withRandom([0, 0], () => {
    for (let i = 1; i <= 30; i++) {
      game.spawn();
      const expected = i >= CFG.goldFrom && i % CFG.blessingEvery !== 0;
      assert.equal(game.hang.block.gold, expected, `floor ${i}`);
      game.blocks.push(game.hang.block);
    }
  });
  withRandom([0, 0.5], () => {
    game.spawn();
    assert.equal(game.hang.block.gold, false, 'at the usual 7% chance a 0.5 roll is not gold');
  });
});

test('the building changes colour every 10 floors', () => {
  const { game } = playing();
  const styles = [];
  for (let i = 1; i <= 25; i++) {
    game.spawn();
    styles.push(game.hang.block.style);
    game.blocks.push(game.hang.block);
  }
  assert.deepEqual([styles[0], styles[8], styles[9], styles[19], styles[20]], [0, 0, 1, 2, 2]);
});

test('the crane swings wider and faster every 8 floors, up to a cap', () => {
  const { game } = playing();
  const amp0 = game.swingAmp();
  const speed0 = game.swingSpeed();
  stack(game, 8);
  assert.ok(game.swingAmp() > amp0);
  assert.ok(game.swingSpeed() > speed0);
  stack(game, 400);
  assert.equal(game.swingAmp(), CFG.swingAmpMax);
  assert.equal(game.swingSpeed(), CFG.swingSpeedMax);
  bless(game, { espresso: 1 });
  assert.equal(game.swingSpeed(), CFG.swingSpeedMax * 0.88);
});

// --- misses and the end of a run -------------------------------------------------

test('a miss costs a life and the combo, and adds no floor', () => {
  const { game } = playing();
  drop(game, 0);
  drop(game, 30);
  assert.equal(game.lives, 2);
  assert.equal(game.combo, 0);
  assert.equal(game.floors, 1);
  assert.equal(game.debris.length, 1);
  assert.equal(game.state, 'play');
});

test('the third miss ends the run and the results are saved', () => {
  const { game } = playing({ best: 5 });
  drop(game, 0);
  drop(game, 0);
  for (let i = 0; i < 3; i++) drop(game, 40);
  assert.equal(game.lives, 0);
  until(game, () => game.state === 'over');
  assert.equal(game.reason, 'lives');
  assert.equal(game.summary.floors, 2);
  assert.equal(game.summary.score, 75);
  assert.equal(game.summary.newBest, true);
  assert.equal(game.summary.best, 75);
  assert.equal(game.summary.bestCombo, 2);
  assert.equal(game.summary.toppled, false);
  assert.equal(game.summary.blocks.length, 3);
  assert.deepEqual(JSON.parse(storage.map.get('torrondola-save-v1')), { best: 75, bestFloors: 2 });
});

test('a block cannot be dropped while the run is ending', () => {
  const { game } = playing();
  for (let i = 0; i < 3; i++) drop(game, 40);
  until(game, () => game.hang || game.state === 'over', 2);
  assert.equal(game.hang, null);
});

test('the tower topples when its top swings past the limit', () => {
  const { game } = playing();
  stack(game, 12);
  const h = (game.blocks.length - 0.5) * BH;
  game.lean = (CFG.toppleAt + 4) / h;
  game.update(DT);
  assert.equal(game.reason, 'topple');
  assert.equal(game.lives, 0);
  assert.equal(game.floors, 0, 'up to 14 floors come down');
  until(game, () => game.state === 'over');
  assert.equal(game.summary.toppled, true);
  assert.equal(game.summary.floors, 12);
  assert.equal(game.summary.blocks.length, 13, 'the postcard shows the tower as it stood');
});

test('CEMENTO lets the tower lean further before it falls', () => {
  const { game } = playing();
  stack(game, 12);
  bless(game, { cemento: 1 });
  const h = (game.blocks.length - 0.5) * BH;
  game.lean = (CFG.toppleAt + 4) / h;
  game.update(DT);
  assert.equal(game.reason, '');
});

test('the results screen ignores presses for a moment, then a press plays again', () => {
  const { game } = playing();
  for (let i = 0; i < 3; i++) drop(game, 40);
  until(game, () => game.state === 'over');
  game.press();
  assert.equal(game.state, 'over');
  until(game, () => game.overT > 0.8);
  game.press();
  assert.equal(game.state, 'play');
  assert.equal(game.lives, 3);
});

test('a score that does not beat the best is not a new best', () => {
  const { game } = playing({ best: 1000, bestFloors: 1 });
  drop(game, 0);
  for (let i = 0; i < 3; i++) drop(game, 40);
  until(game, () => game.state === 'over');
  assert.equal(game.summary.newBest, false);
  assert.equal(game.summary.best, 1000);
  assert.equal(game.save.bestFloors, 1);
});

test('passing the best height of 3+ floors is a new record, once per run', () => {
  const { game, sound } = playing({ bestFloors: 3 });
  for (let i = 0; i < 3; i++) drop(game, 0);
  assert.equal(game.recordBroken, false);
  drop(game, 0);
  assert.equal(game.recordBroken, true);
  drop(game, 0);
  assert.equal(sound.played.filter(([k]) => k === 'record').length, 1);
  const { game: low } = playing({ bestFloors: 2 });
  for (let i = 0; i < 4; i++) drop(low, 0);
  assert.equal(low.recordBroken, false, 'a record under 3 floors is not celebrated');
});

// --- blessings ----------------------------------------------------------------------

test('every 10 floors Nonna deals three cards; press focuses the middle one, press again takes it', () => {
  seeded(3, () => {
    const { game } = playing();
    stack(game, 9);
    drop(game, 0);
    assert.equal(game.floors, 10);
    until(game, () => game.state === 'pick');
    assert.equal(game.pick.cards.length, 3);
    game.press();
    assert.equal(game.pick.focus, -1, 'too soon: the cards are still flying in');
    until(game, () => game.pick.t >= 0.45);
    game.press();
    assert.equal(game.pick.focus, 1);
    const card = game.pick.cards[1];
    game.press();
    assert.equal(game.state, 'play');
    assert.equal(game.owned[card.id], 1);
    assert.equal(game.pickDue, false);
    until(game, () => game.hang);
  });
});

test('tapping a card focuses it and tapping it again takes it; arrows wrap round', () => {
  seeded(4, () => {
    const { game } = playing();
    stack(game, 9);
    drop(game, 0);
    until(game, () => game.state === 'pick' && game.pick.t >= 0.45);
    game.moveFocus(1);
    assert.equal(game.pick.focus, 1, 'the first arrow lands on the middle card');
    game.moveFocus(1);
    game.moveFocus(1);
    assert.equal(game.pick.focus, 0);
    game.moveFocus(-1);
    assert.equal(game.pick.focus, 2);
    game.tapCard(5);
    assert.equal(game.pick.focus, 2, 'no such card');
    game.tapCard(0);
    assert.equal(game.pick.focus, 0);
    const id = game.pick.cards[0].id;
    game.tapCard(0);
    assert.equal(game.state, 'play');
    assert.equal(game.owned[id], 1);
  });
});

test('taking a card applies it at once', () => {
  const { game } = playing();
  game.state = 'pick';
  game.pick = { cards: [{ id: 'doppio', name: 'DOPPIO' }], focus: 0, focusT: 0, t: 1 };
  game.press();
  assert.equal(game.mods.perfectMult, 2);
});

test('GATTO adds a life, up to five', () => {
  const { game } = playing();
  const gatto = { id: 'gatto', name: 'GATTO' };
  for (let i = 0; i < 4; i++) {
    game.state = 'pick';
    game.pick = { cards: [gatto], focus: 0, focusT: 0, t: 1 };
    game.press();
  }
  assert.equal(game.lives, CFG.maxLives);
});

test('the sway is frozen while the cards are on screen', () => {
  const { game } = playing();
  stack(game, 5);
  game.state = 'pick';
  game.pick = { cards: [{ id: 'gatto', name: 'GATTO' }], focus: -1, focusT: 0, t: 0 };
  game.lean = 0.02;
  game.leanVel = 0.05;
  game.update(0.2);
  assert.equal(game.lean, 0.02);
});

// --- wind ---------------------------------------------------------------------------

test('no wind below floor 25; above it a gust is announced, then blows', () => {
  seeded(11, () => {
    const { game } = playing();
    stack(game, 20);
    for (let t = 0; t < 20; t += DT) game.update(DT);
    assert.equal(game.wind.value, 0);
    assert.equal(game.wind.gusts, 0);

    stack(game, 5);
    until(game, () => game.wind.warn > 0);
    assert.equal(game.wind.value, 0, 'announced before it blows');
    assert.equal(game.nonna.text.length > 0, true);
    until(game, () => Math.abs(game.wind.value) > 1);
    assert.equal(Math.sign(game.wind.value), game.wind.dir);
  });
});

test('a gust pushes a falling block sideways', () => {
  const { game } = playing();
  stack(game, 30);
  game.wind.value = 50;
  game.wind.target = 50;
  game.wind.hold = 10;
  const n = game.blocks.length;
  game.hang = null;
  game.falling = { x: game.blockX(n - 1), y: -(n + 3) * BH, vx: 0, vy: 0, block: { ox: 0, style: 0, squash: 0 } };
  game.update(DT);
  assert.ok(game.falling.vx > 0);
});

// --- the street ---------------------------------------------------------------------

test('fallen floors come to rest clear of the tower and never hide one another', () => {
  const { game } = newGame();
  const xs = [];
  for (const x of [0, 5, 30, 32, 34, -40, -41]) {
    const w = BW / 2;
    const rx = game.restingX(x, w);
    assert.ok(Math.abs(rx - game.blocks[0].ox) >= BW / 2 + w, `piece at ${x} overlaps the ground floor`);
    for (const ox of xs) {
      const overlap = Math.min(rx + w, ox + w) - Math.max(rx - w, ox - w);
      assert.ok(overlap <= 2 * w - 12, `piece at ${x} hides one at ${ox}`);
    }
    game.rubble.push({ x: rx, slide: null, y: -BH / 2, w, h: BH / 2, rot: 0, target: 0, scrape: 0 });
    xs.push(rx);
  }
});

test('the bulldozer clears the street once the dust settles', () => {
  const { game } = newGame();
  game.cam.y = -game.viewH + 20; // the street is in view
  for (const x of [60, 90, -70]) {
    game.rubble.push({ x, slide: null, y: -BH / 2, w: BW / 2, h: BH / 2, rot: 0, target: 0, scrape: 0 });
  }
  game.crewIn = 0.1;
  until(game, () => game.dozer);
  assert.equal(game.dozer.dir, 1, 'comes from the side with less rubble');
  until(game, () => !game.dozer && game.rubble.length === 0, 60);
});

test('debris that hits the street becomes rubble', () => {
  const { game } = playing();
  game.cam.y = -game.viewH + 20;
  drop(game, 0);
  drop(game, 30);
  until(game, () => game.rubble.length === 1, 5);
  assert.equal(game.debris.length, 0);
});

// --- the camera -------------------------------------------------------------------

test('a new block only arrives once the camera has caught up with the tower', () => {
  const { game } = playing();
  stack(game, 10);
  game.cam.y = 0;
  game.nextIn = 0;
  game.update(DT);
  assert.equal(game.hang, null);
  until(game, () => game.hang);
  assert.ok(Math.abs(game.cam.y - game.camTargetY()) < 3);
});
