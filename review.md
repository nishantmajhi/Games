# Review: manishmajhimidackertech.github.io (games showcase)

Record of the 2026-11-28 Done-folder pass (worked 2026-12-03), branch
`cleanup/2026-11-28`. Nothing pushed.

This is the new games showcase, imported from
`manishmajhimidackertech.github.io-main.zip`. It is not the old site of the
same name, which became `Web/Frontend/With Libraries/secret-prompts`.

## 2026-12-04: moved to `nishantmajhi` as the `games` project site

The author is moving their repositories from the GitHub account
`manishmajhimidackertech` to `nishantmajhi` and deleting them from the old
account ("Change all to nishantmajhi"). The author's answer for this one: it
moves as the repository **`games`**, a project site at
**<https://nishantmajhi.github.io/games/>**, no longer a user site. The folder
keeps its old name.

What changed:

- **The links it holds:** the hero and per-game Play buttons now open
  `https://nishantmajhi.github.io/<repo>/` and the Source code buttons
  `https://github.com/nishantmajhi/<repo>` (`Hostile-Horizon`,
  `Tunnel-Arcade`, `torrondola`, names unchanged). Same in the README table.
- **Its own address:** canonical and `og:url` are
  `https://nishantmajhi.github.io/games/`; `og:image` and `twitter:image`
  are `.../games/assets/og-image.jpg`; the README title is now `games`, and
  the README intro and the `pages.yml` comment name the new address.
- **Base path `/games/`:** every path on the page and in `js/gallery.js` was
  already relative, so nothing needed changing. A new
  `tests/basepath.test.mjs` resolves every link, image, `srcset` entry, meta
  image and every screenshot the gallery script builds against
  `https://nishantmajhi.github.io/games/`, the way a browser would, and
  requires each to land on a published file under `/games/` (or on a game).
  Checked by mutation: a root-relative `/assets/bowling.svg` in the page, or
  `/assets/shots/` in the script, makes it fail.
- **`robots.txt` no longer does anything.** Only the domain root's is read,
  and that is now the `nishantmajhi.github.io` repository's, which disallows
  `/secret-prompts/` and names `https://nishantmajhi.github.io/games/sitemap.xml`.
  The file is kept (comment rewritten to say so, `Allow: /`, the new
  `Sitemap:` line) and still published. The `Disallow: /secret-prompts/` line
  went with it, since it is the root file's job now. The README says this.
- **`sitemap.xml` lists only `https://nishantmajhi.github.io/games/`.** This
  reverses the 2026-12-03 decision below to list the three games as well. That
  decision assumed the domain root; a sitemap may list only URLs under the path
  it is served from (sitemaps.org, "Sitemap file location"), so from
  `/games/sitemap.xml` the games' URLs would be dropped as invalid. Each game's
  own sitemap is named in the root `robots.txt` instead. **For the author:**
  restoring the three entries is a one-line change each if you prefer them,
  but crawlers would ignore them.

Visible change on the page: none apart from where the Play and Source code
buttons go. No copy, layout or style changed.

Tests: changed first and run against the unchanged files (10 of 38 failed),
then the files were changed. `SITE` in `tests/helpers/html.mjs` is now the
`/games/` address and a new `ORIGIN` gives the games' demo URLs; the owner in
`tests/helpers/games.mjs` is `nishantmajhi`; the robots and sitemap tests
assert the new shape; a new test checks that every `*.github.io` and
`github.com` URL in the page, robots, sitemap, README and `pages.yml` is on
`nishantmajhi` (or the Twemoji credit). Suite: 34 before, 38 after, all
passing.

The 2026-12-03 entries below (Live consequences, Decisions) are kept as they
were written; where they describe this repository as the user site's root,
this section supersedes them. The page registers no service worker and uses no
storage, so sharing the origin with the other Pages apps affects nothing. The
git remote is left for the author.

## Live consequences

- **The private `secret-prompts` site was crawlable.** It is served at
  `/secret-prompts/` on this same domain. Crawlers read `robots.txt` only at
  the domain root, which is this repository, and there was none, so its own
  `Disallow: /` (at `/secret-prompts/robots.txt`) has never been read. Only
  its `noindex` meta tag kept it out of search results. This repository's
  `robots.txt` now disallows `/secret-prompts/` (the author approved,
  2026-12-03). It takes effect when this site is published.
- **Deploying from the branch would have published the notes.** The old
  README said to deploy from `main`'s root, which serves every tracked file:
  this `review.md`, `README.md`, `LICENSE` and `tests/`. The new Pages
  workflow publishes only the site. **When publishing, set Settings > Pages >
  Source to "GitHub Actions"**, or the branch deploy will publish
  everything.

## What was done

