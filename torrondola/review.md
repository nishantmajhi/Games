# Torrondola: review and cleanup record

New to the archive in the 2026-11-28 Done-folder pass, from
`torrondola-main.zip`. There was no earlier review. The author's code is
`346bfa5 Initial commit`, untouched; everything since is on
`cleanup/2026-11-28`. Nothing is pushed or deployed.

## 2026-12-04: links moved to the `nishantmajhi` account

The author is moving this repository from the GitHub account
`manishmajhimidackertech` to `nishantmajhi`, and will then delete it from the
old account ("Change all to nishantmajhi"). The demo is therefore now expected
at **<https://nishantmajhi.github.io/Games/torrondola/>**. That URL replaces the old
one in the README (Play it, Deploying), the canonical, `og:url`, `og:image`
and `twitter:image` in `index.html`, `sitemap.xml`, the `Sitemap:` line of
`robots.txt` and the comment at the top of `pages.yml`. The path is unchanged.

`tests/seo.test.mjs` now asserts the new URL, and a new test checks that every
`*.github.io` URL in those five files sits under it. Both were changed first
and failed against the old files (5 failures) before the files were touched.
`node --test`: 91 before, 92 after; browser checks 8 of 8 before and after.

The site now shares the `nishantmajhi.github.io` origin with the author's other
Pages apps. Checked: `sw.js` deletes only caches starting `torrondola-`, and
the save key is `torrondola-save-v1`; nothing collides. The Web pass and Tests
sections below still name the old URL and count because they record what was
done on 2026-11-28. The git remote is left for the author to change.

## Live consequences

None. No credentials anywhere in the project or its history (one commit).
Nothing is deployed: the Pages workflow is written but the repository has
never been pushed.

## What was wrong, and what was fixed

Each fix has a regression test that failed on the original code and asserts
only the fixed behaviour, so it keeps working after the author's quick-push
re-creates `Initial commit`.

1. **A save that was valid JSON but not an object froze the game**
   (`859adf2`). `loadSave()` returned whatever `JSON.parse` gave, falling back
   to `{}` only for `null` or a parse error. The game writes `best`,
   `bestFloors` and `muted` onto that value. The modules are strict, so a
   number, string or boolean under `torrondola-save-v1` threw a `TypeError` at
   the first mute or game over, inside the `requestAnimationFrame` callback
   before it schedules the next frame: the game stopped. An array did not
   throw, but `JSON.stringify` drops named properties on an array, so best
   scores were never kept. Only a hand-edited or foreign value can cause it;
   the game's own saves are unaffected.
2. **The service worker could precache the previous deploy** (`94d1efb`).
   `install` passed plain URLs to `cache.addAll`, which the browser may answer
   from its HTTP cache. GitHub Pages serves `max-age=600`, so for ten minutes
   after a deploy a new worker could fill its new cache with old files or a mix
   of old and new modules. Stale-while-revalidate repairs it on a later online
   visit, but a phone that installs and goes offline keeps the mix. Precache
   requests now use `cache: 'reload'`, and `VERSION` moved to `v10` so
   activation drops any v9 cache filled the old way.
3. **The Pages workflow published the whole repository** (`d464cad`). It
   uploaded `.`, so the README, the icon tool, and now the tests and these
   notes would have gone out. It now runs the suite, stages only what the page
   serves into `_site/`, and uploads that. `tests/pages.test.mjs` ties the
   staged list to the service worker's precache list.

The service worker's cache list was checked as the brief asked: it was
complete and named nothing that did not exist. A test now enforces both, by
walking the import graph from `src/main.js` as well as `index.html` and the
manifest.

## Tests

Before: none. After: **91 tests** with `node --test` (no dependencies, Node
20+), and **8 browser checks** with `node tests/browser/run.mjs` (headless
Chrome or Edge over the DevTools protocol; prints SKIP without one). Both green
on 2026-12-02. `ci.yml` runs both; the browser job fails on a SKIP.

- `game.test.mjs` drives the real `Game` class through `press()`,
  `tapCard()`, `togglePause()` and `update(dt)`. `game.js` already kept the
  rules apart from drawing, so it was **not restructured**: its only browser
  coupling is that it imports sprite factories, and `tests/helpers.mjs` gives
  Node a no-op canvas and a `localStorage` so the modules import unchanged.
  Moving code to make a seam would have risked behaviour for no gain.
- `cards`, `nonna`, `storage`, `sw` (in a fake worker global,
  `tests/worker.mjs`), `text` (every string drawn has a glyph in the 5x7
  font), `icons` (sizes match the manifest; the PNGs are what
  `tools/make-icons.mjs` draws today), `seo`, `pages`.
- Nine deliberate one-line changes to `game.js`, `cards.js` and `nonna.js`
  were each caught by at least one test. No bug was found in those modules;
  the README's rule, card and landing tables all match the code.

## Web pass

- **Overscroll**: already `overscroll-behavior: none` on `html, body`; a test
  keeps it.
- **SEO** (`a7c6c2b`): canonical, Open Graph and Twitter card tags, using
  `https://manishmajhimidackertech.github.io/torrondola/` (account confirmed by
  the author 2026-12-02) and the 512px icon as a square `summary` card;
  `robots.txt` and `sitemap.xml`. The title and the author's description were
  already accurate and are unchanged. `lang`, `theme-color` and the manifest
  were already there.
- **Live demo**: the Pages workflow above, with the expected URL in the README.
- **npm**: not applicable. No `package.json` was added: the tests are `.mjs`,
  Node detects the ES modules in `src/` without one, and there is nothing to
  install.

## Other steps

- Structure: already conventional for a no-build PWA (`index.html`, `src/`,
  `icons/`, `tools/`, now `tests/`). Unchanged.
- README rewritten against the code (`74a9de0`); LICENSE added, the author's
  personal-use licence, 2026 (`987dde2`); tidy (`00b0075`): one superseded
  comment in `render.js`, `_site/` ignored. No debug logging, TODOs or
  commented-out code were found.

## Deliberately left alone

- **The caching strategy.** Stale-while-revalidate is the author's documented
  design and lets a deploy reach players without a version bump (a browser
  check confirms it). Its known trade-off remains: each file is refreshed on
  its own, so if a visit's background refreshes are cut off part-way (a flaky
  connection), the next visit can load a mix of old and new modules. It heals
  on the next online visit. Removing it would mean cache-first plus a version
  stamped on every deploy, which changes how updates behave; that is the
  author's call.
- **The maskable icon.** `tools/make-icons.mjs` says the art stays inside the
  safe zone, but the rope and the hook bar lie outside the central 80% circle
  and the swinging floor's top corners sit on its edge, so a round mask (as
  on many Android launchers) will clip them. Art is UI; not changed.
- **`apple-touch-icon.png` is 192 px** (Apple's size is 180). iOS scales it;
  not changed.
- **Audio, rendering and the postcard** have no unit tests: they draw or play
  and decide little. The browser checks cover that they run without errors.

## For the author

- Decide whether the caching trade-off above matters to you.
- Look at the maskable icon on an Android home screen.
- To publish: push, then Settings > Pages > Source: GitHub Actions.

## Notes for whoever is next

- Run `node --test` from the project root; it finds `tests/*.test.mjs`.
- When adding a file the game loads, list it in `ASSETS` in `sw.js`, bump
  `VERSION`, and add it to the `cp` line in `pages.yml` if it is outside
  `src/` and `icons/`. The tests fail if you forget either list.
- The Browser pane in the Claude desktop app refuses service-worker
  registration on localhost (it did for the untouched original too); use
  `tests/browser/run.mjs` to check the worker.
