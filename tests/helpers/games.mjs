// The games the page shows, with where each is played and where its source
// lives. Since 2026-12-12 each game is a folder of the Games repository,
// published under the page's own address, and the page links to it by a
// relative path. Pages paths are case-sensitive, and the Hostile Horizon build
// bakes its base path in, so the folder names here have to match exactly.

import { SITE } from './html.mjs';

const OWNER = 'nishantmajhi';

function game(id, folder, name) {
  return {
    id,
    folder,
    name,
    demo: `${folder}/`, // the href on the page
    url: `${SITE}${folder}/`, // where that lands
    source: `https://github.com/${OWNER}/Games/tree/main/${folder}`,
  };
}

export const GAMES = [
  game('hostile-horizon', 'Hostile-Horizon', 'Hostile Horizon'),
  game('tunnel-arcade', 'Tunnel-Arcade', 'Tunnel Arcade'),
  game('torrondola', 'torrondola', 'Torrondola'),
];
