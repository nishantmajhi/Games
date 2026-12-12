const KEY = 'torrondola-save-v1';

// Only a plain object can hold the fields the game writes back into it.
export function loadSave() {
  try {
    const save = JSON.parse(localStorage.getItem(KEY));
    return save && typeof save === 'object' && !Array.isArray(save) ? save : {};
  } catch {
    return {};
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage blocked (private mode, etc.): the game still runs, best scores just aren't kept.
  }
}
