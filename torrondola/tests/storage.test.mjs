import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { storage } from './helpers.mjs';
import { loadSave, writeSave } from '../src/storage.js';

const KEY = 'torrondola-save-v1';

beforeEach(() => {
  storage.map.clear();
  storage.blocked = false;
});

test('a first visit starts with an empty save', () => {
  assert.deepEqual(loadSave(), {});
});

test('what is written is read back', () => {
  writeSave({ best: 1234, bestFloors: 17, muted: true });
  assert.deepEqual(loadSave(), { best: 1234, bestFloors: 17, muted: true });
  assert.equal(storage.map.get(KEY), '{"best":1234,"bestFloors":17,"muted":true}');
});

test('a save that is not JSON is ignored rather than stopping the game', () => {
  storage.map.set(KEY, '{not json');
  assert.deepEqual(loadSave(), {});
});

test('with storage blocked the game still loads and saving is a no-op', () => {
  storage.blocked = true;
  assert.deepEqual(loadSave(), {});
  assert.doesNotThrow(() => writeSave({ best: 1 }));
});

test('regression: a save that is JSON but not an object loads as an empty save', () => {
  // The game writes properties onto what loadSave returns (best, bestFloors,
  // muted). In a module, writing a property onto a number or a string throws,
  // so a save of "5" crashed the frame loop at the first game over or mute.
  for (const value of ['5', '"text"', 'true', '[1,2]', 'null']) {
    storage.map.set(KEY, value);
    const save = loadSave();
    assert.deepEqual(save, {}, value);
    assert.doesNotThrow(() => {
      save.best = 1;
      save.muted = true;
    }, value);
  }
});
