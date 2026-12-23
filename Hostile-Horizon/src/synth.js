// The sound library: every effect and instrument, rendered to plain sample arrays.
// No Web Audio here, so it runs (and is tested) in Node. audio.js plays the results.
import { rng } from './noise.js';

export const RATE = 32000;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- building blocks

// State-variable filter: call run(x), read lp / bp / hp. Safe to sweep.
class Filter {
  constructor(freq, q = 0.7) {
    this.s1 = 0;
    this.s2 = 0;
    this.q = q;
    this.set(freq);
  }

  set(freq) {
    const g = Math.tan(Math.PI * Math.min(freq, RATE * 0.45) / RATE);
    this.g = g;
    this.k = 1 / this.q;
    this.a = 1 / (1 + g * (g + this.k));
  }

  run(x) {
    this.bp = this.a * (this.s1 + this.g * (x - this.s2));
    this.lp = this.s2 + this.g * this.bp;
    this.s1 = 2 * this.bp - this.s1;
    this.s2 = 2 * this.lp - this.s2;
    this.hp = x - this.k * this.bp - this.lp;
    return this.lp;
  }
}

const buffer = (seconds) => new Float32Array(Math.round(seconds * RATE));

// Filtered noise added into `out`. The cutoff glides f0 -> f1 (time constant `glide`)
// while the level rises over `attack` and then dies away with time constant `decay`.
function noise(out, rand, { at = 0, vol = 1, type = 'lp', f0, f1 = f0, glide = 0.1, q = 0.7, attack = 0.001, decay, rough = 0 }) {
  const f = new Filter(f0, q);
  const wob = new Filter(9);
  const start = Math.round(at * RATE);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / RATE;
    if (t > attack && t > decay * 8) break;
    if (f1 !== f0 && (i & 15) === 0) f.set(f1 + (f0 - f1) * Math.exp(-t / glide));
    f.run(rand() * 2 - 1);
    let env = Math.min(1, t / attack) * Math.exp(-t / decay);
    // Rolling, uneven level: turns a hiss into tumbling fire and debris.
    if (rough) env *= Math.max(0, 1 + rough * 12 * wob.run(rand() * 2 - 1));
    out[i] += f[type] * vol * env;
  }
}

// A falling sine: the chest thump under guns, drums and blasts.
function thump(out, { at = 0, vol = 1, f0, f1, glide = 0.05, decay }) {
  let phase = 0;
  const start = Math.round(at * RATE);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / RATE;
    if (t > decay * 8) break;
    phase += (TAU * (f1 + (f0 - f1) * Math.exp(-t / glide))) / RATE;
    out[i] += Math.sin(phase) * vol * Math.min(1, t / 0.002) * Math.exp(-t / decay);
  }
}

// Struck metal: partials that are not in a musical ratio.
function metal(out, { at = 0, vol = 1, freq, ratios = [1, 1.47, 2.09, 2.76, 3.91], decay }) {
  const start = Math.round(at * RATE);
  ratios.forEach((ratio, n) => {
    const w = (TAU * freq * ratio) / RATE;
    const d = decay / (1 + n * 0.6);
    const end = Math.min(out.length, start + Math.round(d * 8 * RATE));
    for (let i = start; i < end; i++) {
      const t = (i - start) / RATE;
      out[i] += Math.sin(w * (i - start)) * (vol / (n + 1)) * Math.min(1, t / 0.001) * Math.exp(-t / d);
    }
  });
}

// A steady tone with rounded edges, as heard through a pilot's headset.
function headset(out, { at = 0, vol = 1, freq, len }) {
  const start = Math.round(at * RATE);
  const n = Math.round(len * RATE);
  for (let i = 0; i < n && start + i < out.length; i++) {
    const edge = Math.min(1, i / 120, (n - i) / 120);
    const w = (TAU * freq * i) / RATE;
    out[start + i] += (Math.sin(w) + 0.25 * Math.sin(w * 2) + 0.12 * Math.sin(w * 3)) * vol * edge;
  }
}

// Soft saturation, a DC-free short fade at the end, and a fixed peak level.
function finish(out, peak = 0.9, drive = 0) {
  let max = 1e-9;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs(out[i]));
  if (drive) {
    const k = drive / max;
    max = 1e-9;
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh(out[i] * k);
      max = Math.max(max, Math.abs(out[i]));
    }
  }
  const fade = Math.min(out.length, Math.round(0.03 * RATE));
  for (let i = 0; i < out.length; i++) out[i] *= (peak / max) * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}

