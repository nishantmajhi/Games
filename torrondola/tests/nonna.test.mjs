import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSound, read, withRandom } from './helpers.mjs';
import { Nonna } from '../src/nonna.js';

const nonna = () => new Nonna(fakeSound());

// Lets a mood settle: the face eases toward it over a few frames.
function settle(n, mood, danger = 0) {
  n.feel(mood, 100);
  for (let i = 0; i < 120; i++) n.update(1 / 60, danger);
  n.blinkT = -1;
  n.talkT = 0;
  return n.face;
}

test('every event the game reports has lines for her to say', () => {
  const events = new Set();
  for (const file of ['src/game.js']) {
    for (const m of read(file).matchAll(/nonna\.say\('([a-zA-Z]+)'/g)) events.add(m[1]);
  }
  events.add('over').add('overBest'); // chosen with a ternary in finish()
  assert.ok(events.size > 15);
  for (const e of events) {
    const n = nonna();
    n.say(e, { force: true });
    assert.ok(n.text.length > 0, e);
  }
});

test('she speaks a line, babbles one blip per two letters and stays quiet for a moment', () => {
  const sound = fakeSound();
  const n = new Nonna(sound);
  withRandom([0], () => n.say('miss', { mood: 'shocked' }));
  assert.equal(n.text, 'MAMMA MIA!');
  assert.equal(n.mood, 'shocked');
  assert.ok(n.textT > 0 && n.quiet > 0 && n.talkT > 0);
  assert.deepEqual(sound.played.at(-1), ['babble', 'MAMMA MIA!'.length]);
});

test('she does not talk over herself unless forced', () => {
  const n = nonna();
  n.say('start', { force: true });
  const first = n.text;
  n.say('miss');
  assert.equal(n.text, first);
  n.say('miss', { force: true });
  assert.notEqual(n.text, first);
  n.update(1.3, 0); // the 1.2 s cooldown runs out
  n.say('good');
  assert.ok(['NON MALE!', 'QUASI!', 'DAI!'].includes(n.text));
});

test('a chance below one makes her speak only some of the time, but the mood always shows', () => {
  const n = nonna();
  withRandom([0.9], () => n.say('perfect', { mood: 'happy', chance: 0.35 }));
  assert.equal(n.text, '');
  assert.equal(n.mood, 'happy');
  withRandom([0.1, 0], () => n.say('perfect', { chance: 0.35 }));
  assert.equal(n.text, 'SI!');
});

test('after a reaction she goes back to neutral, or to worried while the tower is in danger', () => {
  const n = nonna();
  n.feel('happy', 0.5);
  n.update(0.6, 0);
  assert.equal(n.mood, 'neutral');
  n.feel('happy', 0.5);
  n.update(0.6, 0.8);
  assert.equal(n.mood, 'worried');
});

test('each mood settles into its own face', () => {
  assert.deepEqual(settle(nonna(), 'neutral'), { eyes: 'open', look: 0, brows: 'relaxed', mouth: 'smile1', blush: false });
  assert.deepEqual(settle(nonna(), 'happy'), { eyes: 'open', look: 0, brows: 'raised', mouth: 'smile2', blush: false });
  assert.deepEqual(settle(nonna(), 'ecstatic'), { eyes: 'happy', look: 0, brows: 'raised', mouth: 'laugh', blush: true });
  assert.deepEqual(settle(nonna(), 'worried'), { eyes: 'open', look: 0, brows: 'worried', mouth: 'frown1', blush: false });
  assert.deepEqual(settle(nonna(), 'shocked'), { eyes: 'wide', look: 0, brows: 'raised', mouth: 'o2', blush: false });
  assert.deepEqual(settle(nonna(), 'sad'), { eyes: 'half', look: 0, brows: 'worried', mouth: 'frown2', blush: false });
});

test('a blink half-closes, closes, then half-closes the eyes', () => {
  const n = nonna();
  settle(n, 'neutral');
  n.blinkT = 0.02;
  assert.equal(n.face.eyes, 'half');
  n.blinkT = 0.1;
  assert.equal(n.face.eyes, 'closed');
  n.blinkT = 0.18;
  assert.equal(n.face.eyes, 'half');
  n.update(0.05, 0);
  assert.equal(n.blinkT, -1);
});

test('her mouth moves while she talks', () => {
  const n = nonna();
  settle(n, 'neutral');
  n.talkT = 0.07 * 2 + 0.01; // an even beat: mouth open
  assert.equal(n.face.mouth, 'talk');
  n.talkT = 0.07 * 1 + 0.01; // odd beat: resting mouth
  assert.equal(n.face.mouth, 'smile1');
});

test('she looks at you while she talks', () => {
  const n = nonna();
  n.look = 1;
  n.say('title', { force: true });
  assert.equal(n.look, 0);
});
