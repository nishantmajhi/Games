# Torrondola

*La torretta che dondola*: the little swinging tower.

A pixel-art tower stacker that runs in the browser as an installable, offline Progressive Web App. A crane swings each floor of an Italian palazzo on a rope. You drop it and try to land it straight on top of the floor below. Off-centre landings make the tower sway, and if the top swings too far the tower comes down (*crollo!*). Perfect landings build combos and calm the sway.

Nonna watches from the corner and has opinions about every drop.

The name blends *torre* (tower) and *dondola* (it swings); *-ola* is also an Italian diminutive.

**Play it:** <https://nishantmajhi.github.io/Games/torrondola/>, once the repository is pushed and GitHub Pages is switched on (see [Deploying](#deploying-github-pages)).

## How to play

| Input | Action |
|---|---|
| **Tap**, **Space**, **Enter**, **↓** or **S** | Drop the block |
| Tap a card, **← / →** (**A / D**) or **1 / 2 / 3** | Look at a blessing card |
| Tap it again, **Space** or **Enter** | Take the card you are looking at |
| **P** / **Esc**, or the pause icon | Pause menu: Resume (**P**, **Esc** or **Space**), Restart (**R**), Main menu (**Q**) |
| **Esc** on the results screen | Back to the main menu |
| **M**, or the speaker icon | Mute (remembered between visits) |

| Landing | Offset from the block below | Effect |
|---|---|---|
| **Perfect** | ≤ 3 px | Snaps dead centre, `25 × combo` points, sway cut by 60% |
| **Good** | ≤ 8 px | 15 points, combo resets |
| **OK** | ≤ 24 px (half a block) | 10 points, the tower gets a shove |
| **Miss** | more than half a block | The block tips off and you lose a life |

You start with 3 lives. The game ends when you run out of lives or when the tower topples. The **SWAY** meter shows how close the tower is to toppling.

### What happens on the way up

- **Combos.** Each perfect drop in a row gets a bigger callout: *Perfetto, Bravo, Bravissimo, Magnifico, Stupendo, Fantastico, Leggendario.*
- **Blessings (*benedizioni*).** Every 10 floors Nonna deals three cards, Balatro-style, and you keep one. Rarer cards are stronger:

  | Card | Effect |
  |---|---|
  | ESPRESSO | The crane swings 12% slower (stacks ×3) |
  | ANCORA | The tower stops swaying twice as fast (×2) |
  | GATTO | +1 life, up to 5 |
  | CEMENTO | The tower can lean 30% further before toppling (×2) |
  | CALAMITA | The perfect zone grows by 2 px (×2) |
  | PAZIENZA | Good drops no longer break your combo |
  | PIUMA | Blocks fall straight down, ignoring the swing |
  | DOPPIO | Perfect drops score ×2 (×3) |
  | AZZARDO | The crane is 20% faster, but all points ×2 (×2) |

- **Golden floors.** About one floor in fourteen, from floor 4 on, arrives gilded (never on a blessing floor). Landing one is worth ×3 points.
- **Your record.** A pennant marks the height of your best tower, once it is 3 floors or more. Climb past it for *Nuovo record!* and confetti.
- **Wind.** From floor 25, gusts are announced in the HUD, then push falling blocks and the tower sideways. Each gust picks its direction at random. Clouds and the balloon always drift with the air: a gentle breeze that wanders from side to side, swinging round to follow each gust.
- **Fallen floors.** Missed blocks and toppled floors crash into the street and pile up as rubble (a piece landing on another skids aside so the one behind still shows). A little bulldozer then drives in and shoves the whole pile off the screen together.
- **The sky.** It starts as a blue day over the Tuscan countryside (farmhouses, a stone barn, a chapel, a villa, tower houses, haystacks, sunflower fields, cypresses, umbrella pines, olive groves and one walled castle-town on a hilltop) and turns to sunset, night and finally space as you climb. On the way up you pass clouds, a tricolore hot-air balloon, the moon and satellites, and up high, the occasional UFO. Pigeons land on the roof and flee from the next floor.
- **The palazzo.** Floors come with shutters (*persiane*), flower boxes, balconies with geraniums, arched windows and laundry lines. The building changes colour every 10 floors.
- **The results card.** When the run ends you get an airmail-style card with a picture of your tower, your score, floors, best combo and blessings, signed by Nonna. **Share** it (where the browser can share files, usually phones) or **Save image** (elsewhere), **Play again**, or go back to the **Menu**.

### A little Italian

| | |
|---|---|
| *Ciao, tesoro!* | Hi, sweetheart! |
| *Forza! / Andiamo!* | Come on! / Let's go! |
| *Piano piano...* | Easy, slowly... |
| *Attenzione! / Occhio!* | Careful! / Watch out! |
| *Mamma mia!* | Good grief! |
| *Che vento!* | What a wind! |
| *Pulizia! / Grazie, Mario!* | Clean-up! / Thanks, Mario! |
| *Via, piccione!* | Shoo, pigeon! |
| *Crollo!* | Collapse! |
| *Riprova! / Coraggio!* | Try again! / Chin up! |

## What it needs

