// Keyboard routing: which keys steer, which trigger the game's shortcuts, and when the
// browser's own handling of a key has to be suppressed. Pure so it can be unit tested.

export const KEY_AXES = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};

// Focused elements that activate themselves on Enter / Space.
export const CONTROL_SELECTOR = 'button, input, select, textarea, a[href], [role="button"], [role="switch"]';

// What a keydown means. `inPanel`: the key was pressed inside the Settings / How to Play
// panel, whose controls keep their own keys (slider arrows, Space toggles), Escape aside.
// `onControl`: a button or other control has focus, so Enter / Space press that control
// instead of firing the confirm shortcut.
// Returns null when the game ignores the key, otherwise
// { preventDefault, action: 'confirm' | 'pause' | null }.
export function keyIntent(code, { inPanel = false, onControl = false } = {}) {
  if (inPanel && code !== 'Escape') return null;
  const activates = code === 'Enter' || code === 'Space';
  let action = null;
  if (activates && !onControl) action = 'confirm';
  else if (code === 'Escape' || code === 'KeyP') action = 'pause';
  return { preventDefault: code in KEY_AXES || (code === 'Space' && !onControl), action };
}
