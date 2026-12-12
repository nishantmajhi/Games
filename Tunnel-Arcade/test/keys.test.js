import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY_AXES, keyIntent } from '../src/logic/keys.js';

test('arrow keys and WASD steer, and the page never scrolls with them', () => {
  for (const code of Object.keys(KEY_AXES)) {
    assert.deepEqual(keyIntent(code), { preventDefault: true, action: null }, code);
  }
  assert.deepEqual(KEY_AXES.ArrowLeft, KEY_AXES.KeyA);
  assert.deepEqual(KEY_AXES.ArrowUp, [0, 1], 'up on the keyboard is up on screen');
});

test('Enter and Space are the confirm shortcut when nothing is focused', () => {
  assert.equal(keyIntent('Enter').action, 'confirm');
  assert.equal(keyIntent('Space').action, 'confirm');
  assert.equal(keyIntent('Space').preventDefault, true, 'Space must not scroll the page');
});

test('Escape and P are the pause shortcut', () => {
  assert.deepEqual(keyIntent('Escape'), { preventDefault: false, action: 'pause' });
  assert.deepEqual(keyIntent('KeyP'), { preventDefault: false, action: 'pause' });
});

test('other keys do nothing but are left to the browser', () => {
  assert.deepEqual(keyIntent('KeyQ'), { preventDefault: false, action: null });
  assert.deepEqual(keyIntent('Tab'), { preventDefault: false, action: null });
});

// Regression: with Settings focused on the menu, Enter started a run and then opened Settings
// over it, and Space started a run and never opened How to Play. A focused button owns
// Enter and Space; the shortcut must neither fire nor swallow the button's own activation.
test('Enter and Space on a focused button press that button, not the confirm shortcut', () => {
  for (const code of ['Enter', 'Space']) {
    assert.deepEqual(keyIntent(code, { onControl: true }), { preventDefault: false, action: null }, code);
  }
});

test('a focused button does not change steering or the pause keys', () => {
  assert.deepEqual(keyIntent('ArrowLeft', { onControl: true }), { preventDefault: true, action: null });
  assert.equal(keyIntent('Escape', { onControl: true }).action, 'pause');
  assert.equal(keyIntent('KeyP', { onControl: true }).action, 'pause');
});

test('inside a Settings / How to Play panel only Escape reaches the game', () => {
  for (const code of ['Enter', 'Space', 'ArrowLeft', 'ArrowRight', 'KeyP', 'Tab']) {
    assert.equal(keyIntent(code, { inPanel: true }), null, code);
  }
  assert.equal(keyIntent('Escape', { inPanel: true }).action, 'pause');
});
