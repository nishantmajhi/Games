import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT, read, tags, textOf } from './helpers/html.mjs';

const require = createRequire(import.meta.url);
const { shotSources, initGalleries } = require('../js/gallery.js');

const html = read('index.html');

test('shotSources defaults to the landscape 640/1280 pair', () => {
  assert.deepEqual(shotSources('horizon-city'), {
    src: 'assets/shots/horizon-city.webp',
    srcset: 'assets/shots/horizon-city-640.webp 640w, assets/shots/horizon-city.webp 1280w',
    href: 'assets/shots/horizon-city.webp',
  });
});

test('shotSources uses the sizes a portrait gallery asks for', () => {
  assert.deepEqual(shotSources('torrondola-night', '360', '720'), {
    src: 'assets/shots/torrondola-night.webp',
    srcset: 'assets/shots/torrondola-night-360.webp 360w, assets/shots/torrondola-night.webp 720w',
    href: 'assets/shots/torrondola-night.webp',
  });
});

test('the page loads the gallery script as a classic script', () => {
  const script = tags(html).filter((t) => t.name === 'script');
  assert.deepEqual(script.map((s) => s.attrs), [{ src: 'js/gallery.js' }]);
});

// A stand-in for the DOM, built from index.html's own markup, holding only
// what gallery.js touches.
class Node {
  constructor(attrs = {}) {
    this.attrs = { ...attrs };
    this.dataset = Object.fromEntries(Object.entries(attrs)
      .filter(([k]) => k.startsWith('data-'))
      .map(([k, v]) => [k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase()), v]));
    this.children = {};
    this.listeners = {};
    this.src = attrs.src;
    this.srcset = attrs.srcset;
    this.alt = attrs.alt;
    this.href = attrs.href;
  }
  querySelector(sel) { return this.children[sel]?.[0] ?? null; }
  querySelectorAll(sel) { return this.children[sel] ?? []; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  setAttribute(name, value) { this.attrs[name] = value; }
  click() { for (const fn of this.listeners.click ?? []) fn(); }
}

function buildGalleries() {
  const galleries = [];
  for (const m of html.matchAll(/<figure\b[^>]*data-gallery[^>]*>([\s\S]*?)<\/figure>/g)) {
    const figureTag = tags(m[0])[0];
    const inner = tags(m[1]);
    const figure = new Node(figureTag.attrs);
    const link = new Node(inner.find((t) => t.name === 'a').attrs);
    const img = new Node(inner.find((t) => t.name === 'img').attrs);
    link.children.img = [img];
    const caption = new Node();
    caption.textContent = textOf(m[1].match(/<figcaption>([\s\S]*?)<\/figcaption>/)[1]);
    const thumbs = inner.filter((t) => t.name === 'button').map((t) => new Node(t.attrs));
    figure.children = { '.shot-main': [link], figcaption: [caption], '.thumb': thumbs };
    galleries.push({ figure, link, img, caption, thumbs });
  }
  const root = new Node();
  root.children['[data-gallery]'] = galleries.map((g) => g.figure);
  initGalleries(root);
  return galleries;
}

const exists = (p) => existsSync(path.join(ROOT, p));

test('the page has three galleries, one of them portrait', () => {
  const galleries = buildGalleries();
  assert.equal(galleries.length, 3);
  assert.deepEqual(galleries.map((g) => g.figure.dataset.small ?? '640'), ['640', '640', '360']);
});

test('the main frame as served matches its pressed thumbnail', () => {
  for (const g of buildGalleries()) {
    const pressed = g.thumbs.filter((t) => t.attrs['aria-pressed'] === 'true');
    assert.equal(pressed.length, 1, 'exactly one thumbnail starts pressed');
    const t = pressed[0];
    const s = shotSources(t.dataset.shot, g.figure.dataset.small, g.figure.dataset.large);
    assert.equal(g.img.src, s.src);
    assert.equal(g.img.srcset, s.srcset);
    assert.equal(g.link.href, s.href);
    assert.equal(g.img.alt, t.dataset.alt);
    assert.equal(g.caption.textContent, t.dataset.caption);
  }
});

test('clicking each thumbnail shows that screenshot, with files that exist', () => {
  for (const g of buildGalleries()) {
    for (const thumb of g.thumbs) {
      thumb.click();
      assert.ok(exists(g.img.src), g.img.src);
      for (const part of g.img.srcset.split(',')) assert.ok(exists(part.trim().split(' ')[0]), part);
      assert.ok(exists(g.link.href), g.link.href);
      assert.ok(g.img.src.includes(`/${thumb.dataset.shot}.webp`));
      assert.equal(g.img.alt, thumb.dataset.alt);
      assert.equal(g.caption.textContent, thumb.dataset.caption);
      assert.deepEqual(g.thumbs.map((t) => t.attrs['aria-pressed']), g.thumbs.map((t) => String(t === thumb)));
    }
  }
});

test('each thumbnail image is the small version of the shot it selects', () => {
  for (const g of buildGalleries()) {
    const small = g.figure.dataset.small ?? '640';
    const thumbImgs = [...html.matchAll(/data-shot="([^"]+)"[\s\S]*?<img src="([^"]+)"/g)];
    for (const thumb of g.thumbs) {
      const m = thumbImgs.find((x) => x[1] === thumb.dataset.shot);
      assert.equal(m[2], `assets/shots/${thumb.dataset.shot}-${small}.webp`);
    }
  }
});

test('every thumbnail has a caption and alt text for the main frame', () => {
  for (const g of buildGalleries()) {
    for (const t of g.thumbs) {
      assert.ok(t.dataset.caption?.length > 10, `${t.dataset.shot} caption`);
      assert.ok(t.dataset.alt?.length > 20, `${t.dataset.shot} alt`);
    }
  }
});
