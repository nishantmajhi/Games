import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installStorage } from './storage.js';
import { missionBonus, accuracy, recordSortie } from '../src/progress.js';
import { loadSave, switchProfile, GOD_CREDITS } from '../src/save.js';

const MAIN = 'hostile-horizon:save:v1';
let store;
beforeEach(() => {
  store = installStorage();
});

const sortie = (over = {}) => ({ success: true, mission: 3, score: 5000, kills: 20, credits: 400, hpRatio: 0.5, ...over });

test('the mission bonus is paid only for a win and grows with the mission and remaining hull', () => {
  assert.equal(missionBonus(false, 5, 1), 0);
  assert.equal(missionBonus(true, 1, 0), 225);
  assert.equal(missionBonus(true, 3, 0.5), 150 + 225 + 50);
  assert.equal(missionBonus(true, 3, 1), 150 + 225 + 100);
});

test('accuracy counts every gun stream and is capped at 100', () => {
  assert.equal(accuracy(0, 0, 1), 0);
  assert.equal(accuracy(100, 50, 1), 50);
  assert.equal(accuracy(100, 50, 2), 25);
  assert.equal(accuracy(10, 40, 3), 100);
});

test('a win adds credits and bonus, unlocks the next mission and sets the high score', () => {
  const save = loadSave();
  save.unlocked = 3;
  const r = recordSortie(save, sortie());
  assert.deepEqual(r, { bonus: 425, total: 825, newHigh: true });
  assert.equal(save.credits, 825);
  assert.equal(save.unlocked, 4);
  assert.equal(save.stats.wins, 1);
  assert.equal(save.stats.kills, 20);
  assert.equal(save.highScore, 5000);
  assert.equal(JSON.parse(store.get(MAIN)).credits, 825);
});

test('a loss keeps the credits collected but unlocks nothing', () => {
  const save = loadSave();
  save.highScore = 9000;
  const r = recordSortie(save, sortie({ success: false }));
  assert.deepEqual(r, { bonus: 0, total: 400, newHigh: false });
  assert.equal(save.unlocked, 1);
  assert.equal(save.stats.wins, 0);
  assert.equal(save.highScore, 9000);
});

test('replaying an earlier mission never lowers the unlocked count', () => {
  const save = loadSave();
  save.unlocked = 8;
  recordSortie(save, sortie({ mission: 2 }));
  assert.equal(save.unlocked, 8);
});

// Typing "godmode" during a sortie swaps the save under the running mission. The result
// used to land in whichever profile was active at the end, so a god-mode win on mission
// 40 unlocked mission 41 and paid out in the real save.
test('a sortie is recorded in the profile it was flown under, even if god mode was toggled mid-flight', () => {
  const GOD = 'hostile-horizon:save:god';
  const save = loadSave('god');
  const flownAs = save.profile;
  switchProfile(save, false);
  const r = recordSortie(save, sortie({ mission: 40 }), flownAs);
  assert.equal(save.profile, 'main');
  assert.equal(save.credits, 0);
  assert.equal(save.unlocked, 1);
  assert.equal(save.stats.wins, 0);
  assert.equal(JSON.parse(store.get(MAIN)).unlocked, 1);
  const god = JSON.parse(store.get(GOD));
  assert.equal(god.stats.wins, 1);
  assert.equal(god.stats.kills, 20);
  assert.equal(r.total, 400 + missionBonus(true, 40, 0.5));
});

test('a real sortie toggled into god mode mid-flight still pays the real save', () => {
  const save = loadSave('main');
  const flownAs = save.profile;
  switchProfile(save, true);
  recordSortie(save, sortie(), flownAs);
  assert.equal(save.profile, 'god');
  assert.equal(save.credits, GOD_CREDITS);
  const main = JSON.parse(store.get(MAIN));
  assert.equal(main.credits, 825);
  assert.equal(main.unlocked, 4);
});

test('god-profile credits stay unlimited after a sortie', () => {
  const save = loadSave('god');
  recordSortie(save, sortie());
  assert.equal(save.credits, GOD_CREDITS);
});
