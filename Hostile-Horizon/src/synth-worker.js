// Renders the sound library off the main thread, music first (the title screen needs it).
import { SOUNDS, INSTRUMENT_NOTE, render } from './synth.js';

const music = [...Object.keys(INSTRUMENT_NOTE), 'taiko', 'drum', 'cymbal'];
const names = [...new Set([...music, 'ui', ...Object.keys(SOUNDS)])];
for (const name of names) {
  for (let take = 0; take < SOUNDS[name][1]; take++) {
    const data = render(name, take);
    postMessage({ key: name + take, data }, [data.buffer]);
  }
}
postMessage({ done: true });
