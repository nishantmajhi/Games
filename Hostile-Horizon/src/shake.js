// Camera shake with a hard limit, so a chain of explosions never hides the action.
//
// Three things keep it readable however many blasts overlap:
//  - each kick only adds part of the room left below 1, so kicks cannot pile up;
//  - the camera glides along smooth waves instead of jumping to a random spot each frame;
//  - shaking that goes on for a while fades (fatigue), and recovers once things calm down.

export const MAX_OFFSET = 0.8; // world units; the view is at least 48 units tall
const DECAY = 1.9; // trauma lost per second
const TIRE = 1.1; // how fast fatigue follows the trauma up
const RECOVER = 0.5; // and back down
const FATIGUE_CUT = 0.75; // share of the shake removed when fully tired

export class Shake {
  constructor() {
    this.reset();
  }

  reset() {
    this.trauma = 0;
    this.fatigue = 0;
    this.t = 0;
    this.x = 0;
    this.y = 0;
  }

  // `a` is the strength of the blow: about 0.2 for a small kill, 2 for a dying boss.
  add(a) {
    this.trauma += (1 - this.trauma) * (1 - Math.exp(-0.8 * a));
  }

  update(dt) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - DECAY * dt);
    const rate = this.trauma > this.fatigue ? TIRE : RECOVER;
    this.fatigue += (this.trauma - this.fatigue) * Math.min(1, rate * dt);
    const amp = MAX_OFFSET * this.trauma ** 1.5 * (1 - FATIGUE_CUT * this.fatigue);
    // Unrelated frequencies (5 to 10 Hz), so the path never visibly repeats.
    const t = this.t;
    this.x = amp * (0.6 * Math.sin(t * 37) + 0.4 * Math.sin(t * 61 + 1.3));
    this.y = amp * (0.6 * Math.sin(t * 43 + 2.1) + 0.4 * Math.sin(t * 57 + 4.2));
  }
}