// ---------------------------------------------------------------- weapons and blasts

function cannon(rand) {
  const o = buffer(0.22);
  noise(o, rand, { vol: 0.9, type: 'hp', f0: 2200, decay: 0.006 });
  noise(o, rand, { vol: 1.5, f0: 3200, f1: 350, glide: 0.018, decay: 0.03 });
  thump(o, { vol: 0.9, f0: 190, f1: 70, glide: 0.02, decay: 0.035 });
  return finish(o, 0.9, 2.2);
}

// Blasts get their weight from low noise, never from a falling bass note: a note is the
// same every time, so a chain of explosions would beat like a drum.
function explosion(rand) {
  const o = buffer(2.6);
  const pick = (a, b) => a + rand() * (b - a);
  // The crack, torn rather than clean.
  for (let i = 0; i < 4; i++) noise(o, rand, { at: i * pick(0.004, 0.016), vol: pick(0.4, 0.9), type: 'hp', f0: pick(1200, 2600), decay: pick(0.006, 0.016) });
  // Fireball and pressure wave.
  noise(o, rand, { vol: 2, f0: pick(3200, 5200), f1: pick(260, 420), glide: pick(0.08, 0.2), decay: pick(0.14, 0.26), rough: 0.5 });
  noise(o, rand, { vol: 11, f0: pick(150, 260), f1: 60, glide: 0.25, attack: pick(0.008, 0.03), decay: pick(0.2, 0.36), rough: 0.6 });
  // Fuel or ammunition cooking off a moment later, at uneven times.
  for (let i = 0, at = 0; i < 2; i++) {
    at += pick(0.09, 0.32);
    noise(o, rand, { at, vol: pick(0.5, 1.2), f0: pick(1400, 3800), f1: 300, glide: 0.08, attack: 0.006, decay: pick(0.06, 0.16), rough: 0.6 });
  }
  // Burning wreckage rolling away.
  noise(o, rand, { at: 0.06, vol: 1.8, f0: pick(600, 1000), f1: 140, glide: 0.5, attack: 0.08, decay: pick(0.38, 0.6), rough: 1 });
  for (let i = 0; i < 16; i++) {
    noise(o, rand, { at: pick(0.12, 1.5), vol: pick(0.08, 0.3), type: 'bp', f0: pick(700, 3600), q: 2, decay: pick(0.01, 0.05) });
  }
  return finish(o, 0.9, 2.2);
}

// A follow-up blast inside a chain: tearing metal and fire with no bass at all, so the
// first explosion keeps the weight and the rest fill in around it.
function burst(rand) {
  const o = buffer(1.1);
  const pick = (a, b) => a + rand() * (b - a);
  const swell = pick(0.004, 0.03);
  noise(o, rand, { vol: 1.2, type: 'bp', f0: pick(1300, 3000), f1: pick(500, 800), glide: 0.12, q: 0.6, attack: swell, decay: pick(0.07, 0.2), rough: 0.9 });
  noise(o, rand, { vol: 0.4, type: 'hp', f0: pick(2000, 3800), attack: swell, decay: pick(0.02, 0.07) });
  for (let i = 0; i < 10; i++) {
    noise(o, rand, { at: pick(0, 0.5), vol: pick(0.15, 0.5), type: 'bp', f0: pick(900, 4200), q: 2, decay: pick(0.006, 0.03) });
  }
  return finish(o, 0.85, 1.3);
}

function bigExplosion(rand) {
  const o = buffer(5);
  const pick = (a, b) => a + rand() * (b - a);
  // The hull tears open, then one blast ends it.
  for (const at of [0, 0.11, 0.19, 0.33]) {
    noise(o, rand, { at, vol: pick(0.6, 1.1), type: 'bp', f0: pick(1200, 2800), f1: 600, q: 0.6, decay: pick(0.05, 0.12), rough: 0.8 });
  }
  noise(o, rand, { at: 0.42, vol: 1.2, type: 'hp', f0: 1500, decay: 0.03 });
  noise(o, rand, { at: 0.42, vol: 3, f0: 4800, f1: 260, glide: 0.25, decay: 0.45, rough: 0.4 });
  noise(o, rand, { at: 0.42, vol: 15, f0: 240, f1: 50, glide: 0.5, attack: 0.015, decay: 0.7, rough: 0.5 });
  noise(o, rand, { at: 0.55, vol: 2.4, f0: 700, f1: 110, glide: 0.9, attack: 0.15, decay: 1, rough: 1 });
  for (let i = 0; i < 34; i++) {
    noise(o, rand, { at: pick(0.5, 3), vol: pick(0.1, 0.34), type: 'bp', f0: pick(500, 3400), q: 2, decay: pick(0.015, 0.06) });
  }
  return finish(o, 0.95, 2.4);
}