A current browser. There is no build step and no runtime dependency: the game is plain ES modules, a canvas and WebAudio, served as static files. The tests need [Node.js](https://nodejs.org/) 20 or later and nothing else; the browser checks also need Chrome or Edge.

## Running it

Serve the folder over HTTP from its root. Any static server will do, for example:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk does not work, because browsers do not load ES modules from `file://`. The service worker (offline play and installing the app) only runs over HTTPS or on `localhost`, so to try the installed app on a phone, deploy it or use an HTTPS tunnel.

Your best score, best height and the mute setting are kept in `localStorage` under `torrondola-save-v1`. If storage is blocked the game still runs; it just forgets them.

## Tests

```sh
node --test                    # 92 tests
node tests/browser/run.mjs     # 8 checks in headless Chrome or Edge
```

`node --test` covers:

- **The rules** (`tests/game.test.mjs`): the `Game` class driven the way `main.js` drives it, through `press()`, `tapCard()`, `togglePause()` and `update(dt)`. Landing zones and points, combos, every blessing, golden floors, misses, toppling, the blessing deal, pause, restart and quit, records, wind, rubble and the bulldozer.
- **Cards, Nonna and saving** (`cards`, `nonna` and `storage` tests).
- **The service worker** (`tests/sw.test.mjs`): `sw.js` runs in a fake worker global (`tests/worker.mjs`). The precache list is checked against every file the page, the manifest and the module graph from `src/main.js` load; then install, activate and fetch are exercised online and offline.
- **Text, icons, SEO and publishing**: every string the game draws has a glyph in the bitmap font; the icons are the sizes the manifest claims and are what `tools/make-icons.mjs` draws; the search and link-preview tags are present; and the Pages workflow publishes every precached file.

The game's modules are written for the browser. `tests/helpers.mjs` gives Node a stand-in canvas and `localStorage` so they import unchanged; nothing is drawn.

`tests/browser/run.mjs` serves the game on loopback and drives it in headless Chrome over the DevTools protocol: it boots without errors, takes taps and keys, pauses, ends a run, keeps the mute setting, installs the service worker, opens and plays with the server stopped, and picks up a deploy. It prints `SKIP` and exits 0 when it finds no browser (set `CHROME=<path>` to point it at one), which is why it is a separate command.

`.github/workflows/ci.yml` runs both on every push.

## Deploying (GitHub Pages)

`.github/workflows/pages.yml` runs the tests, copies the files the page serves (`index.html`, `manifest.webmanifest`, `sw.js`, `robots.txt`, `sitemap.xml`, `src/` and `icons/`) into `_site/`, and publishes that on every push to `main`. Switch it on once under **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Every path in the game is relative, so it works under a project site such as `https://<user>.github.io/torrondola/`. The canonical URL, the Open Graph and Twitter tags, `robots.txt` and `sitemap.xml` name `https://nishantmajhi.github.io/Games/torrondola/`; change them together if it is published anywhere else.

After deploying, open the site on a phone and choose **Add to Home Screen** or **Install**. From then on it works offline.

## How it works

**Rendering.** The game draws into a small virtual canvas, at least 180 × 300 pixels. `main.js` scales it up by the largest whole number that fits the screen and lets the virtual screen grow to fill the rest, so pixels stay square and sharp on any shape of screen.

**Rules apart from drawing.** `src/game.js` is the simulation and knows nothing about drawing; `src/render.js` reads the game's state each frame and draws it. Every tuning number is in `src/config.js`, and card strengths are in `computeMods` in `src/cards.js`.

**Offline and updates.** `sw.js` precaches every file the game loads. It answers each request from that cache and refreshes the cached copy from the network in the background (stale-while-revalidate), so a changed file reaches a player on their second visit after a deploy, with no version bump. When you add, rename or remove a file, list it in `ASSETS` in `sw.js` and bump `VERSION`: the tests fail if a file the game loads is missing from the list, or if the list names a file that does not exist.

## Project layout

```
index.html              page shell, PWA and link-preview meta tags
manifest.webmanifest    install metadata
sw.js                   service worker: precache + stale-while-revalidate
robots.txt, sitemap.xml for search engines
src/main.js             start-up, screen scaling, input, the frame loop
src/config.js           every tuning number (physics, difficulty, scoring, wind)
src/game.js             rules and simulation, no drawing
src/cards.js            blessing cards and what they change
src/nonna.js            Nonna's moods and lines
src/render.js           low-res canvas renderer: sky, tower, HUD, menus, CRT pass
src/postcard.js         the end-of-run results card and sharing it
src/sprites.js          procedural pixel art: floors, city, clouds, UI icons
src/art.js              characters and props: Nonna, pigeons, balloon, moon, card icons
src/draw.js             small shared pixel-drawing helpers
src/font.js             5x7 bitmap font
src/audio.js            WebAudio chiptune effects and a layered, looping tarantella
src/storage.js          best score, best height and mute setting in localStorage
icons/                  app icons, written by tools/make-icons.mjs
tools/make-icons.mjs    draws the app icon: node tools/make-icons.mjs
tests/                  the test suite (see Tests)
```

For debugging, the running game is `window.torrondola` in the browser console.

## Licence

Torrondola is source-available under a personal-use licence. It is not open source. You may run, study and modify it for your own personal, non-commercial use; see [LICENSE](LICENSE) for the full terms.
