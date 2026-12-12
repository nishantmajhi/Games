// What a finished sortie earns, and the save it is recorded in.
import { applyGod, loadSave, writeSave } from './save.js';

export function missionBonus(success, mission, hpRatio) {
  return success ? 150 + 75 * mission + Math.round(hpRatio * 100) : 0;
}

// Share of rounds fired that hit something. `shots` counts trigger pulls, and each pull
// fires one round per gun stream.
export function accuracy(shots, hits, streams) {
  return shots ? Math.min(100, Math.round((hits / (shots * streams)) * 100)) : 0;
}

// Adds a sortie's results to the save of `profile`, the profile the sortie was flown under,
// writes it, and returns what the result screen shows. `current` is the save in use now;
// if god mode was toggled mid-flight it belongs to the other profile and is left alone.
export function recordSortie(current, { success, mission, score, kills, credits, hpRatio }, profile = current.profile) {
  const save = profile === current.profile ? current : loadSave(profile);
  const bonus = missionBonus(success, mission, hpRatio);
  const total = credits + bonus;
  save.credits += total;
  save.stats.kills += kills;
  if (success) {
    save.stats.wins++;
    save.unlocked = Math.max(save.unlocked, mission + 1);
  }
  const newHigh = score > save.highScore;
  if (newHigh) save.highScore = score;
  applyGod(save);
  writeSave(save);
  return { bonus, total, newHigh };
}
