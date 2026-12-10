// The games the page shows, with where each is played and where its source
// lives. Each game is its own repository published as a GitHub Pages project
// site on the same domain as this showcase, so its demo URL is the repository
// name as a path. Pages paths are case-sensitive, and the Vite builds bake the
// base path in, so the spelling here has to match the repository exactly.

import { ORIGIN } from './html.mjs';

const OWNER = 'nishantmajhi';

function game(id, repo, name) {
  return { id, repo, name, demo: `${ORIGIN}${repo}/`, source: `https://github.com/${OWNER}/${repo}` };
}

export const GAMES = [
  game('hostile-horizon', 'Hostile-Horizon', 'Hostile Horizon'),
  game('tunnel-arcade', 'Tunnel-Arcade', 'Tunnel Arcade'),
  game('torrondola', 'torrondola', 'Torrondola'),
];
