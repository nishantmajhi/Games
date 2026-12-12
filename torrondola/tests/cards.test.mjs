import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded, withRandom } from './helpers.mjs';
import { CARDS, RARITY, computeMods, dealCards } from '../src/cards.js';
import { CFG } from '../src/config.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('with no blessings the numbers are the plain config', () => {
  assert.deepEqual(computeMods({}), {
    swing: 1,
    damping: 1,
    toppleAt: CFG.toppleAt,
    perfectTol: CFG.perfectTol,
    keepCombo: false,
    momentum: CFG.dropMomentum,
    perfectMult: 1,
    pointMult: 1,
  });
});

test('each card does what the README says it does', () => {
  close(computeMods({ espresso: 1 }).swing, 0.88); // 12% slower
  close(computeMods({ espresso: 3 }).swing, 0.88 ** 3);
  assert.equal(computeMods({ ancora: 1 }).damping, 2); // sway dies twice as fast
  close(computeMods({ cemento: 1 }).toppleAt, CFG.toppleAt * 1.3); // 30% further
  assert.equal(computeMods({ calamita: 2 }).perfectTol, CFG.perfectTol + 4); // +2 px each
  assert.equal(computeMods({ pazienza: 1 }).keepCombo, true);
  assert.equal(computeMods({ piuma: 1 }).momentum, 0); // straight down
  assert.equal(computeMods({ doppio: 1 }).perfectMult, 2);
  assert.equal(computeMods({ doppio: 3 }).perfectMult, 8);
  const az = computeMods({ azzardo: 1 });
  close(az.swing, 1.2); // 20% faster
  assert.equal(az.pointMult, 2);
});

test('blessings combine', () => {
  close(computeMods({ espresso: 1, azzardo: 1 }).swing, 0.88 * 1.2);
});

test('two CALAMITA still leave the perfect zone inside the good zone', () => {
  const max = CARDS.find((c) => c.id === 'calamita').max;
  assert.ok(computeMods({ calamita: max }).perfectTol < CFG.goodTol);
});

test('every card has a name, a rarity, a limit and two lines of text', () => {
  const ids = new Set();
  for (const c of CARDS) {
    assert.ok(!ids.has(c.id), `duplicate ${c.id}`);
    ids.add(c.id);
    assert.ok(RARITY[c.rarity], c.id);
    assert.ok(c.max >= 1, c.id);
    assert.equal(c.text.length, 2, c.id);
  }
});

test('a deal is three different cards', () => {
  for (let s = 1; s <= 200; s++) {
    const hand = seeded(s, () => dealCards({}, CFG.lives));
    assert.equal(hand.length, 3);
    assert.equal(new Set(hand.map((c) => c.id)).size, 3);
  }
});

test('a card held as many times as it allows is never dealt again', () => {
  const owned = { pazienza: 1, piuma: 1, doppio: 3 };
  for (let s = 1; s <= 300; s++) {
    for (const c of seeded(s, () => dealCards(owned, CFG.lives))) {
      assert.ok(!['pazienza', 'piuma', 'doppio'].includes(c.id), c.id);
    }
  }
});

test('GATTO is not offered once lives are full', () => {
  for (let s = 1; s <= 300; s++) {
    assert.ok(!seeded(s, () => dealCards({}, CFG.maxLives)).some((c) => c.id === 'gatto'));
  }
  const offered = new Set();
  for (let s = 1; s <= 300; s++) for (const c of seeded(s, () => dealCards({}, CFG.maxLives - 1))) offered.add(c.id);
  assert.ok(offered.has('gatto'));
});

test('fewer cards than asked for when the pool runs short, none when it is empty', () => {
  const allBut = (keep) => Object.fromEntries(CARDS.filter((c) => !keep.includes(c.id)).map((c) => [c.id, c.max]));
  assert.deepEqual(
    dealCards(allBut(['ancora']), CFG.lives).map((c) => c.id),
    ['ancora'],
  );
  assert.deepEqual(dealCards(allBut([]), CFG.lives), []);
});

test('rarer cards come up less often', () => {
  const counts = [0, 0, 0];
  for (let s = 1; s <= 3000; s++) counts[seeded(s, () => dealCards({}, CFG.lives, 1))[0].rarity]++;
  // Weights 6, 3 and 1.5 over four common, four uncommon and one rare card.
  const share = counts.map((n) => n / 3000);
  assert.ok(share[0] > 0.6 && share[0] < 0.7, String(share));
  assert.ok(share[1] > 0.27 && share[1] < 0.37, String(share));
  assert.ok(share[2] > 0.02 && share[2] < 0.07, String(share));
});

test('a roll at the very top of the range still picks a card', () => {
  const hand = withRandom([0.9999999999], () => dealCards({}, CFG.lives, 1));
  assert.equal(hand.length, 1);
  assert.equal(hand[0].id, CARDS[CARDS.length - 1].id);
});
