// Emberwick Labyrinth — tuning constants and the level ladder.
// One job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 800 };
export const HUD_H = 66;
export const MAZE_BOX = { x: 22, y: 84, w: 884, h: 692 };
export const PANEL = { x: 926, y: 84, w: 332, h: 692 };

export const PALETTE = {
  night: '#0a1226',
  nightDeep: '#060b1a',
  panel: '#101b38',
  panelEdge: '#2b3f74',
  hedge: '#14532d',
  hedgeLit: '#1f7a44',
  hedgeTop: '#2fae5f',
  path: '#24335e',
  pathLit: '#33477e',
  stone: '#46598f',
  ink: '#eef3ff',
  dim: '#9db1dd',
  gold: '#ffd34d',
  amber: '#ff9f2e',
  gem: '#4de8ff',
  exit: '#5cff9d',
  wisp: '#c084fc',
  danger: '#ff5d73',
  heart: '#ff6b8a',
};

// Each garden is bigger, braided looser (more route choice), and patrolled harder.
export const LEVELS = [
  { name: 'First Hedge', cols: 17, rows: 13, braid: 0.10, wisps: 1, gems: 5, par: 55 },
  { name: 'Firefly Rows', cols: 21, rows: 15, braid: 0.14, wisps: 2, gems: 7, par: 85 },
  { name: 'The Sunken Court', cols: 25, rows: 17, braid: 0.18, wisps: 3, gems: 9, par: 120 },
  { name: 'Emberwick Heart', cols: 29, rows: 19, braid: 0.22, wisps: 4, gems: 11, par: 160 },
];

export const PLAYER = { speed: 4.6, radius: 0.30 }; // cells per second, radius in cells
export const WISP = { speed: 1.55, radius: 0.34, touchDist: 0.55 };
export const START_HEARTS = 3;
export const WISP_TIME_PENALTY = 8; // seconds added when a wisp catches you

export function levelSpec(index) {
  if (index < LEVELS.length) return LEVELS[index];
  const extra = index - LEVELS.length + 1;
  const last = LEVELS[LEVELS.length - 1];
  return {
    name: 'Beyond the Heart ' + extra,
    cols: last.cols + extra * 2,
    rows: last.rows + extra * 2,
    braid: Math.min(0.3, last.braid + extra * 0.02),
    wisps: last.wisps + extra,
    gems: last.gems + extra * 2,
    par: last.par + extra * 45,
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// Stars reward a fast, clean run: par time, then par + half, then finishing at all.
export function starRating(seconds, par, heartsLeft) {
  if (seconds <= par && heartsLeft >= 2) return 3;
  if (seconds <= par * 1.6) return 2;
  return 1;
}
