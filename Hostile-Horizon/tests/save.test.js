import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { installStorage } from './storage.js';
import {
  UPGRADES, upgradeCost, emptyUpgrades, defaultSave, loadSave, writeSave, applyGod,
  isGodEnabled, setGodEnabled, switchProfile, resetProgress, GOD_CREDITS, GOD_MISSIONS,
} from '../src/save.js';
import { PLANE_BY_ID } from '../src/planes.js';

const MAIN = 'hostile-horizon:save:v1';
const GOD = 'hostile-horizon:save:god';
let store;
beforeEach(() => {
  store = installStorage();
});

test('upgrade cost grows by 1.8x per level, scaled by the plane and rounded to tens', () => {
  const armor = UPGRADES.find((u) => u.id === 'armor');
  assert.equal(upgradeCost(armor, 0), 120);
  assert.equal(upgradeCost(armor, 1), 220); // 216
  assert.equal(upgradeCost(armor, 2, PLANE_BY_ID.viper), 580); // 583.2
  assert.equal(upgradeCost(armor, 4, PLANE_BY_ID.nova), 7560); // 7558.272
  for (const u of UPGRADES) for (let l = 0; l < u.max; l++) assert.equal(upgradeCost(u, l) % 10, 0);
});

test('every upgrade track has five levels and starts at zero', () => {
  assert.deepEqual(Object.keys(emptyUpgrades()), UPGRADES.map((u) => u.id));
  for (const u of UPGRADES) assert.equal(u.max, 5);
  assert.ok(Object.values(emptyUpgrades()).every((v) => v === 0));
});

test('a fresh save owns only the Hawk, with mission 1 unlocked', () => {
  const s = loadSave();
  assert.equal(s.profile, 'main');
  assert.equal(s.credits, 0);
  assert.equal(s.unlocked, 1);
  assert.equal(s.plane, 'hawk');
  assert.deepEqual(Object.keys(s.planes), ['hawk']);
  assert.equal(s.settings.autofire, null);
});

test('a save round-trips through storage', () => {
  const s = loadSave();
  s.credits = 1234;
  s.unlocked = 5;
  s.planes.viper = { upgrades: { ...emptyUpgrades(), guns: 2 } };
  s.plane = 'viper';
  writeSave(s);
  const back = loadSave();
  assert.equal(back.credits, 1234);
  assert.equal(back.unlocked, 5);
  assert.equal(back.plane, 'viper');
  assert.equal(back.planes.viper.upgrades.guns, 2);
});

test('a v1 save moves its single set of upgrades to the Hawk', () => {
  store.set(MAIN, JSON.stringify({ version: 1, credits: 50, upgrades: { armor: 3, guns: 1 } }));
  const s = loadSave();
  assert.equal(s.version, 2);
  assert.equal(s.credits, 50);
  assert.equal(s.upgrades, undefined);
  assert.deepEqual(s.planes.hawk.upgrades, { ...emptyUpgrades(), armor: 3, guns: 1 });
});

test('loading drops unknown planes, fills missing upgrade tracks and falls back to the Hawk', () => {
  store.set(MAIN, JSON.stringify({
    plane: 'zeppelin',
    planes: { zeppelin: { upgrades: {} }, raptor: { upgrades: { rate: 4 } } },
    settings: { sfx: false },
  }));
  const s = loadSave();
  assert.deepEqual(Object.keys(s.planes).sort(), ['hawk', 'raptor']);
  assert.deepEqual(s.planes.raptor.upgrades, { ...emptyUpgrades(), rate: 4 });
  assert.equal(s.plane, 'hawk');
  assert.equal(s.settings.sfx, false);
  assert.equal(s.settings.music, true);
});

test('a corrupt save loads as a fresh one', () => {
  store.set(MAIN, '{not json');
  assert.deepEqual({ ...loadSave(), profile: undefined }, { ...defaultSave(), profile: undefined });
  store.set(MAIN, 'null');
  assert.equal(loadSave().credits, 0);
});

test('storage that throws (private mode) does not break loading or saving', () => {
  const deny = () => {
    throw new Error('denied');
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: deny, setItem: deny, removeItem: deny },
    configurable: true,
    writable: true,
  });
  assert.equal(loadSave().credits, 0);
  assert.doesNotThrow(() => writeSave(defaultSave()));
  assert.equal(isGodEnabled(), false);
  assert.doesNotThrow(() => setGodEnabled(true));
});

test('the god profile always has unlimited credits and every mission', () => {
  const s = loadSave('god');
  assert.equal(s.profile, 'god');
  assert.equal(s.credits, GOD_CREDITS);
  assert.equal(s.unlocked, GOD_MISSIONS);
  s.credits = 3;
  applyGod(s);
  assert.equal(s.credits, GOD_CREDITS);
  const main = loadSave('main');
  main.credits = 3;
  applyGod(main);
  assert.equal(main.credits, 3);
});

test('the god flag persists', () => {
  assert.equal(isGodEnabled(), false);
  setGodEnabled(true);
  assert.equal(isGodEnabled(), true);
  setGodEnabled(false);
  assert.equal(isGodEnabled(), false);
});

test('switching profiles keeps the two saves apart and carries settings over', () => {
  const save = loadSave('main');
  save.credits = 700;
  save.settings.music = false;
  switchProfile(save, true);
  assert.equal(save.profile, 'god');
  assert.equal(save.credits, GOD_CREDITS);
  assert.equal(save.settings.music, false);
  assert.equal(isGodEnabled(), true);
  assert.equal(JSON.parse(store.get(MAIN)).credits, 700);

  save.planes.nova = { upgrades: emptyUpgrades() };
  switchProfile(save, false);
  assert.equal(save.profile, 'main');
  assert.equal(save.credits, 700);
  assert.equal(save.planes.nova, undefined);
  assert.ok(JSON.parse(store.get(GOD)).planes.nova);
  assert.equal(isGodEnabled(), false);
});

test('resetting progress keeps settings and the profile', () => {
  const save = loadSave('main');
  save.credits = 999;
  save.unlocked = 7;
  save.settings.sfx = false;
  save.planes.viper = { upgrades: emptyUpgrades() };
  resetProgress(save);
  assert.equal(save.credits, 0);
  assert.equal(save.unlocked, 1);
  assert.deepEqual(Object.keys(save.planes), ['hawk']);
  assert.equal(save.settings.sfx, false);
  assert.equal(save.profile, 'main');
  assert.equal(JSON.parse(store.get(MAIN)).credits, 0);

  const god = loadSave('god');
  resetProgress(god);
  assert.equal(god.profile, 'god');
  assert.equal(god.credits, GOD_CREDITS);
});
