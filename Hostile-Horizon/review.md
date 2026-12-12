# Hostile Horizon: review record

**Pass:** 2026-11-28 Done-folder pass (work done 2026-12-02 and 2026-12-03),
branch `cleanup/2026-11-28`. Nothing pushed.

New to the archive: imported from `Hostile-Horizon-main.zip`, `git init`, the
zip committed untouched as `Initial commit` (`2cc6bf6`), so `git diff 2cc6bf6`
shows everything this pass changed. There was no earlier `review.md`.

## 2026-12-04: links moved to the `nishantmajhi` account

The author is moving this repository from the GitHub account
`manishmajhimidackertech` to `nishantmajhi`, and will then delete it from the
old account ("Change all to nishantmajhi"). The demo is therefore now expected
at **https://nishantmajhi.github.io/Games/Hostile-Horizon/**. That URL replaces the
old one in the README (Play it, Deployment), the canonical, `og:url`,
`og:image` and `twitter:image` in `index.html`, `public/sitemap.xml`, the
`Sitemap:` line of `public/robots.txt` and the comment at the top of
`pages.yml`. The path is unchanged, so the build still uses
`BASE_PATH=/Hostile-Horizon/`.

`tests/site.test.js` now asserts the new URL, and a new test checks that every
`*.github.io` URL in those five files sits under it. Both were changed first and
failed against the old files (3 failures) before the files were touched. Suite:
79 before, 80 after, all passing.

The site now shares the `nishantmajhi.github.io` origin with the author's other
Pages apps. Checked: the service worker is Workbox's, which only cleans up its
own `-precache-` caches for its own scope, and the save keys are all
`hostile-horizon:*`; nothing collides. The Web pass entry below still names the
old URL because it records what was done on 2026-12-02. The git remote is left
for the author to change.

## Live consequences

None. No credentials, keys or tokens anywhere in the project. Nothing is
deployed: the Pages workflow runs only after the author pushes to `main` and
sets Settings > Pages > Source to GitHub Actions.

## What was fixed

### God mode leaked into the real save (bug, `bec1313`)

The README promises that god mode "keeps its own save slot, so your real
progress is never touched". Typing `godmode` works at any time, including in
flight, and swaps the save object in place; `endMission` then credited
whichever profile was active when the mission ended. Switching god mode on,
launching mission 40 (god mode unlocks everything), switching back mid-flight
and winning gave the real save the sortie's credits and `unlocked = 41`. The
reverse lost a real sortie's earnings into the test profile.

Fix: `Game` records the profile at `startMission`, and `recordSortie`
(`src/progress.js`) writes the result into that profile's stored save when it
is no longer the active one. Regression tests in `tests/progress.test.js`
failed before the fix. Confirmed in the built game too: a god sortie aborted
after switching back left the real save at 0 credits, 0 kills, mission 1, and
its 16 kills landed in the god save.

Left alone on purpose: the *live* effects (no damage, unlimited ammo) still
follow the active profile mid-flight. That is the test tool doing what it says.

### Web pass

- **Overscroll:** already `overscroll-behavior: none` on `html, body`. No change.
- **SEO (`7fb25da`):** canonical, Open Graph and Twitter `summary` tags (image:
  the existing 512 px icon), `public/robots.txt`, `public/sitemap.xml`, all
  pointing at https://manishmajhimidackertech.github.io/Hostile-Horizon/ (the
  account the author confirmed on 2026-12-02). Title and description kept as
  they were. `robots.txt` under a project path is not at the host root, so
  crawlers will not read it there; it is harmless and ready for a custom domain.
