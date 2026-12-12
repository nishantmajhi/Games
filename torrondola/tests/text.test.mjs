// Every piece of text the game draws goes through the 5x7 bitmap font, which
// skips any character it has no glyph for. A missing glyph shows as a gap in
// a word, so check every literal the game can draw against the font.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './helpers.mjs';
import { CARDS, RARITY } from '../src/cards.js';

const glyphs = new Set();
for (const m of read('src/font.js').matchAll(/^\s+(?:([A-Z0-9])|'(.)'|"(.)"): \[/gm)) glyphs.add(m[1] ?? m[2] ?? m[3]);

function missing(text) {
  return [...String(text).toUpperCase()].filter((ch) => ch !== ' ' && !glyphs.has(ch));
}

test('the font has A-Z, 0-9 and its punctuation', () => {
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,:-+*%') assert.ok(glyphs.has(ch), ch);
});

test('every card name, card text and rarity can be drawn', () => {
  for (const c of CARDS) {
    for (const s of [c.name, ...c.text, c.glyph ?? '']) assert.deepEqual(missing(s), [], s);
  }
  for (const r of RARITY) assert.deepEqual(missing(r.name), [], r.name);
});

test("every line Nonna says can be drawn", () => {
  const block = read('src/nonna.js').match(/const LINES = \{([\s\S]*?)\n\};/)[1];
  const lines = [...block.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  assert.ok(lines.length > 40);
  for (const s of lines) assert.deepEqual(missing(s), [], s);
});

test('every literal drawn by the game, the renderer and the postcard can be drawn', () => {
  const literals = [];
  for (const file of ['src/game.js', 'src/render.js', 'src/postcard.js', 'src/main.js']) {
    const src = read(file);
    // popup('...') and drawText(g, '...'), plus the template text around ${...}
    for (const m of src.matchAll(/(?:popup|drawText|button)\([^'`\n]*?['`]([^'`]+)['`]/g)) literals.push(m[1]);
    for (const m of src.matchAll(/COMBO_WORDS = \[([^\]]+)\]/g)) {
      for (const w of m[1].matchAll(/'([^']+)'/g)) literals.push(w[1]);
    }
    for (const m of src.matchAll(/shareLabel = '([^']+)'/g)) literals.push(m[1]);
  }
  assert.ok(literals.length > 30, String(literals.length));
  for (const s of literals) assert.deepEqual(missing(s.replace(/\$\{[^}]*\}/g, '')), [], s);
});
