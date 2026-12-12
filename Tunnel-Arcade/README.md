# Tunnel Arcade

An endless 3D tunnel flyer that runs in the browser. You steer a small spaceship
through a twisting tunnel, slip through the gaps in doors, dodge bars and, in Mine
Mode, weave around drifting mines. The game speeds up the longer you survive.

It is rendered with hand-written WebGL 2 (no 3D library), synthesises all of its
sound with WebAudio, draws every texture on a canvas at start-up, and is an
installable Progressive Web App that plays offline once loaded. It was inspired by
the mobile game *Tunnel Trouble 3D*.

**Play it:** <https://nishantmajhi.github.io/Games/Tunnel-Arcade/>
(deployed by the workflow below once it has run on `main`).

## What the game does

- **Two modes**, *Classic* (doors and bars) and *Mine Mode* (adds clusters of
  drifting mines). The best score is kept per mode in `localStorage`.
- **Obstacles** unlock as the run gets harder: doors with triangle, half, slot,
  cross, circle, two-circle, spoke and core openings; full, half, Y, twin, plus and
  chord bars; and, later on, spinning versions of both.
- **Pace** starts at 16 units/s and rises at a constant rate to a cap of 72 after
  about three and a half minutes. Gaps between obstacles shrink as it does.
- **Slow-motion pickups.** Once the run has real pace (about a minute in), a
  glowing hourglass appears every five to eight obstacles. Flying through it eases
  the world to 45% speed for a few seconds and back (your steering stays at full
  speed) and adds 25 points. A pickup is only placed on a line that is safe to fly
  straight through the next obstacle, allowing for spinning doors, drifting mines
  and the tunnel's roll.
- **Four tunnel styles** (Reactor, Laboratory, Bunker, Catacomb) take turns every
  900 units, with the fog and lighting fading between them.
- **A curving, rolling tunnel.** The bend is a vertex-shader effect, so collisions
  are still computed in a straight tunnel.
- **Phones** are asked to turn to landscape (a run pauses while the phone is
  upright, and "Play in portrait anyway" dismisses the prompt). Starting a run
  goes fullscreen and locks to landscape where the browser allows it.
- **Adaptive resolution:** the render scale steps down when the game cannot hold
  about 45 fps.
- **Updates:** a new build installs in the background and shows "Update installed
  - tap to reload".

## Controls

| Action | Touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Steer | Drag anywhere (floating joystick) | Arrow keys / WASD | Left stick / D-pad |
| Start / retry | Tap a mode / Retry | Enter or Space | A |
| Pause / resume | Pause button (top left) | Esc or P / Enter or Space | Start / A |

Enter and Space are shortcuts only while no button has focus; on a focused button
they press that button, as everywhere else on the web.

**Settings** holds Sound, Music, Invert Y, Tilt steering, Sensitivity (50-150%)
and, where the browser offers it, Install App. **Tilt steering** appears only on
touch devices with an orientation sensor: tilt toward where you want to go, like a
ball on a tray. The way you hold the phone when a run starts or resumes counts as
straight ahead. iOS asks for motion-sensor permission the first time.

## Requirements

- Node.js 20.19+ or 22.12+ (what Vite 8 needs) and npm.
- To play: a browser with WebGL 2. The service worker and the install prompt need
  HTTPS or `localhost`.

## Install, run and test

```bash
npm install
npm run dev       # dev server with hot reload; the service worker is not registered
npm test          # node --test: 73 unit tests, no browser needed
npm run build     # production build in dist/, including the generated sw.js
npm run preview   # serve dist/ locally, e.g. to try offline play or installing
npm run icons     # redraw the icons and favicons in public/ (needs sharp)
```

The build uses a relative base path, so `dist/` works from any folder or sub-path.

Two URL flags help when testing: `?god` makes the ship invincible (scores are not
saved as records), and `?debug` exposes the running game as `window.game`.

### Deploying

The game is a folder of the Games repository. Its CI (`../.github/workflows/ci.yml`)
runs the tests and the build on every push and pull request, and its Pages
workflow (`../.github/workflows/pages.yml`) publishes `dist/` at the address above
on every push to `main`.

## How it works

- **Simulation in a straight tunnel.** The ship moves in the tunnel's
  cross-section and obstacles sit at distances along it. Collisions are 2D tests
  (a circle inside a polygonal hole, a circle against a capsule-shaped bar) with
  swept checks along the tunnel, so a slow frame cannot skip a thin door.
- **The curve is only drawn.** Every vertex shader shifts geometry sideways by
  `bend * depth²` in view space, and the tunnel slowly rolls around its axis, so it
  looks like it snakes and spirals while the physics stays straight.
- **Recycled tunnel.** Seventeen 16-unit segments are reused as you fly, each
  taking the style of the stretch it now represents.
- **Rendering** is a small engine in `src/gl/`: the scene graph is walked once per
  frame, solid surfaces are drawn with a physically based shader (two point
  lights, sky/ground ambient, analytic reflections), then additive glows and
  particles far to near. Colours are ACES tone mapped and fogged in the shader.
- **Offline.** At build time `scripts/service-worker.mjs` turns `src/sw.js` into
  `dist/sw.js` with a precache list of every built file and a cache name hashed
  from their contents, so any change to the build ships as a new version.
- **Storage.** Settings and best scores live in `localStorage` under
  `tunnel-arcade.`; values saved under the game's earlier name are still read.

## Project layout

```
index.html                 HUD, menus and overlays
public/                    manifest, icons, favicons, robots.txt, sitemap.xml
scripts/icons.mjs          draws the icon artwork as SVG and renders every PNG/ICO from it
scripts/service-worker.mjs builds dist/sw.js (used by vite.config.js)
src/main.js                start-up, button wiring, orientation and visibility handling
src/game.js                state machine, camera, difficulty and scoring
src/config.js              tuning constants and the speed / difficulty curves
src/logic/                 pure, unit-tested decisions: collision, obstacle patterns,
                           pickup placement, steering, slow motion, tilt, keyboard
src/gl/                    the WebGL 2 renderer, shaders, scene graph, meshes, maths
src/world/                 tunnel, styles, obstacles, ship, bend, explosion, textures
src/ui/                    DOM UI and the LED dot-matrix renderer
src/input.js, src/tilt.js  keyboard, joystick, gamepad and tilt input
src/audio.js               synthesised sound effects and music
src/pwa.js, src/sw.js      service-worker registration and its template
src/storage.js             settings and best scores
test/                      node:test suites
```

## License

Tunnel Arcade is source-available under a personal-use licence, not open source.
You may use, study and modify it for your own non-commercial use; see
[LICENSE](LICENSE) for the terms. The bundled Orbitron font
(`@fontsource/orbitron`) is under the SIL Open Font License 1.1.