- **Pages workflow (`a2456bb`):** `deploy.yml` renamed to `pages.yml` (still the
  only workflow). It builds with `BASE_PATH=/Hostile-Horizon/` instead of taking
  the path from `configure-pages`, and runs `npm test` first. Actions are at
  their current majors (checked against GitHub's latest releases), on Node 24.
- **npm (`a31a521`, `3f14d1d`):** three 0.186 to 0.187, Vite 8.3.1 to 8.4.1,
  vite-plugin-pwa 1.3 to 2.0, and `npm audit fix`. That took audit from 10
  findings (1 critical, 2 high) to 4 moderate. The last 4 and the one
  deprecation warning were all `glob@11` / `minimatch@10` inside
  `workbox-build` 7.4.1 (its latest release). An `overrides` entry pins
  `glob` to `^15.0.0`. workbox-build calls only `globSync(pattern, { cwd,
  follow, ignore })`, which is unchanged in 15, and 15 still ships CommonJS.
  glob 13 would not do: its last release is inside the affected range.
  **`npm ci` now prints no warnings and finds 0 vulnerabilities.**

### Standard steps

- **Tests (79, all `node --test`, no framework):** none before. The decisions
  were pulled out of the three.js classes without changing behaviour:
  - `src/progress.js`: mission bonus, accuracy, recording a sortie.
  - `src/save.js`: gained `switchProfile` and `resetProgress`, from `ui.js`.
  - `src/ballistics.js`: one bomb-physics step shared by player bombs, enemy
    bombs and the bosses' aiming (there were three copies), plus angle helpers.
  - `src/combat.js`: hit tests, missile targeting, tracer edge clipping, blast
    falloff, torpedo aim and target choice.

  The extracted functions were compared with the original code on 160,000
  random inputs and matched exactly (scratch harness, not committed).
  `director.js`, `planes.js`, `maps.js` and `noise.js` were already free of
  rendering and are tested as they are; the director runs against a stand-in
  Game with `Math.random` pinned. `tests/site.test.js` keeps the SEO URLs and
  the workflow's base path consistent.
- **Structure:** already the Vite convention (`index.html`, `src/`, `public/`,
  `scripts/`, `tests/`). No change.
- **README (`748f27c`, `68be037`):** rewritten against the code. It corrects
  the Node requirement (Vite 8 needs 20.19+ or 22.12+, now also in `engines`),
  the claim that every map has a signature boss (8 maps, 7 bosses; the
  Nightwing leads two), and the controls (alternative keys, d-pad, Y, touch
  auto-fire). It adds the demo URL, the tests and how to preview a sub-path
  build.
- **LICENSE (`f7fe47a`):** copied word for word from `C/Live Server/LICENSE`
  (2026, the author's name). `package.json` says `SEE LICENSE IN LICENSE` and
  stays private. There were no MIT/ISC leftovers.
- **Tidy (`d3f60f8`):** the code arrived clean: no debug logging, no TODO
  trackers, no commented-out code, no tracked build output. One stray space was
  fixed, and `.gitignore` now also covers `.env` files.

## Verified

- `npm test`: 79 passing.
- `npm ci`: no warnings, 0 vulnerabilities.
- `BASE_PATH=/Hostile-Horizon/ npm run build`: succeeds. Every asset link, the
  manifest's `start_url`, `scope` and `id`, and the service worker are under
  `/Hostile-Horizon/`, and the service worker precaches 16 files, as before the
  upgrades.
- Smoke test of that build in the browser pane: the title screen and 3D scene
  render, god mode switches profile, Metropolis plays (kills, score, HUD,
  missiles, bombs), Skip to Boss brings in the Crimson Ace, and there were no
  script errors.

## Not verified

- **Offline play and installing.** The browser pane cannot register any
  service worker (even an empty one fails with "unknown error when fetching
  the script"), so the service worker was checked by reading the generated
  `sw.js`, not by running it. Worth a check in Chrome after the first deploy.
- **Earlier build "hangs" on 2026-12-02** were the machine running out of
  memory (about 400 MB free while other sessions built), not the project. On
  2026-12-03 the same build took 6 to 130 seconds, depending on load.

## Left alone, and why

- If the player is shot down and a missile already in flight kills the boss,
  the mission ends as a win. That may be intended, so it is a design call.
- The Workbox precache list names the icons twice (once from `includeAssets`,
  once from `globPatterns`). The entries have the same revision, so Workbox
  accepts them. This is the author's config and was not changed.
- `scripts/gen-icons.mjs` prints each file it writes. That is its output, not
  debug logging.
- The page title stays "Hostile Horizon", since it is visible text.

## Notes for whoever is next

- The regression tests assert only the fixed behaviour; nothing loads the
  original code from `Initial commit`, so the author's quick-push cannot break
  them.
- In Git Bash on Windows, set `MSYS_NO_PATHCONV=1` or use PowerShell when
  passing `BASE_PATH`, otherwise `/Hostile-Horizon/` becomes a Windows path.
- `enemies.js` (about 1,700 lines of boss behaviour) is still untested apart
  from its armour data and the helpers moved out of it. The next useful step
  would be pulling each boss's weak-spot and phase rules into data or pure
  functions.
