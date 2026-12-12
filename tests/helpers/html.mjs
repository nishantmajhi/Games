// Just enough HTML reading for the tests: start tags with their attributes,
// and the text of a few elements. index.html is hand-written with
// double-quoted attributes throughout, which is all this handles.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// The author's GitHub Pages domain, and this showcase's address on it: the
// project site of the `Games` repository, so everything it serves sits under
// /Games/, the three games included.
export const ORIGIN = 'https://nishantmajhi.github.io/';
export const SITE = `${ORIGIN}Games/`;

export function read(file) {
  return readFileSync(path.join(ROOT, file), 'utf8');
}

export function decode(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

const TAG = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*\/?>/g;
const ATTR = /([^\s=>\/]+)(?:="([^"]*)")?/g;

// Every start tag in document order, as { name, attrs, index }.
export function tags(html) {
  const out = [];
  const source = html.replace(/<!--[\s\S]*?-->/g, (c) => ' '.repeat(c.length));
  for (const m of source.matchAll(TAG)) {
    const attrs = {};
    for (const a of m[2].matchAll(ATTR)) attrs[a[1].toLowerCase()] = a[2] === undefined ? '' : decode(a[2]);
    out.push({ name: m[1].toLowerCase(), attrs, index: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function meta(html, key) {
  const tag = tags(html).find((t) => t.name === 'meta' && (t.attrs.name === key || t.attrs.property === key));
  return tag ? tag.attrs.content : undefined;
}

export function textOf(fragment) {
  return decode(fragment.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

// The URLs in a srcset, without their width or density descriptors.
export function srcsetUrls(srcset) {
  return srcset.split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
}

// Every URL the page refers to, with the attribute it came from.
export function references(html) {
  const out = [];
  for (const tag of tags(html)) {
    for (const attr of ['href', 'src']) {
      if (tag.attrs[attr] !== undefined) out.push({ tag: tag.name, attr, url: tag.attrs[attr] });
    }
    if (tag.attrs.srcset) {
      for (const url of srcsetUrls(tag.attrs.srcset)) out.push({ tag: tag.name, attr: 'srcset', url });
    }
    if (tag.name === 'meta' && /^(og|twitter):image$/.test(tag.attrs.property || tag.attrs.name || '')) {
      out.push({ tag: 'meta', attr: 'content', url: tag.attrs.content });
    }
  }
  return out;
}

// A site URL such as https://nishantmajhi.github.io/Games/assets/x.png
// or a relative one such as assets/x.png, as a path inside the repository.
// Returns null for anything that is not part of this site.
export function localPath(url) {
  if (url.startsWith(SITE)) url = url.slice(SITE.length);
  else if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return null;
  url = url.split('#')[0].split('?')[0];
  if (url === '' || url.startsWith('/')) return url.replace(/^\//, '') || 'index.html';
  return url;
}