| Commit | Change |
| --- | --- |
| `8d064b2` | The zip, untouched |
| `d86306d` | Gallery script moved to `js/gallery.js` (same behaviour); `node --test` suite |
| `5b1e939` | SEO: `robots.txt`, `sitemap.xml`, Twitter/OG tags completed; overscroll bounce off |
| `b6af52f` | Copy: "after running its tests" (author's request) |
| `1e54f18` | `pages.yml` (tests, then publish only the site), `ci.yml`, `.gitignore` |
| `fc47c2b` | LICENSE, word for word from `C/Live Server/LICENSE` |
| `1e6b2c3` | README rewritten |

Tests: 0 before, 34 after (`node --test`, all pass, no dependencies).

## Bugs

No bug was found in the page's behaviour. Checked:

- Every link, image, `srcset` entry and favicon resolves; ids are unique;
  `aria-labelledby` and `#` links have targets.
- Play and Source links match the settled demo URLs and repository names
  exactly (`Hostile-Horizon`, `Tunnel-Arcade`, `torrondola`). Each game's
  own `pages.yml` deploys to the same path.
- Every screenshot's real size matches its `width`/`height` and `srcset`
  descriptor; every full-size shot has its thumbnail and all are used.
- The OG image is a 1200x630 JPEG of 91 KB (under WhatsApp's ~300 KB limit).
  The favicon `.ico` holds 16, 32, 48 and 64 px.
- The three app icons are byte-identical to the icons in the game
  repositories.
- The stats on the page (8 theatres, 6 aircraft, 7 bosses; 9 blessing cards,
  7 combo callouts) match the games' code, and "apart from the app icons,
  there are no image or audio files" holds: the games ship only icons.
- In a real browser, served over HTTP from the staged `_site`, all 21
  thumbnails swap the main frame, alt text and caption with one pressed
  button and no console errors.

The suite was checked against six deliberate breakages (a typo'd
`data-shot`, a lower-cased demo path, a wrong height, a `srcset` bug in the
script, a missing thumbnail, a mis-cased repository); each one fails it.

## Decisions made with the author (2026-12-03)

- `sitemap.xml` lists the showcase and only the three games the page links.
  wordweave and SE Term Of The Day are left out because the page does not
  link them. A test keeps every sitemap entry linked from the page.
- `robots.txt` disallows `/secret-prompts/`, accepting that this names the
  path in a public file.
- The "Built and shipped by CI" card said the games deploy "after running
  Tunnel Arcade's unit tests". All three now run their tests in `pages.yml`,
  so it says "after running its tests". This is true on the live site only
  once the three games' cleanup branches are published.

## Why the Pages workflow was added

A user site can deploy from a branch with no workflow. The workflow is worth
it because it runs the tests before anything goes live, and it publishes only
`index.html`, `favicon.ico`, `.nojekyll`, `robots.txt`, `sitemap.xml`,
`assets/` and `js/`. A test reads the copy step back and fails if a file the
page uses is missing or a repository file is included.

## Structure

A static site: `index.html` at the root, `js/`, `assets/`, `tests/`. The
gallery script is a classic script rather than a module, because browsers
refuse module scripts from `file://` and the page should still work opened
from disk. Under Node it exports its functions instead of touching
`document`.

## Left alone, deliberately

- **`<figcaption>` sits between the main image and the thumbnails** inside
  each `<figure>`. HTML allows a figcaption only as the first or last child,
  so this is invalid markup. Browsers render it fine and screen readers still
  read it, but making it valid would move the thumbnails out of the figure or
  the caption below them, which is a layout change. Left for the author.
- The `sizes` hint for landscape screenshots (`570px` at 1120 px and wider)
  is a little above the real column width (about 540 px). Browsers still
  pick the right file at 1x and 2x; it is not worth changing.
- The OG image shows Tunnel Arcade and Hostile Horizon but not Torrondola.
  That is the author's artwork choice.
- Google Fonts are loaded from Google's servers. This is the author's design;
  the page falls back to system fonts.
- The `<!-- ===== section ===== -->` comments in `index.html` are kept as
  navigation in a 570-line file. The Twemoji credit comment is kept because
  CC BY asks for attribution.
- No `package.json`: the tests need none, so there is no npm install to
  audit.
- Line endings: the repository has no `.gitattributes`, and git on this
  machine converts to CRLF on checkout (`core.autocrlf=true`), as in the
  other archive projects.

## Notes for whoever is next

- If a game is renamed, change `tests/helpers/games.mjs`, the page, the
  README table, the root `robots.txt`'s `Sitemap:` line for it (in the
  `nishantmajhi.github.io` repository), and that game's `BASE_PATH`/canonical
  together. Pages paths are case-sensitive.
- Since 2026-12-04 this is a project site under `/games/`: its own
  `robots.txt`, like the games', has no effect. The domain's root
  `robots.txt` in the `nishantmajhi.github.io` repository is the one read; it
  names each site's sitemap and is where a `Disallow` for a private site
  goes.
- Keep every path on the page relative; `tests/basepath.test.mjs` fails on a
  root-relative one.