function flak(rand) {
  const o = buffer(0.9);
  noise(o, rand, { vol: 0.5, type: 'hp', f0: 1500, decay: 0.008 });
  noise(o, rand, { vol: 1.6, f0: 1500, f1: 160, glide: 0.05, decay: 0.09 });
  thump(o, { vol: 1, f0: 140, f1: 55, glide: 0.04, decay: 0.1 });
  noise(o, rand, { at: 0.03, vol: 0.5, f0: 300, decay: 0.2, rough: 0.5 });
  return finish(o, 0.85, 1.8);
}

function missile(rand) {
  const o = buffer(1.5);
  // Rail clunk, motor ignition, then the roar pulling away.
  metal(o, { vol: 0.25, freq: 310, decay: 0.03 });
  noise(o, rand, { at: 0.05, vol: 1.1, f0: 5200, f1: 600, glide: 0.35, attack: 0.03, decay: 0.32, rough: 0.35 });
  noise(o, rand, { at: 0.05, vol: 0.5, type: 'bp', f0: 2600, f1: 900, glide: 0.4, q: 1.5, attack: 0.05, decay: 0.3 });
  thump(o, { at: 0.05, vol: 0.5, f0: 90, f1: 45, glide: 0.1, decay: 0.15 });
  return finish(o, 0.85, 1.6);
}

function bombRelease(rand) {
  const o = buffer(0.9);
  metal(o, { vol: 0.5, freq: 240, decay: 0.04 });
  noise(o, rand, { vol: 0.5, f0: 900, decay: 0.03 });
  // Air rushing over the fins as it drops away.
  noise(o, rand, { at: 0.08, vol: 0.6, type: 'bp', f0: 1500, f1: 420, glide: 0.35, q: 5, attack: 0.15, decay: 0.3 });
  return finish(o, 0.8);
}

function thunder(rand) {
  const o = buffer(4.2);
  noise(o, rand, { vol: 0.8, f0: 2200, f1: 300, glide: 0.15, decay: 0.16, rough: 0.8 });
  noise(o, rand, { at: 0.05, vol: 2.4, f0: 320, f1: 70, glide: 0.8, attack: 0.12, decay: 1, rough: 1 });
  return finish(o, 0.85, 1.8);
}

function strike(rand) {
  const o = buffer(3.4);
  for (let i = 0; i < 6; i++) noise(o, rand, { at: rand() * 0.12, vol: 0.9, type: 'hp', f0: 1800, decay: 0.01 });
  noise(o, rand, { at: 0.08, vol: 2, f0: 4200, f1: 200, glide: 0.12, decay: 0.24, rough: 0.5 });
  noise(o, rand, { at: 0.12, vol: 2.4, f0: 260, f1: 60, glide: 0.7, attack: 0.08, decay: 0.75, rough: 1 });
  return finish(o, 0.95, 2.4);
}

// ---------------------------------------------------------------- hits, systems, cockpit

function hit(rand) {
  const o = buffer(0.14);
  noise(o, rand, { vol: 0.8, type: 'bp', f0: 2600, q: 1.2, decay: 0.008 });
  metal(o, { vol: 0.35, freq: 820 + rand() * 500, decay: 0.022 });
  return finish(o, 0.8);
}

function hurt(rand) {
  const o = buffer(0.9);
  noise(o, rand, { vol: 1.4, f0: 1800, f1: 200, glide: 0.05, decay: 0.09 });
  thump(o, { vol: 1.2, f0: 130, f1: 48, glide: 0.04, decay: 0.13 });
  metal(o, { vol: 0.5, freq: 173, decay: 0.16 }); // the airframe ringing
  return finish(o, 0.9, 2);
}

function partDown(rand) {
  const o = buffer(1.6);
  noise(o, rand, { vol: 1.6, f0: 2600, f1: 160, glide: 0.08, decay: 0.17 });
  thump(o, { vol: 1, f0: 110, f1: 38, glide: 0.07, decay: 0.2 });
  metal(o, { at: 0.03, vol: 0.45, freq: 134, decay: 0.3 });
  metal(o, { at: 0.2, vol: 0.25, freq: 211, decay: 0.2 });
  return finish(o, 0.9, 2);
}

