import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, getMap } from '../src/maps.js';

test('eight theatres with unique ids, three bosses each', () => {
  assert.equal(MAPS.length, 8);
  assert.equal(new Set(MAPS.map((m) => m.id)).size, 8);
  for (const m of MAPS) assert.equal(m.bosses.length, 3, m.id);
});

test('the theatres are the ones the README lists, in order', () => {
  assert.deepEqual(MAPS.map((m) => m.name), [
    'Verdant Valley', 'Red Canyon', 'Coastal Assault', 'Frozen Front',
    'Storm Front', 'Volcano Ridge', 'Metropolis', 'Night Siege',
  ]);
});

test('hazards sit on the maps the README says, and only known ones are used', () => {
  const hazards = Object.fromEntries(MAPS.filter((m) => m.hazard).map((m) => [m.id, m.hazard]));
  assert.deepEqual(hazards, { storm: 'lightning', volcano: 'lava', city: 'vigilantes', night: 'watchtowers' });
  assert.deepEqual(MAPS.filter((m) => m.naval).map((m) => m.id), ['coast']);
});

test('terrain, scenery and weather use only the kinds the world knows', () => {
  for (const m of MAPS) {
    assert.ok(['hills', 'canyon', 'ocean', 'volcano', 'city'].includes(m.terrain), m.id);
    assert.ok(['forest', 'desert', 'snow', 'island', 'volcanic', 'city'].includes(m.scenery), m.id);
    if (m.weather) assert.ok(['rain', 'snow', 'sand', 'ash'].includes(m.weather), m.id);
  }
});

test('getMap wraps any index, negative ones included', () => {
  assert.equal(getMap(0), MAPS[0]);
  assert.equal(getMap(8), MAPS[0]);
  assert.equal(getMap(13), MAPS[5]);
  assert.equal(getMap(-1), MAPS[7]);
  assert.equal(getMap(-9), MAPS[7]);
});
