import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, missionInfo, difficulty } from '../src/director.js';
import { MAPS } from '../src/maps.js';
import { BOSS_INFO } from '../src/enemies.js';

// A stand-in for Game that records what the director asks of it.
function fakeGame(number, player = {}) {
  const log = { enemies: [], hints: [], banners: [], sounds: [], songs: [], pickups: [], popups: [], boss: null };
  const g = {
    log,
    camX: 0, halfW: 40, halfH: 24,
    mission: missionInfo(number),
    player: { alive: true, missiles: 4, bombs: 6, stats: { missiles: 4, bombs: 6 }, ...player },
    addEnemy(kind, x, y, opts) {
      const e = { kind, x, y, opts };
      log.enemies.push({ ...e, t: g.director.t });
      return e;
    },
    hint: (k) => log.hints.push(k),
    setBoss: (e) => (log.boss = e),
    spawnPickup: (kind, x, y) => log.pickups.push({ kind, x, y }),
    ui: { banner: (text) => log.banners.push(text), popup: (x, y, text) => log.popups.push(text) },
    audio: { play: (s) => log.sounds.push(s), playSong: (s) => log.songs.push(s) },
  };
  g.director = new Director(g, g.mission);
  return g;
}

function run(g, seconds, dt = 0.05) {
  const end = g.director.t + seconds;
  while (g.director.t < end - 1e-9) g.director.update(dt);
}

const kinds = (g, from = 0, to = Infinity) => g.log.enemies.filter((e) => e.t >= from && e.t < to).map((e) => e.kind);

test('missions cycle through the eight maps in order', () => {
  for (let n = 1; n <= 24; n++) {
    const m = missionInfo(n);
    assert.equal(m.number, n);
    assert.equal(m.theme, (n - 1) % 8);
    assert.equal(m.map, MAPS[m.theme]);
    assert.equal(m.name, MAPS[m.theme].name);
  }
});

test('the boss rotates each time a map comes round again', () => {
  assert.deepEqual([1, 9, 17, 25].map((n) => missionInfo(n).boss), ['bomber', 'ace', 'titan', 'bomber']);
  assert.deepEqual([6, 14, 22].map((n) => missionInfo(n).boss), MAPS[5].bosses);
});

test('every boss a map names exists, and all seven bosses appear', () => {
  const used = new Set(MAPS.flatMap((m) => m.bosses));
  for (const b of used) assert.ok(BOSS_INFO[b], b);
  assert.equal(Object.keys(BOSS_INFO).length, 7);
  assert.deepEqual([...used].sort(), Object.keys(BOSS_INFO).sort());
});

test('missions get longer up to two and a half minutes', () => {
  assert.equal(missionInfo(1).duration, 80);
  assert.equal(missionInfo(5).duration, 120);
  assert.equal(missionInfo(8).duration, 150);
  assert.equal(missionInfo(50).duration, 150);
});

test('difficulty rises with the mission and its rate, speed and spacing are capped', () => {
  assert.deepEqual(difficulty(1), { hp: 1, bossHp: 1, rate: 1, speed: 1, interval: 4 });
  const d = difficulty(100);
  assert.equal(d.rate, 2.2);
  assert.equal(d.speed, 1.5);
  assert.equal(d.interval, 1.5);
  assert.ok(difficulty(100).hp > difficulty(10).hp);
  assert.ok(difficulty(10).bossHp > difficulty(10).hp);
});

test('the first wave arrives after two and a half seconds', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const g = fakeGame(2);
  run(g, 2.4);
  assert.equal(g.log.enemies.length, 0);
  run(g, 0.2);
  assert.ok(g.log.enemies.length > 0);
});

test('mission 1 teaches moving, firing and missiles, and later missions do not', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const g = fakeGame(1);
  run(g, 20);
  // The director asks every frame; Game shows each hint once.
  assert.deepEqual([...new Set(g.log.hints)].filter((h) => h !== 'ground'), ['move', 'fire', 'missile']);
  const g2 = fakeGame(2);
  run(g2, 20);
  assert.deepEqual(g2.log.hints.filter((h) => ['move', 'fire', 'missile'].includes(h)), []);
});

test('ground targets keep coming at least every fourteen seconds or so', (t) => {
  // A constant roll of 0.5 always picks the same air wave, so only the 14 s rule
  // brings in tanks.
  t.mock.method(Math, 'random', () => 0.5);
  const g = fakeGame(1);
  run(g, 14);
  assert.ok(!kinds(g).includes('tank'));
  run(g, 6);
  assert.ok(kinds(g).includes('tank'));
  assert.ok(g.log.hints.includes('ground'));
});

test('early missions draw only from the waves unlocked so far', (t) => {
  let seed = 1;
  t.mock.method(Math, 'random', () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const g = fakeGame(1);
  run(g, 75);
  const seen = new Set(kinds(g));
  assert.ok(!seen.has('dart') && !seen.has('flak'), [...seen].join());
  const g3 = fakeGame(3);
  run(g3, 100);
  assert.ok(new Set(kinds(g3)).has('dart'));
});

test('no new wave starts in the last three seconds, then the boss is announced and arrives', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const g = fakeGame(1);
  run(g, 77);
  const before = g.log.enemies.length;
  run(g, 2.9);
  assert.equal(g.log.enemies.length, before);
  assert.equal(g.director.bossState, 'none');
  run(g, 0.2);
  assert.equal(g.director.bossState, 'warning');
  assert.ok(g.log.banners.some((b) => b.startsWith('WARNING')));
  assert.ok(g.log.sounds.includes('warning'));
  run(g, 2.9);
  assert.equal(g.log.boss, null);
  run(g, 0.2);
  assert.equal(g.director.bossState, 'fight');
  assert.equal(g.log.boss.kind, 'bomber');
  assert.ok(g.log.songs.includes('boss'));
  assert.equal(g.director.progress, 1);
});

test('escorts join the boss fight from mission 2, not on mission 1', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  for (const [n, expectEscorts] of [[1, false], [2, true]]) {
    const g = fakeGame(n);
    g.director.t = g.mission.duration;
    run(g, 3.1);
    const at = g.director.t;
    run(g, 15);
    assert.equal(kinds(g, at).filter((k) => k === 'fighter').length > 0, expectEscorts, `mission ${n}`);
  }
});

test('supply crates drop during the boss fight only while the player is short of ammo', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const full = fakeGame(1);
  full.director.t = full.mission.duration;
  run(full, 3.1 + 17);
  assert.deepEqual(full.log.pickups, []);

  const short = fakeGame(1, { missiles: 1 });
  short.director.t = short.mission.duration;
  run(short, 3.1 + 17);
  assert.deepEqual(short.log.pickups.map((p) => p.kind), ['ammo']);
  assert.ok(short.log.popups.includes('SUPPLY DROP'));
});

test('lava bombs fall only on volcano maps, and pause while the boss is announced', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  const volcano = fakeGame(6);
  assert.equal(volcano.mission.map.hazard, 'lava');
  run(volcano, 7.9);
  assert.ok(!kinds(volcano).includes('meteor'));
  run(volcano, 0.2);
  assert.ok(kinds(volcano).includes('meteor'));
  assert.ok(volcano.log.hints.includes('lava'));

  const calm = fakeGame(1);
  run(calm, 40);
  assert.ok(!kinds(calm).includes('meteor'));

  const warn = fakeGame(6);
  warn.director.t = warn.mission.duration;
  warn.director.hazardT = 0.1;
  warn.director.update(0.05); // starts the warning
  const at = warn.director.t;
  run(warn, 2.8);
  assert.ok(!kinds(warn, at).includes('meteor'));
});