function charge(rand) {
  const o = buffer(1);
  // Capacitors winding up: a rising hum with a growing electrical buzz.
  let phase = 0;
  const f = new Filter(400, 1.4);
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    const u = Math.min(1, t / 0.85);
    phase += (55 + 90 * u * u) / RATE;
    const saw = 2 * (phase % 1) - 1;
    if ((i & 15) === 0) f.set(300 + 2600 * u * u);
    f.run(saw + (rand() * 2 - 1) * 0.35 * u);
    o[i] = f.lp * u * Math.exp(-Math.max(0, t - 0.85) * 40);
  }
  return finish(o, 0.7);
}

function steam(rand) {
  const o = buffer(1.1);
  noise(o, rand, { type: 'bp', f0: 5200, f1: 2400, glide: 0.5, q: 0.8, attack: 0.04, decay: 0.28 });
  return finish(o, 0.6);
}

function flare(rand) {
  const o = buffer(0.9);
  for (let i = 0; i < 4; i++) {
    noise(o, rand, { at: i * 0.09, vol: 0.9, f0: 1400, f1: 300, glide: 0.02, decay: 0.025 });
    noise(o, rand, { at: i * 0.09 + 0.01, vol: 0.4, type: 'hp', f0: 3200, attack: 0.02, decay: 0.09 });
  }
  return finish(o, 0.75);
}

function crackle(rand) {
  const o = buffer(1);
  for (let i = 0; i < 30; i++) {
    noise(o, rand, { at: rand() * 0.9, vol: 0.2 + rand() * 0.8, type: 'bp', f0: 1800 + rand() * 3500, q: 1.5, decay: 0.003 + rand() * 0.009 });
  }
  return finish(o, 0.7);
}

function rumble(rand) {
  const o = buffer(1.8);
  noise(o, rand, { f0: 120, attack: 0.25, decay: 0.45, rough: 0.8 });
  return finish(o, 0.85, 1.2);
}

function falling(rand) {
  const o = buffer(0.9);
  noise(o, rand, { type: 'bp', f0: 1300, f1: 480, glide: 0.4, q: 7, attack: 0.2, decay: 0.3 });
  return finish(o, 0.6);
}

// Master caution: a two-tone cockpit horn.
function warning() {
  const o = buffer(1.9);
  for (let i = 0; i < 3; i++) {
    headset(o, { at: i * 0.6, vol: 0.8, freq: 620, len: 0.24 });
    headset(o, { at: i * 0.6 + 0.25, vol: 0.8, freq: 465, len: 0.28 });
  }
  return finish(o, 0.6, 1.5);
}

// Radar warning receiver: a fast warble when something locks on.
function lock() {
  const o = buffer(0.55);
  for (let i = 0; i < 9; i++) headset(o, { at: i * 0.055, freq: i % 2 ? 1020 : 1240, len: 0.05 });
  return finish(o, 0.55);
}

function beep() {
  const o = buffer(0.55);
  for (let i = 0; i < 3; i++) headset(o, { at: i * 0.17, freq: 880, len: 0.09 });
  return finish(o, 0.5);
}

// ---------------------------------------------------------------- pickups and menus

function pickup(rand) {
  const o = buffer(0.6);
  // A crate latched on: two clacks and a pressurised hiss.
  metal(o, { vol: 0.6, freq: 420, decay: 0.03 });
  noise(o, rand, { vol: 0.5, f0: 1800, decay: 0.012 });
  metal(o, { at: 0.09, vol: 0.8, freq: 560, decay: 0.05 });
  noise(o, rand, { at: 0.09, vol: 0.6, f0: 2400, decay: 0.014 });
  noise(o, rand, { at: 0.12, vol: 0.3, type: 'hp', f0: 3000, attack: 0.02, decay: 0.08 });
  return finish(o, 0.8);
}

function coin(rand) {
  const o = buffer(0.35);
  // Dog tags clinking.
  metal(o, { vol: 0.5, freq: 2350 + rand() * 300, decay: 0.035 });
  metal(o, { at: 0.045, vol: 0.4, freq: 2900 + rand() * 300, decay: 0.05 });
  return finish(o, 0.6);
}

