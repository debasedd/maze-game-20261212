// The lantern keeper: smooth movement with circle-vs-hedge collision,
// step counting, and click-to-walk path following.

import { PLAYER } from './config.js';
import { findPath } from './maze-gen.js';

export function makePlayer(start) {
  return {
    x: start.x + 0.5, y: start.y + 0.5, // position in cell units
    cellX: start.x, cellY: start.y,
    facing: 1, walkPhase: 0, moving: false,
    steps: 0, path: null, pathIndex: 0,
  };
}

export function isWall(grid, cx, cy) {
  if (cy < 0 || cy >= grid.length || cx < 0 || cx >= grid[0].length) return true;
  return grid[cy][cx] === 1;
}

// Would a circle at (x, y) overlap any hedge cell? Checked per axis so the
// keeper slides along walls instead of sticking to them.
export function circleHitsWall(grid, x, y, radius) {
  const x0 = Math.floor(x - radius), x1 = Math.floor(x + radius);
  const y0 = Math.floor(y - radius), y1 = Math.floor(y + radius);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!isWall(grid, cx, cy)) continue;
      const nearX = Math.max(cx, Math.min(x, cx + 1));
      const nearY = Math.max(cy, Math.min(y, cy + 1));
      const dx = x - nearX, dy = y - nearY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

export function movePlayer(player, grid, dirX, dirY, dt) {
  const len = Math.hypot(dirX, dirY);
  player.moving = len > 0.01;
  if (!player.moving) return false;
  const vx = (dirX / len) * PLAYER.speed * dt;
  const vy = (dirY / len) * PLAYER.speed * dt;
  if (!circleHitsWall(grid, player.x + vx, player.y, PLAYER.radius)) player.x += vx;
  if (!circleHitsWall(grid, player.x, player.y + vy, PLAYER.radius)) player.y += vy;
  if (Math.abs(dirX) > 0.1) player.facing = dirX > 0 ? 1 : -1;
  player.walkPhase += dt * 11;
  return trackCell(player);
}

// Steps are counted in whole cells crossed — the counted half of the run.
export function trackCell(player) {
  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  if (cx === player.cellX && cy === player.cellY) return false;
  player.cellX = cx;
  player.cellY = cy;
  player.steps++;
  return true;
}

// Mouse play: click a path cell and the keeper walks the shortest route.
export function setWalkTarget(player, grid, cell) {
  const from = { x: Math.floor(player.x), y: Math.floor(player.y) };
  const path = findPath(grid, from, cell);
  if (!path || path.length < 2) { player.path = null; return false; }
  player.path = path;
  player.pathIndex = 1;
  return true;
}

export function followWalkPath(player, grid, dt) {
  if (!player.path) return false;
  const target = player.path[player.pathIndex];
  if (!target) { player.path = null; return false; }
  const dx = target.x + 0.5 - player.x;
  const dy = target.y + 0.5 - player.y;
  if (Math.hypot(dx, dy) < 0.09) {
    player.pathIndex++;
    if (player.pathIndex >= player.path.length) player.path = null;
    return false;
  }
  return movePlayer(player, grid, dx, dy, dt);
}
