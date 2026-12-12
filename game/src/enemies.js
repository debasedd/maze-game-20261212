// Moon wisps: patrol between far corners of their patch, and drift toward
// the keeper when the lantern light gets close. A touch costs a heart and
// eight seconds — a wrong turn into a wisp is the expensive mistake.

import { WISP } from './config.js';
import { distanceField, findPath, openCells } from './maze-gen.js';

export function makeWisps(anchors, grid, rng) {
  return anchors.map((anchor, i) => {
    const wisp = {
      x: anchor.home.x + 0.5, y: anchor.home.y + 0.5,
      home: anchor.home, path: null, pathIndex: 0,
      phase: rng() * Math.PI * 2, chase: false, repath: i * 0.37,
    };
    wisp.target = pickPatrolTarget(grid, anchor.home, rng);
    wisp.path = findPath(grid, anchor.home, wisp.target);
    wisp.pathIndex = 1;
    return wisp;
  });
}

export function pickPatrolTarget(grid, from, rng) {
  const dist = distanceField(grid, from);
  const far = openCells(grid).filter((c) => dist[c.y][c.x] >= 6 && dist[c.y][c.x] <= 14);
  if (!far.length) return { ...from };
  return far[Math.floor(rng() * far.length)];
}

// Advance one wisp. Returns true on the frame it touches the keeper.
export function updateWisp(wisp, grid, keeper, dt, rng) {
  wisp.phase += dt * 3.1;
  wisp.repath -= dt;
  const keeperCell = { x: Math.floor(keeper.x), y: Math.floor(keeper.y) };
  const wispCell = { x: Math.floor(wisp.x), y: Math.floor(wisp.y) };
  const near = Math.hypot(keeper.x - wisp.x, keeper.y - wisp.y) < 4.2;
  if (near && wisp.repath <= 0) {
    wisp.chase = true;
    wisp.path = findPath(grid, wispCell, keeperCell);
    wisp.pathIndex = 1;
    wisp.repath = 0.45;
  } else if (!near && wisp.chase) {
    wisp.chase = false;
    wisp.target = pickPatrolTarget(grid, wispCell, rng);
    wisp.path = findPath(grid, wispCell, wisp.target);
    wisp.pathIndex = 1;
  }
  if (!wisp.path || wisp.pathIndex >= wisp.path.length) {
    if (!wisp.chase) {
      wisp.target = pickPatrolTarget(grid, wispCell, rng);
      wisp.path = findPath(grid, wispCell, wisp.target);
      wisp.pathIndex = 1;
    }
  } else {
    const t = wisp.path[wisp.pathIndex];
    const dx = t.x + 0.5 - wisp.x, dy = t.y + 0.5 - wisp.y;
    const d = Math.hypot(dx, dy);
    const speed = WISP.speed * (wisp.chase ? 1.22 : 1);
    if (d < 0.08) wisp.pathIndex++;
    else { wisp.x += (dx / d) * speed * dt; wisp.y += (dy / d) * speed * dt; }
  }
  return Math.hypot(keeper.x - wisp.x, keeper.y - wisp.y) < WISP.touchDist;
}
