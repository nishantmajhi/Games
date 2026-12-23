// The soundtrack, as data: an orchestral score in D minor. audio.js plays it.
//
// Every song is a loop of bars of sixteen steps. Chords are MIDI notes, low to high.
// `from` leaves a layer out of the first pass until that bar, so songs build up.

const Dm = [38, 50, 57, 62, 65];
const Bb = [34, 50, 58, 62, 65];
const Gm = [43, 50, 55, 58, 62];
const A = [33, 49, 57, 61, 64];
const F = [41, 48, 57, 60, 65];
const C = [36, 48, 55, 60, 64];
const Eb = [39, 51, 55, 58, 63];
const Cdim = [37, 49, 55, 58, 64];

// [bar, step, note, length in steps]
export const SONGS = {
  // Dawn on the flight line: slow strings, a lone horn, far-off drums.
  menu: {
    bpm: 66,
    chords: [Dm, Bb, F, C, Gm, Dm, Bb, A],
    pad: 0.5,
    horns: {
      vol: 0.34, from: 8,
      notes: [
        [0, 0, 62, 6], [0, 8, 65, 8], [1, 0, 70, 12], [1, 12, 69, 4], [2, 0, 65, 14],
        [3, 0, 64, 8], [3, 8, 67, 8], [4, 0, 70, 8], [4, 8, 67, 8], [5, 0, 69, 14],
        [6, 0, 65, 8], [6, 8, 62, 8], [7, 0, 61, 14],
      ],
    },
    taiko: { vol: 0.3, from: 4, bars: ['x.......', '........', 'x.......', '......xx'] },
  },
  // Scramble: driving strings over drums; horns carry the theme.
  battle: {
    bpm: 124,
    chords: [Dm, Dm, Bb, Bb, Gm, Gm, A, A, Dm, F, C, Gm, Bb, C, Dm, A],
    pad: 0.26,
    // Which chord note each step bows; accents fall 3-3-2-3-3-2.
    strings: { vol: 0.42, figure: [1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 1, 3, 2, 1], accents: 'x..x..x.x..x..x.' },
    brass: { vol: 0.42, from: 4, hits: ['x...............', '..............x.'] },
    horns: {
      vol: 0.4, from: 4,
      notes: [
        [4, 0, 62, 6], [4, 6, 67, 10], [5, 0, 70, 12], [5, 12, 69, 4], [6, 0, 69, 16], [7, 0, 64, 8], [7, 8, 61, 8],
        [8, 0, 62, 6], [8, 6, 65, 2], [8, 8, 69, 8], [9, 0, 72, 12], [9, 12, 69, 4], [10, 0, 67, 8], [10, 8, 64, 8],
        [11, 0, 70, 8], [11, 8, 67, 8], [12, 0, 65, 6], [12, 6, 70, 10], [13, 0, 67, 8], [13, 8, 72, 8],
        [14, 0, 74, 16], [15, 0, 73, 12], [15, 12, 69, 4],
      ],
    },
    taiko: { vol: 0.6, bars: ['x..x..x.....x...', 'x..x..x...x.x.x.'] },
    drum: { vol: 0.2, from: 8, bars: ['....x..x....x.xx', '....x..x....xxxx'] },
    cymbal: { vol: 0.24, bars: [0, 8] },
  },
  // Heavy target: the harmony grinds between D and E flat, brass up front.
  boss: {
    bpm: 140,
    chords: [Dm, Eb, Dm, Cdim, Dm, Eb, Gm, A],
    pad: 0.28,
    strings: { vol: 0.44, figure: [1, 1, 1, 2, 1, 1, 3, 1, 1, 1, 4, 1, 3, 1, 2, 1], accents: 'x..x..x..x..x.x.' },
    brass: { vol: 0.62, hits: ['x..x..x.........', 'x..x..x...x.x...'] },
    horns: {
      vol: 0.42, from: 4,
      notes: [
        [0, 0, 62, 12], [0, 12, 65, 4], [1, 0, 63, 16], [2, 0, 69, 12], [2, 12, 68, 4], [3, 0, 67, 16],
        [4, 0, 74, 12], [4, 12, 72, 4], [5, 0, 70, 16], [6, 0, 70, 8], [6, 8, 67, 8], [7, 0, 69, 8], [7, 8, 73, 8],
      ],
    },
    taiko: { vol: 0.68, bars: ['x..x..x.x..x..xx', 'x..x..x.x.x.xxxx'] },
    drum: { vol: 0.2, from: 2, bars: ['....x.......x...', '....x.....x.xxxx'] },
    cymbal: { vol: 0.26, bars: [0, 4] },
  },
};

// Short phrases played once: [seconds, instrument, note, length, volume]; note 0 = drum.
export const STINGS = {
  win: [
    [0, 'taiko', 0, 1, 0.7], [0, 'cymbal', 0, 3, 0.35], [0, 'lowBrass', 38, 1.6, 0.5],
    [0, 'horns', 62, 0.26, 0.45], [0.28, 'horns', 62, 0.12, 0.4], [0.42, 'horns', 69, 0.5, 0.5],
    [0.94, 'taiko', 0, 1, 0.8], [0.94, 'lowBrass', 38, 1.8, 0.55],
    [0.94, 'horns', 74, 1.7, 0.45], [0.94, 'horns', 66, 1.7, 0.4], [0.94, 'horns', 69, 1.7, 0.35],
  ],
  lose: [
    [0, 'taiko', 0, 1, 0.8], [0, 'lowBrass', 38, 1.8, 0.6], [0, 'horns', 65, 0.9, 0.35],
    [0.9, 'horns', 64, 0.9, 0.32], [1.1, 'taiko', 0, 1, 0.45],
    [1.8, 'lowBrass', 34, 1.8, 0.5], [1.8, 'horns', 58, 1.8, 0.35], [1.8, 'horns', 62, 1.8, 0.3],
  ],
};

// Everything that sounds on one step: [instrument, note, length in steps, volume].
// `step` counts from the start of the song and keeps rising as it loops.
export function eventsAt(song, step) {
  const played = Math.floor(step / 16);
  const bar = played % song.chords.length;
  const s = step % 16;
  const chord = song.chords[bar];
  const out = [];
  const on = (layer) => layer && played >= (layer.from || 0);
  if (s === 0) for (const n of chord.slice(1, 4)) out.push(['pad', n, 16, song.pad / 3]);
  if (on(song.strings)) {
    const { vol, figure, accents } = song.strings;
    const accent = accents[s] === 'x';
    const note = chord[figure[s]];
    out.push(['strings', note, 2, vol * (accent ? 1 : 0.5)]);
    if (accent) out.push(['strings', note - 12, 2, vol * 0.8]);
  }
  if (on(song.brass) && song.brass.hits[bar % song.brass.hits.length][s] === 'x') {
    out.push(['lowBrass', chord[0], 6, song.brass.vol]);
  }
  if (on(song.horns)) {
    for (const [b, st, n, len] of song.horns.notes) if (b === bar && st === s) out.push(['horns', n, len, song.horns.vol]);
  }
  for (const name of ['taiko', 'drum']) {
    const layer = song[name];
    if (!on(layer)) continue;
    const pattern = layer.bars[bar % layer.bars.length];
    // Patterns of eight run at half speed.
    const every = 16 / pattern.length;
    if (s % every === 0 && pattern[s / every] === 'x') out.push([name, 0, 4, layer.vol * (s === 0 ? 1 : 0.72)]);
  }
  if (on(song.cymbal) && s === 0 && song.cymbal.bars.includes(bar)) out.push(['cymbal', 0, 16, song.cymbal.vol]);
  return out;
}
