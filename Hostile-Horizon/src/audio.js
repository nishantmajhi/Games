// Plays the sound library (synth.js) and the score (score.js) through Web Audio.
// No audio files are shipped: the samples are rendered on the player's device while
// the title screen is up, so everything works offline out of the box.
import { RATE, SOUNDS, INSTRUMENT_NOTE, render } from './synth.js';
import { SONGS, STINGS, eventsAt } from './score.js';

const SFX_LEVEL = 0.8;
const MUSIC_LEVEL = 0.32;

// vol: level. gap: shortest time between two of them. max: most heard at once.
// vary: random pitch spread, so repeats never sound identical. rate: pitch.
const PLAY = {
  shoot: { vol: 0.28, gap: 0.06, max: 4, vary: 0.08 },
  enemyShoot: { sample: 'shoot', vol: 0.14, gap: 0.09, max: 3, vary: 0.1, rate: 0.68 },
  hit: { vol: 0.18, gap: 0.05, max: 3, vary: 0.15 },
  explode: { vol: 0.6, gap: 0.07, max: 5, vary: 0.12 },
  bigExplode: { vol: 1, max: 2 },
  flak: { vol: 0.3, gap: 0.09, max: 3, vary: 0.15 },
  missile: { vol: 0.3, gap: 0.08, max: 4, vary: 0.12 },
  bomb: { vol: 0.3, gap: 0.05, max: 2, vary: 0.06 },
  enemyBomb: { vol: 0.16, gap: 0.25, max: 2, vary: 0.12 },
  thunder: { vol: 0.5, max: 2, vary: 0.2 },
  strike: { vol: 0.8, max: 2, vary: 0.1 },
  hurt: { vol: 0.6, max: 2, vary: 0.08 },
  partDown: { vol: 0.65, max: 2, vary: 0.08 },
  charge: { vol: 0.28, max: 2 },
  overheat: { vol: 0.3, max: 1 },
  flare: { vol: 0.35, max: 2, vary: 0.05 },
  crackle: { vol: 0.35, max: 1, vary: 0.1 },
  rumble: { vol: 0.6, max: 1, vary: 0.1 },
  warning: { vol: 0.32, max: 1 },
  lock: { vol: 0.34, gap: 0.3, max: 1 },
  beep: { vol: 0.36, gap: 0.3, max: 1 },
  pickup: { vol: 0.4, gap: 0.05, max: 2, vary: 0.04 },
  coin: { vol: 0.2, gap: 0.05, max: 3, vary: 0.08 },
  ui: { vol: 0.35, max: 2, vary: 0.04 },
  buy: { vol: 0.5, max: 1 },
  deny: { vol: 0.45, gap: 0.15, max: 1 },
};
const BLASTS = new Set(['explode', 'bigExplode', 'strike', 'partDown']);

