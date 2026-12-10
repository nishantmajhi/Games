# games

The showcase page for my browser games, published as the GitHub Pages project
site of the `games` repository at <https://nishantmajhi.github.io/games/>.

It is one static page with no build step. For each game it has gameplay
screenshots in a clickable gallery, a short description, a feature list, a
controls table, a Play button and a link to the source:

| Game | What it is | Play | Source |
| --- | --- | --- | --- |
| Hostile Horizon | Side-scrolling aerial combat: 8 theatres, 6 aircraft, 7 bosses (Three.js PWA) | [/Hostile-Horizon/](https://nishantmajhi.github.io/Hostile-Horizon/) | [repo](https://github.com/nishantmajhi/Hostile-Horizon) |
| Tunnel Arcade | Endless 3D tunnel flyer with slow-motion pickups and tilt steering (WebGL 2 PWA) | [/Tunnel-Arcade/](https://nishantmajhi.github.io/Tunnel-Arcade/) | [repo](https://github.com/nishantmajhi/Tunnel-Arcade) |
| Torrondola | Pixel-art tower stacker with a swinging crane and blessing cards (canvas 2D PWA) | [/torrondola/](https://nishantmajhi.github.io/torrondola/) | [repo](https://github.com/nishantmajhi/torrondola) |

Each game is its own repository, published as a GitHub Pages project site on
the same domain, so its address is the repository name as a path. That path
is case-sensitive.

The page is served under `/games/`, not at the domain root, so every path in
it is relative (`assets/...`, `js/...`). A root-relative `/assets/...` would
point at the domain root and miss.

## Requirements

- Any static file server to view it locally, or just a browser: opening
  `index.html` from disk works too.
- [Node.js](https://nodejs.org/) 22 or later to run the tests. There are no
  packages to install.

## Running it locally

Open `index.html` in a browser, or serve the folder, for example:

```sh
npx serve .
```

The page loads its fonts from Google Fonts; without a connection it falls back
to system fonts.

## Tests

```sh
node --test
```

The suite reads the page's HTML and the image files directly and checks that:

- every link, image and `srcset` entry points at a file that exists, and the
  paths are relative, so that resolved against
  `https://nishantmajhi.github.io/games/` each lands on a published file under
  `/games/`;
- each game's Play and Source buttons point at its project site and
  repository;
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
                       app icons, copied from each game's repository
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
runs the tests, copies only the files the page serves into `_site` (not the
README, notes, licence or tests) and deploys that. Set it up once under
**Settings > Pages > Build and deployment > Source: GitHub Actions**.
`.github/workflows/ci.yml` runs the tests on every other push and pull request.

### robots.txt and the sitemap

Crawlers read `robots.txt` only at the root of a host. For
`nishantmajhi.github.io` that is the user site, the `nishantmajhi.github.io`
repository, so this project site's own `robots.txt` is never read. It is kept,
blocks nothing and names the sitemap. The domain's root `robots.txt` is the
one that disallows `/secret-prompts/` (a private site on the same domain) and
announces `https://nishantmajhi.github.io/games/sitemap.xml`, so
`sitemap.xml` stays at this site's root and is published by `pages.yml`.

`sitemap.xml` lists this page only. A sitemap may list only URLs under the
path it is served from, so it cannot list the games; each game has its own
sitemap, which the root `robots.txt` also names.

### The Play buttons

They work once each game's repository is published. Each game has its own
Pages workflow: set **Settings > Pages > Source: GitHub Actions** in that
repository and push to `main`.

## Credits

Bowling favicon (`favicon.ico`, `assets/bowling.svg`, `assets/bowling-32.png`):
[Twemoji](https://github.com/twitter/twemoji), (c) Twitter, Inc. and other
contributors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Licence

This site is source-available under a personal-use licence. It is not open
source. You may view, study and modify it for your own personal,
non-commercial use; see [LICENSE](LICENSE) for the full terms. The bowling
icon above stays under its own CC BY 4.0 licence.
