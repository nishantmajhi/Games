# Games

My browser games and their showcase page, published as the GitHub Pages
project site of the `Games` repository at <https://nishantmajhi.github.io/Games/>.

It is one static page with no build step. For each game it has gameplay
screenshots in a clickable gallery, a short description, a feature list, a
controls table, a Play button and a link to the source:

| Game | What it is | Play | Source |
| --- | --- | --- | --- |
| Hostile Horizon | Side-scrolling aerial combat: 8 theatres, 6 aircraft, 7 bosses (Three.js PWA) | [/Hostile-Horizon/](https://nishantmajhi.github.io/Games/Hostile-Horizon/) | [repo](https://github.com/nishantmajhi/Games/tree/main/Hostile-Horizon) |
| Tunnel Arcade | Endless 3D tunnel flyer with slow-motion pickups and tilt steering (WebGL 2 PWA) | [/Tunnel-Arcade/](https://nishantmajhi.github.io/Games/Tunnel-Arcade/) | [repo](https://github.com/nishantmajhi/Games/tree/main/Tunnel-Arcade) |
| Torrondola | Pixel-art tower stacker with a swinging crane and blessing cards (canvas 2D PWA) | [/torrondola/](https://nishantmajhi.github.io/Games/torrondola/) | [repo](https://github.com/nishantmajhi/Games/tree/main/torrondola) |

Each game is a folder of this repository (`Hostile-Horizon/`, `Tunnel-Arcade/`,
`torrondola/`), published under this site's address, and the page links to it
by a relative path. Until 2026-12-12 each was a repository of its own. The
folder names are case-sensitive in the address.

The page is served under `/Games/`, not at the domain root, so every path in
it is relative (`assets/...`, `js/...`). A root-relative `/assets/...` would
point at the domain root and miss.

## Requirements

- Any static file server to view it locally, or just a browser: opening
  `index.html` from disk works too.
- [Node.js](https://nodejs.org/) 22 or later to run the tests. The page's tests
  need no packages; Hostile Horizon and Tunnel Arcade need `npm ci` in their
  folders (each game folder has its own README).

## Running it locally

Open `index.html` in a browser, or serve the folder, for example:

```sh
npx serve .
```

The page loads its fonts from Google Fonts; without a connection it falls back
to system fonts.

## Tests

```sh
node --test "tests/*.test.mjs"
```

The suite reads the page's HTML and the image files directly and checks that:

- every link, image and `srcset` entry points at a file that exists, and the
  paths are relative, so that resolved against
  `https://nishantmajhi.github.io/Games/` each lands on a published file under
  `/Games/`;
- each game's Play button points at its folder, and its Source button at that
  folder in this repository;
- every `<img>` declares its file's real width and height, each screenshot has
  its thumbnail and is used, and the Open Graph image is 1200x630 and under
  300 KB;
- the gallery script (`js/gallery.js`), run against a stand-in for the DOM
  built from the page's own markup, shows the right file, alt text and caption
  for every thumbnail;
- the SEO tags, `robots.txt` and `sitemap.xml` agree with each other and with
  the page;
- the Pages workflow publishes every file the page uses and nothing else.

## Files

```
index.html             the page: markup and CSS
js/gallery.js          the screenshot galleries (a classic script, so it also works from file://)
favicon.ico            site favicon (bowling, 16/32/48/64 px)
assets/bowling.svg, assets/bowling-32.png
                       the same icon as SVG and as a 32x32 PNG
assets/hostile-horizon.svg, assets/tunnel-arcade.svg, assets/torrondola.png
                       app icons, copied from each game's folder
Hostile-Horizon/       the game (Vite; built into /Games/Hostile-Horizon/)
Tunnel-Arcade/         the game (Vite, relative base)
torrondola/            the game (plain files, no build)
assets/shots/          gameplay screenshots (WebP)
assets/og-image.jpg    1200x630 link preview for social media and chat apps
robots.txt, sitemap.xml
                       for crawlers (see below)
.nojekyll              tells Pages not to run Jekyll
tests/                 node --test suite
```

## Adding a screenshot

Landscape games: save a 1280x720 `assets/shots/<name>.webp` and a 640x360
`assets/shots/<name>-640.webp`, then add a thumbnail button with
`data-shot="<name>"`, `data-caption` and `data-alt` to the game's gallery in
`index.html`, copying an existing one.

Torrondola is a portrait game: use a 720x1280 `<name>.webp` and a 360x640
`<name>-360.webp`. Its gallery has `data-small="360" data-large="720"`, which
tells the script which files to use.

The tests fail if a file is missing, the wrong size, or not used.

## Publishing

`.github/workflows/pages.yml` publishes the site on every push to `main`. It
runs every suite (the page's and each game's), builds Hostile Horizon and
Tunnel Arcade, copies only the files the page and the games serve into
`_site` (not the READMEs, notes, licences or tests) and deploys that. Set it
up once under **Settings > Pages > Build and deployment > Source: GitHub
Actions**. `.github/workflows/ci.yml` runs every suite on every push and pull
request.

### robots.txt and the sitemap

Crawlers read `robots.txt` only at the root of a host. For
`nishantmajhi.github.io` that is the user site, the `nishantmajhi.github.io`
repository, so this project site's own `robots.txt` is never read. It is kept,
blocks nothing and names the sitemap. The domain's root `robots.txt` is the
one that disallows `/secret-prompts/` (a private site on the same domain) and
announces `https://nishantmajhi.github.io/Games/sitemap.xml`, so
`sitemap.xml` stays at this site's root and is published by `pages.yml`.

`sitemap.xml` lists this page and the three games, which are served under it.

## Credits

Bowling favicon (`favicon.ico`, `assets/bowling.svg`, `assets/bowling-32.png`):
[Twemoji](https://github.com/twitter/twemoji), (c) Twitter, Inc. and other
contributors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Licence

This site is source-available under a personal-use licence. It is not open
source. You may view, study and modify it for your own personal,
non-commercial use; see [LICENSE](LICENSE) for the full terms. The bowling
icon above stays under its own CC BY 4.0 licence.