const between = (a, b) => a + Math.random() * (b - a);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.takes = {};
    this.buffers = {};
    this.last = {};
    this.lastTake = {};
    this.nextFullBlast = 0;
    this.voices = {};
    this.blast = 0;
    this.blastT = 0;
    this.engineLevel = 0;
    this.song = null;
    this.songGain = null;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this._prepare();
  }

  // Renders the library in a worker so the title screen stays smooth. Anything needed
  // sooner (or everything, if workers are unavailable) is rendered on the spot by _take.
  _prepare() {
    try {
      const worker = new Worker(new URL('./synth-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { key, data, done } }) => {
        if (done) worker.terminate();
        else this.takes[key] ||= data;
      };
    } catch {
      // _take covers it.
    }
  }

  _take(name, i) {
    const key = name + i;
    return (this.takes[key] ||= render(name, i));
  }

  // A random take, but never the same one twice running.
  _pick(name) {
    const n = SOUNDS[name][1];
    let i = Math.floor(Math.random() * n);
    if (n > 1 && i === this.lastTake[name]) i = (i + 1) % n;
    this.lastTake[name] = i;
    return i;
  }

  _buffer(name, i = this._pick(name)) {
    const key = name + i;
    if (!this.buffers[key]) {
      const data = this._take(name, i);
      this.buffers[key] = this.ctx.createBuffer(1, data.length, RATE);
      this.buffers[key].copyToChannel(data, 0);
    }
    return this.buffers[key];
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this._build(new AC());
      if (this.song) this._startSong();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  // sfx ----------------+-> master -> limiter -> speakers
  // music -> duck ------+
  //   (both also feed a shared reverb)
  _build(ctx) {
    this.ctx = ctx;
    const gain = (v, to) => {
      const g = ctx.createGain();
      g.gain.value = v;
      if (to) g.connect(to);
      return g;
    };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    limiter.connect(ctx.destination);
    this.master = gain(0.8, limiter);

    const reverb = ctx.createConvolver();
    reverb.buffer = this._reverbTail(2.2);
    reverb.connect(this.master);

    this.sfxBus = gain(this.sfxOn ? SFX_LEVEL : 0, this.master);
    this.sfxBus.connect(gain(0.1, reverb));
    this.duck = gain(1, this.master);
    this.duck.connect(gain(0.4, reverb));
    this.musicBus = gain(this.musicOn ? MUSIC_LEVEL : 0, this.duck);
  }

  _reverbTail(seconds) {
    const ctx = this.ctx;
    const n = Math.round(seconds * ctx.sampleRate);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < n; i++) {
        // The tail gets darker as it fades, like a real space.
        const u = i / n;
        soft += (Math.random() * 2 - 1 - soft) * (0.7 - 0.6 * u);
        d[i] = soft * Math.exp(-6 * u) * Math.min(1, i / 300);
      }
    }
    return buf;
  }

  setSfx(on) {
    this.sfxOn = on;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? SFX_LEVEL : 0, this.ctx.currentTime, 0.02);
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? MUSIC_LEVEL : 0, this.ctx.currentTime, 0.05);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // ------------------------------------------------------------ effects

  play(name, size = 1) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (STINGS[name]) {
      this._sting(STINGS[name], now + 0.03);
      return;
    }
    const spec = PLAY[name];
    if (!spec || now - (this.last[name] ?? -9) < (spec.gap || 0)) return;
    if ((this.voices[name] || 0) >= spec.max) return;
    this.last[name] = now;

    let sample = spec.sample || name;
    let vol = spec.vol;
    let rate = (spec.rate || 1) * (1 + between(-1, 1) * (spec.vary || 0));
    if (name === 'explode') {
      // Bigger is deeper and louder.
      const k = Math.min(2, Math.max(0.5, size));
      vol *= 0.6 + 0.4 * k;
      rate *= 1.3 - 0.26 * k;
      // In a chain only some blasts are full ones, at uneven times; the rest are bursts
      // without bass. Otherwise the chain pulses like a drum.
      if (now < this.nextFullBlast) sample = 'burst';
      else this.nextFullBlast = now + between(0.35, 0.9);
    }
    if (BLASTS.has(name)) {
      // Overlapping blasts each get quieter, so a barrage is a rolling roar, not a wall.
      this.blast *= Math.exp(-(now - this.blastT) / 0.5);
      this.blastT = now;
      if (name !== 'bigExplode') vol /= 1 + 0.6 * this.blast;
      this.blast += 1;
      this._duckMusic(name === 'bigExplode' ? 0.35 : 0.72, name === 'bigExplode' ? 0.9 : 0.25);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this._buffer(sample);
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxBus);
    this.voices[name] = (this.voices[name] || 0) + 1;
    src.onended = () => {
      this.voices[name]--;
      g.disconnect();
    };
    src.start();
  }

  _duckMusic(to, hold) {
    const now = this.ctx.currentTime;
    const g = this.duck.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(to, now, 0.03);
    g.setTargetAtTime(1, now + 0.1 + hold, 0.35);
  }

  // The player's own jet: 0 is silent, about 0.5 cruising, 1 flat out. Call every frame.
  setEngine(level) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.engine) {
      if (!level) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this._buffer('jet', 0);
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(g).connect(this.sfxBus);
      src.start();
      this.engine = { src, g };
    }
    if (Math.abs(level - this.engineLevel) < 0.02 && (level > 0 || this.engineLevel === 0)) return;
    this.engineLevel = level;
    const now = this.ctx.currentTime;
    this.engine.g.gain.setTargetAtTime(level * 0.26, now, 0.12);
    if (level) this.engine.src.playbackRate.setTargetAtTime(0.75 + level * 0.5, now, 0.2);
  }

  // ------------------------------------------------------------ music

  // One note of an instrument, or one drum stroke (note 0).
  _note(name, note, when, seconds, vol, dest) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._buffer(name);
    if (note) src.playbackRate.value = 2 ** ((note - INSTRUMENT_NOTE[name]) / 12);
    const g = ctx.createGain();
    const natural = src.buffer.duration / src.playbackRate.value;
    if (name === 'pad') {
      // Chords melt into each other. Start at different points so the notes drift apart.
      const spare = src.buffer.duration - (seconds + 0.8) * src.playbackRate.value;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(vol, when + Math.min(0.8, seconds * 0.4));
      g.gain.setValueAtTime(vol, when + seconds);
      g.gain.linearRampToValueAtTime(0, when + seconds + 0.7);
      src.start(when, Math.random() * Math.max(0, spare));
      src.stop(when + seconds + 0.75);
    } else if (name === 'horns') {
      const end = Math.min(seconds, natural - 0.3);
      g.gain.setValueAtTime(vol, when);
      g.gain.setValueAtTime(vol, when + end * 0.9);
      g.gain.setTargetAtTime(0, when + end * 0.9, 0.06);
      src.start(when);
      src.stop(when + end * 0.9 + 0.4);
    } else {
      g.gain.value = vol * between(0.88, 1);
      src.start(when);
    }
    src.connect(g).connect(dest);
    src.onended = () => g.disconnect();
  }

  _sting(notes, t) {
    // The sting has the stage: hold the music down until it is over.
    this._duckMusic(0.12, 2.4);
    for (const [at, name, note, len, vol] of notes) this._note(name, note, t + at, len, vol, this.sfxBus);
  }

  playSong(name) {
    if (this.song === SONGS[name]) return;
    this.song = SONGS[name] || null;
    if (this.ctx) this._startSong();
  }

  _startSong() {
    const now = this.ctx.currentTime;
    if (this.songGain) {
      const old = this.songGain;
      old.gain.setTargetAtTime(0, now, 0.25);
      setTimeout(() => old.disconnect(), 2500);
    }
    this.songGain = this.ctx.createGain();
    this.songGain.connect(this.musicBus);
    this.step = 0;
    this.nextStepTime = now + 0.08;
    this.timer ||= setInterval(() => this._schedule(), 25);
  }

  _schedule(ahead = 0.15) {
    const ctx = this.ctx;
    const song = this.song;
    if (!song || ctx.state !== 'running') return;
    const stepDur = 60 / song.bpm / 4;
    // Recover gracefully if the tab was throttled.
    if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.05;
    while (this.nextStepTime < ctx.currentTime + ahead) {
      if (this.musicOn) {
        const when = Math.max(ctx.currentTime, this.nextStepTime);
        for (const [name, note, len, vol] of eventsAt(song, this.step)) {
          this._note(name, note, when, len * stepDur, vol, this.songGain);
        }
      }
      this.nextStepTime += stepDur;
      this.step++;
    }
  }
}