function toggle(rand) {
  const o = buffer(0.12);
  // A cockpit toggle switch.
  noise(o, rand, { vol: 0.9, type: 'bp', f0: 2400, q: 1.5, decay: 0.004 });
  noise(o, rand, { at: 0.022, vol: 0.7, type: 'bp', f0: 1300, q: 1.5, decay: 0.007 });
  thump(o, { at: 0.022, vol: 0.4, f0: 220, f1: 140, decay: 0.012 });
  return finish(o, 0.7);
}

function wrench(rand) {
  const o = buffer(0.9);
  // Air wrench, then the part seats home.
  for (let i = 0; i < 9; i++) {
    noise(o, rand, { at: i * 0.034, vol: 0.55, type: 'bp', f0: 1700, q: 1.2, decay: 0.009 });
    metal(o, { at: i * 0.034, vol: 0.12, freq: 640, decay: 0.012 });
  }
  metal(o, { at: 0.38, vol: 0.7, freq: 230, decay: 0.09 });
  noise(o, rand, { at: 0.38, vol: 0.9, f0: 1500, decay: 0.03 });
  thump(o, { at: 0.38, vol: 0.8, f0: 130, f1: 65, decay: 0.06 });
  return finish(o, 0.8);
}

function dryFire(rand) {
  const o = buffer(0.25);
  noise(o, rand, { vol: 0.6, type: 'bp', f0: 900, q: 1.5, decay: 0.008 });
  thump(o, { at: 0.05, vol: 0.8, f0: 130, f1: 80, decay: 0.03 });
  noise(o, rand, { at: 0.05, vol: 0.5, f0: 500, decay: 0.02 });
  return finish(o, 0.7);
}

// Three seconds of jet that loops without a seam: the tail is cross-faded into the head,
// and the turbine whine completes whole cycles.
function jet(rand) {
  const len = 3 * RATE;
  const lap = RATE / 2;
  const raw = new Float32Array(len + lap);
  const low = new Filter(260, 0.7);
  const mid = new Filter(900, 0.6);
  for (let i = -RATE / 4; i < raw.length; i++) {
    const x = rand() * 2 - 1;
    low.run(x);
    mid.run(x);
    if (i >= 0) raw[i] = low.lp * 1.6 + mid.bp * 0.35;
  }
  const o = raw.slice(0, len);
  for (let i = 0; i < lap; i++) {
    const u = (i / lap) * (Math.PI / 2);
    o[i] = raw[i] * Math.sin(u) + raw[len + i] * Math.cos(u);
  }
  let max = 0;
  for (let i = 0; i < len; i++) {
    const t = i / RATE;
    o[i] += 0.012 * Math.sin(TAU * 1310 * t) + 0.008 * Math.sin(TAU * 1967 * t + 2 * Math.sin((TAU * t) / 3));
    max = Math.max(max, Math.abs(o[i]));
  }
  for (let i = 0; i < len; i++) o[i] *= 0.8 / max;
  return o;
}

// ---------------------------------------------------------------- orchestra

// Band-limited sawtooth.
function saw(phase, step) {
  let y = 2 * phase - 1;
  if (phase < step) {
    const t = phase / step;
    y -= t + t - t * t - 1;
  } else if (phase > 1 - step) {
    const t = (phase - 1) / step;
    y -= t * t + t + t + 1;
  }
  return y;
}

const midiHz = (n) => 440 * 2 ** ((n - 69) / 12);

// A section of players: detuned saws, each drifting a little, through one filter whose
// cutoff follows cutoff(t) and whose level follows level(t).
function section(rand, seconds, note, { voices, detune, vibrato = 0, air = 0, q = 0.7, cutoff, level }) {
  const o = buffer(seconds);
  const f = new Filter(cutoff(0), q);
  const players = Array.from({ length: voices }, (_, i) => ({
    phase: rand(),
    freq: midiHz(note) * 2 ** (((i / Math.max(1, voices - 1) - 0.5) * detune) / 1200),
    speed: 4.6 + rand(),
    offset: rand() * TAU,
  }));
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    let x = (rand() * 2 - 1) * air;
    for (const p of players) {
      const vib = vibrato ? 1 + vibrato * Math.min(1, t) * Math.sin(TAU * p.speed * t + p.offset) : 1;
      const step = (p.freq * vib) / RATE;
      p.phase = (p.phase + step) % 1;
      x += saw(p.phase, step) / voices;
    }
    if ((i & 15) === 0) f.set(cutoff(t));
    o[i] = f.run(x) * level(t);
  }
  return finish(o);
}

