import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOUNDS, INSTRUMENT_NOTE, RATE, render } from '../src/synth.js';
import { SONGS, STINGS, eventsAt } from '../src/score.js';

const src = new URL('../src/', import.meta.url);

test('every sound renders clean: finite, audible, not clipped, silent at the end', () => {
  for (const [name, [, takes]] of Object.entries(SOUNDS)) {
    for (let take = 0; take < takes; take++) {
      const data = render(name, take);
      let peak = 0;
      let sum = 0;
      for (const v of data) {
        assert.ok(Number.isFinite(v), `${name} has a bad sample`);
        peak = Math.max(peak, Math.abs(v));
        sum += v;
      }
      assert.ok(peak > 0.3 && peak <= 1, `${name} peak ${peak}`);
      assert.ok(Math.abs(sum / data.length) < 0.03, `${name} has a DC offset`);
      if (name !== 'jet') assert.ok(Math.abs(data[data.length - 1]) < 1e-3, `${name} ends with a click`);
    }
  }
});

test('takes of a sound differ, and each is repeatable', () => {
  assert.notDeepEqual(render('hit', 0), render('hit', 1));
  assert.deepEqual(render('hit', 1), render('hit', 1));
});

test('the jet loops without a jump', () => {
  const d = render('jet');
  assert.equal(d.length, 3 * RATE);
  let step = 0;
  for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
  assert.ok(Math.abs(d[0] - d[d.length - 1]) <= step);
});

test('every sound the game asks for exists', () => {
  const engine = readFileSync(new URL('audio.js', src), 'utf8');
  const table = engine.slice(engine.indexOf('const PLAY'), engine.indexOf('const BLASTS'));
  const known = new Map([...table.matchAll(/^ {2}(\w+): \{(?: sample: '(\w+)')?/gm)].map((m) => [m[1], m[2] || m[1]]));
  for (const [name, sample] of known) assert.ok(SOUNDS[sample], `${name} has no sample`);
  for (const file of readdirSync(src).filter((f) => f.endsWith('.js'))) {
    const code = readFileSync(new URL(file, src), 'utf8');
    for (const [, name] of code.matchAll(/audio\.play\('(\w+)'/g)) {
      assert.ok(known.has(name) || STINGS[name], `${file} plays unknown sound ${name}`);
    }
    for (const [, name] of code.matchAll(/audio\.playSong\('(\w+)'/g)) assert.ok(SONGS[name], name);
  }
});

test('the score only uses real instruments, at pitches they can play', () => {
  const check = (name, note, vol) => {
    assert.ok(SOUNDS[name], name);
    assert.ok(vol > 0 && vol <= 1, `${name} volume ${vol}`);
    if (INSTRUMENT_NOTE[name]) assert.ok(Math.abs(note - INSTRUMENT_NOTE[name]) <= 15, `${name} plays ${note}`);
    else assert.equal(note, 0);
  };
  for (const song of Object.values(SONGS)) {
    const steps = song.chords.length * 16;
    let first = 0;
    let second = 0;
    for (let s = 0; s < steps * 2; s++) {
      const events = eventsAt(song, s);
      for (const [name, note, , vol] of events) check(name, note, vol);
      if (s < steps) first += events.length;
      else second += events.length;
    }
    assert.ok(second > first, 'songs build up on the first pass');
    for (const [bar, step, , len] of song.horns.notes) {
      assert.ok(bar < song.chords.length && step + len <= 16);
    }
  }
  for (const notes of Object.values(STINGS)) for (const [, name, note, , vol] of notes) check(name, note, vol);
});
