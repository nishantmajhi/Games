# Tunnel Arcade: review

## 2026-12-04: links moved to the `nishantmajhi` account

The author is moving this repository from the GitHub account
`manishmajhimidackertech` to `nishantmajhi`, and will then delete it from the
old account ("Change all to nishantmajhi"). The demo is therefore now expected
at **<https://nishantmajhi.github.io/Games/Tunnel-Arcade/>**. That URL replaces the
old one in the README's "Play it" line, the canonical, `og:url`, `og:image`
and `twitter:image` in `index.html`, `public/sitemap.xml`, the `Sitemap:` line
of `public/robots.txt` and the comment at the top of `pages.yml`. The path is
unchanged.

`test/seo.test.js` now asserts the new URL, and a new test checks that every
`*.github.io` URL in those five files sits under it. Both were changed first
and failed against the old files (5 failures) before the files were touched.
Suite: 73 before, 74 after, all passing.

The site now shares the `nishantmajhi.github.io` origin with the author's other
Pages apps. Checked: `src/sw.js` deletes only caches matching
`^tunnel-(arcade|trouble)-`, and storage keys are `tunnel-arcade.*` (read
fallback `tunnel-trouble-3d.*`); nothing collides. The 2026-11-28 web-pass
entry below still names the old URL because it records what was done then.
The git remote is left for the author to change.

## 2026-11-28 pass (Done-folder import), worked 2026-12-02 and 12-03

Imported untouched from `Tunnel-Arcade-main.zip` as `3d7ec42` (new
`git init`), then worked on `cleanup/2026-11-28`. Nothing pushed, nothing
deployed. The first session stopped at a usage limit before the README; it
was finished on 2026-12-03.

### Live consequences

None. No credentials anywhere in the tree, nothing deployed.

### Tests

- Before: 41 `node --test` tests, all passing on the untouched import.
- After: 73, all passing. `npm run build` green.
- New: `keys.test.js` (keyboard routing), `service-worker.test.js` (the
  built `sw.js`), `storage.test.js`, `world.test.js` (difficulty, bend,
  roll, themes, seeded obstacle choice), `seo.test.js`.
- No regression test reads the "Initial commit", so the quick-push trap
  in the brief does not apply.

### Bugs fixed

1. **Enter/Space on a focused button fired the global shortcut**
   (`9474a92`). Reproduced in the browser: Enter on Settings started a
   run and opened Settings over it; Space on How to Play started a run
   and the panel never opened; Enter on Mine Mode after a Classic run
   started two runs. A focused control now owns Enter/Space. The HUD
   pause button gives up focus when it pauses, so Space/Enter still
   resume. Logic extracted to `src/logic/keys.js` first (`4d71039`, no
   behaviour change); the regression test failed before the fix.
2. **Latent: `$` patterns in built file names** would have been expanded
   by `String.replace` when writing `sw.js` (`fdf9675`). No current file
   has a `$`. Generation moved to `scripts/service-worker.mjs`; the
   built `sw.js` was byte-identical before and after.

### Web pass

- Overscroll: already `overscroll-behavior: none` on `html, body`.
- SEO (`23b4015`): canonical, Open Graph, Twitter `summary` card (512px
  icon), `public/robots.txt`, `public/sitemap.xml`, for
  <https://manishmajhimidackertech.github.io/Tunnel-Arcade/>. A project
  site's robots.txt is not read by crawlers (it is not at the domain
  root); the sitemap can be submitted directly.
- Pages (`f3d9e86`): the author's workflow was already correct; Vite's
  relative base works under `/Tunnel-Arcade/`. Action majors aligned with
  the archive (checkout/setup-node v7, configure-pages v6,
  upload-pages-artifact/deploy-pages v5, Node 24); no longer cancels an
  in-progress deploy. actionlint clean.
- npm (`4458e13`): Vite 8.3.1 -> 8.4.1 and sharp 0.35.5 -> 0.35.6. Two
  high advisories (Vite dev server, source-map-js) gone; `npm ci` prints no
  warnings, `npm audit` 0. sharp's binary came from npm into the D: cache;
  nothing written to C:. `npm run icons` works; two PNGs re-encode to
  different bytes and were not committed.

### Other steps

- LICENSE (`5314554`): copied word for word from `C/Live Server/LICENSE`,
  2026. `package.json` `"license": "SEE LICENSE IN LICENSE"`, `private`
  already true. Orbitron font (`@fontsource/orbitron`) stays OFL-1.1.
- Structure: already conventional for Vite (`index.html`, `src/`,
  `public/`, `scripts/`, `test/`). Unchanged.
- Tidy (`4b90c83`): one history comment removed; `.gitignore` covers env
  files. The `?god` and `?debug` URL flags are documented features, kept.
- README (`c1beebc`): rewritten against the code. Every number in it was
  checked. The old one said the Pages workflow runs on every push (its
  push trigger is `main` only). Adds the demo URL, the "source-available,
  not open source" licence section and the font's OFL licence.

### Final checks (2026-12-03)

- From a clean `npm ci`: 73/73 tests, `npm run build` green, `npm audit` 0,
  no npm warnings, actionlint clean, LICENSE byte-identical to the source.
- Browser smoke run of the final build (`?debug`, loop stepped by hand
  because the pane was hidden): Classic run went countdown, playing,
  crashed, game over; the score showed and was saved as the best.
- **The service worker could not be tried in the in-app browser.** It
  refuses to fetch any worker script, including a one-line probe from the
  same server, so registration fails there whatever the code. Checked
  instead: `dist/sw.js` passes `node --check`, and its 21 precache entries
  match the files in `dist/` exactly (none missing, none unlisted). Offline
  play is worth one check in a normal browser with `npm run preview`.

### Deliberately left alone

- Gameplay, visuals, copy (including the tip banners) and the README's
  "inspired by" line: the author's.
- `robots.txt`/`sitemap.xml` are precached by the service worker along with
  every other built file; harmless, not worth special-casing.