// Short bow strokes, for the driving figure under the fighting.
const spiccato = (rand) => section(rand, 0.5, INSTRUMENT_NOTE.strings, {
  voices: 5, detune: 22, air: 0.25,
  cutoff: (t) => 500 + 3400 * Math.exp(-t / 0.05),
  level: (t) => Math.min(1, t / 0.008) * Math.exp(-t / 0.085),
});

const horns = (rand) => section(rand, 3.4, INSTRUMENT_NOTE.horns, {
  voices: 4, detune: 12, vibrato: 0.0025, air: 0.02,
  cutoff: (t) => 350 + 1300 * Math.min(1, t / 0.14) * (0.7 + 0.3 * Math.exp(-t / 0.5)),
  level: (t) => Math.min(1, t / 0.07) * (0.8 + 0.2 * Math.exp(-t / 0.3)),
});

const lowBrass = (rand) => section(rand, 1.8, INSTRUMENT_NOTE.lowBrass, {
  voices: 5, detune: 16, air: 0.03, q: 0.9,
  cutoff: (t) => 220 + 1700 * Math.min(1, t / 0.03) * Math.exp(-t / 0.3),
  level: (t) => Math.min(1, t / 0.02) * Math.exp(-t / 0.55),
});

const pad = (rand) => section(rand, 8, INSTRUMENT_NOTE.pad, {
  voices: 7, detune: 26, vibrato: 0.002, air: 0.05,
  cutoff: (t) => 700 + 250 * Math.sin(t * 0.9),
  level: () => 1,
});

function taiko(rand) {
  const o = buffer(1.3);
  thump(o, { vol: 1.2, f0: 125, f1: 58, glide: 0.035, decay: 0.24 });
  thump(o, { vol: 0.35, f0: 210, f1: 132, glide: 0.03, decay: 0.09 });
  noise(o, rand, { vol: 0.8, f0: 1500, f1: 250, glide: 0.02, decay: 0.03 });
  return finish(o, 0.9, 1.5);
}

function fieldDrum(rand) {
  const o = buffer(0.35);
  thump(o, { vol: 0.6, f0: 240, f1: 175, glide: 0.02, decay: 0.04 });
  noise(o, rand, { vol: 0.7, type: 'bp', f0: 2300, q: 0.6, decay: 0.05 });
  noise(o, rand, { vol: 0.25, type: 'hp', f0: 3800, decay: 0.035 });
  return finish(o, 0.8);
}

function cymbal(rand) {
  const o = buffer(3);
  noise(o, rand, { vol: 0.8, type: 'hp', f0: 3600, attack: 0.004, decay: 0.55 });
  noise(o, rand, { vol: 0.5, type: 'bp', f0: 5200, q: 1.2, decay: 0.8 });
  return finish(o, 0.7);
}

// The MIDI note each pitched instrument is recorded at.
export const INSTRUMENT_NOTE = { strings: 50, horns: 62, lowBrass: 41, pad: 57 };

// name -> [render, how many different takes]. Takes stop repeated sounds feeling looped.
export const SOUNDS = {
  shoot: [cannon, 4],
  explode: [explosion, 6],
  burst: [burst, 6],
  bigExplode: [bigExplosion, 1],
  flak: [flak, 3],
  missile: [missile, 2],
  bomb: [bombRelease, 1],
  enemyBomb: [falling, 1],
  thunder: [thunder, 1],
  strike: [strike, 1],
  hit: [hit, 4],
  hurt: [hurt, 2],
  partDown: [partDown, 1],
  charge: [charge, 1],
  overheat: [steam, 1],
  flare: [flare, 1],
  crackle: [crackle, 1],
  rumble: [rumble, 1],
  warning: [warning, 1],
  lock: [lock, 1],
  beep: [beep, 1],
  pickup: [pickup, 1],
  coin: [coin, 3],
  ui: [toggle, 1],
  buy: [wrench, 1],
  deny: [dryFire, 1],
  jet: [jet, 1],
  strings: [spiccato, 2],
  horns: [horns, 1],
  lowBrass: [lowBrass, 1],
  pad: [pad, 1],
  taiko: [taiko, 2],
  drum: [fieldDrum, 2],
  cymbal: [cymbal, 1],
};

// Renders one take. The same name and take always give the same samples.
export function render(name, take = 0) {
  let seed = 7 + take * 101;
  for (const c of name) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return SOUNDS[name][0](rng(seed));
}
