import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, loadBest, saveBest, SENSITIVITY_MIN, SENSITIVITY_MAX } from '../src/storage.js';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
}

beforeEach(() => {
  globalThis.localStorage = new MemoryStorage();
});

test('settings default to sound and music on, everything else off, sensitivity 100%', () => {
  assert.deepEqual(loadSettings(), { sound: true, music: true, invertY: false, tilt: false, sensitivity: 1 });
});

test('saved settings round-trip', () => {
  const s = { sound: false, music: true, invertY: true, tilt: true, sensitivity: 1.25 };
  saveSettings(s);
  assert.deepEqual(loadSettings(), s);
  assert.equal(localStorage.getItem('tunnel-arcade.settings'), JSON.stringify(s));
});

test('a stored sensitivity outside the slider range is clamped, and junk falls back to 100%', () => {
  saveSettings({ sensitivity: 9 });
  assert.equal(loadSettings().sensitivity, SENSITIVITY_MAX);
  saveSettings({ sensitivity: 0.1 });
  assert.equal(loadSettings().sensitivity, SENSITIVITY_MIN);
  saveSettings({ sensitivity: 'loud' });
  assert.equal(loadSettings().sensitivity, 1);
  saveSettings({ sensitivity: null });
  assert.equal(loadSettings().sensitivity, SENSITIVITY_MIN, 'null reads as 0 and is clamped');
});

test('a missing setting keeps its default when the others were saved', () => {
  saveSettings({ music: false });
  assert.deepEqual(loadSettings(), { sound: true, music: false, invertY: false, tilt: false, sensitivity: 1 });
});

test('best scores are kept per mode', () => {
  assert.equal(loadBest('classic'), 0);
  saveBest('classic', 420);
  saveBest('mines', 77);
  assert.equal(loadBest('classic'), 420);
  assert.equal(loadBest('mines'), 77);
});

test('scores and settings from before the rename still load, and new saves win', () => {
  localStorage.setItem('tunnel-trouble-3d.best.classic', '300');
  localStorage.setItem('tunnel-trouble-3d.settings', JSON.stringify({ music: false }));
  assert.equal(loadBest('classic'), 300);
  assert.equal(loadSettings().music, false);
  saveBest('classic', 350);
  assert.equal(loadBest('classic'), 350);
});

test('corrupt or unavailable storage never throws', () => {
  localStorage.setItem('tunnel-arcade.best.classic', '{not json');
  assert.equal(loadBest('classic'), 0);
  localStorage.setItem('tunnel-arcade.best.mines', '"abc"');
  assert.equal(loadBest('mines'), 0);
  globalThis.localStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(loadSettings().sound, true);
  assert.equal(loadBest('classic'), 0);
  assert.doesNotThrow(() => saveSettings({ sound: false }));
  assert.doesNotThrow(() => saveBest('classic', 5));
});
