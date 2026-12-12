// HUD and side panel: the timed, counted run across the top, and the map
// that fills in as you walk on the right — visited ground inked in gold,
// the rest still blank night.

import { HUD_H, PANEL, PALETTE, VIEW, formatTime } from './config.js';
import { keyOf } from './maze-gen.js';
import { drawKeyShape } from './render.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panelBox(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = 'rgba(16,27,56,0.92)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function stat(ctx, x, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '700 11px ' + FONT;
  ctx.fillText(label, x, 26);
  ctx.fillStyle = color || PALETTE.ink;
  ctx.font = '800 27px ' + FONT;
  ctx.fillText(value, x, 54);
}

export function drawHud(ctx, state) {
  panelBox(ctx, 22, 10, VIEW.width - 44, HUD_H - 8);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 21px ' + FONT;
  ctx.fillText('EMBERWICK', 42, 38);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 12px ' + FONT;
  ctx.fillText('L A B Y R I N T H', 43, 56);

  stat(ctx, 238, 'LEVEL ' + (state.levelIndex + 1) + ' · ' + state.spec.name.toUpperCase(), '', PALETTE.ink);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 20px ' + FONT;
  ctx.fillText(state.spec.name, 238, 54);

  stat(ctx, 512, 'TIME', formatTime(state.elapsed), state.elapsed > state.spec.par ? PALETTE.amber : PALETTE.ink);
  stat(ctx, 640, 'STEPS', String(state.player.steps));
  stat(ctx, 764, 'GEMS', state.gemsGot + ' / ' + state.level.gems.length, PALETTE.gem);
  stat(ctx, 884, 'BEST', state.best ? formatTime(state.best) : '--:--', PALETTE.dim);

  // Brass key slot
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '700 11px ' + FONT;
  ctx.fillText('KEY', 1006, 26);
  drawKeyShape(ctx, 1024, 44, 30, state.hasKey ? PALETTE.gold : 'rgba(157,177,221,0.35)');

  // Hearts
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '700 11px ' + FONT;
  ctx.fillText('HEARTS', 1082, 26);
  for (let i = 0; i < 3; i++) drawHeart(ctx, 1100 + i * 34, 43, 13, i < state.hearts);
}

export function drawHeart(ctx, cx, cy, r, filled) {
  ctx.save();
  ctx.fillStyle = filled ? PALETTE.heart : 'rgba(157,177,221,0.25)';
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.5, cy - r * 0.15, cx - r * 0.75, cy - r * 1.15, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx + r * 0.75, cy - r * 1.15, cx + r * 1.5, cy - r * 0.15, cx, cy + r * 0.85);
  ctx.fill();
  ctx.restore();
}

export function drawSidePanel(ctx, state, time) {
  const { x, y, w } = PANEL;
  panelBox(ctx, x, y, w, PANEL.h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 17px ' + FONT;
  ctx.fillText('Garden map', x + 18, y + 32);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 12px ' + FONT;
  const charted = [...state.level.visited].filter((k) => { const [vx, vy] = k.split(',').map(Number); return state.level.grid[vy][vx] === 0; }).length;
  const pct = Math.round((charted / state.level.openCount) * 100);
  ctx.fillText('fills in as you walk · ' + pct + '% charted', x + 18, y + 52);

  const mapBottom = drawMinimap(ctx, state, time);

  const oy = mapBottom + 34;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 13px ' + FONT;
  ctx.fillText('OBJECTIVE', x + 18, oy);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 16px ' + FONT;
  const objective = state.hasKey
    ? 'Key in hand — reach the EXIT gate!'
    : 'Find the brass KEY, then the EXIT.';
  wrapText(ctx, objective, x + 18, oy + 26, w - 36, 22);

  ctx.font = '600 13.5px ' + FONT;
  ctx.fillStyle = PALETTE.dim;
  const lines = [
    'Par time ' + formatTime(state.spec.par) + ' for three stars.',
    'Wisps cost a heart and +8s. Gems are',
    'worth the detour — if you dare.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 18, oy + 86 + i * 20));

  const ly = oy + 156;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 13px ' + FONT;
  ctx.fillText('LEGEND', x + 18, ly);
  legendRow(ctx, x + 18, ly + 24, PALETTE.exit, 'Exit gate (needs the key)');
  legendRow(ctx, x + 18, ly + 48, PALETTE.gold, 'Brass key');
  legendRow(ctx, x + 18, ly + 72, PALETTE.gem, 'Moon gem');
  legendRow(ctx, x + 18, ly + 96, PALETTE.wisp, 'Moon wisp — keep away');

  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 12.5px ' + FONT;
  ctx.fillText('WASD / arrows · click to walk', x + 18, y + PANEL.h - 42);
  ctx.fillText('P pause · R restart · M mute', x + 18, y + PANEL.h - 20);
}

function legendRow(ctx, x, y, color, text) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x + 7, y - 4, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 14px ' + FONT;
  ctx.fillText(text, x + 24, y);
}

export function drawMinimap(ctx, state, time) {
  const { grid, visited, exit, keyCell } = state.level;
  const cols = grid[0].length, rows = grid.length;
  const boxW = PANEL.w - 36, boxH = 252;
  const cell = Math.min(boxW / cols, boxH / rows);
  const ox = PANEL.x + 18 + (boxW - cell * cols) / 2;
  const oy = PANEL.y + 66 + (boxH - cell * rows) / 2;
  ctx.fillStyle = '#08102a';
  ctx.beginPath(); ctx.roundRect(ox - 6, oy - 6, cell * cols + 12, cell * rows + 12, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (!visited.has(keyOf(cx, cy))) continue; // uncharted stays blank
      ctx.fillStyle = grid[cy][cx] === 1 ? '#1d5c38' : '#e8c766';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Charted landmarks stay marked once seen.
  if (visited.has(keyOf(exit.x, exit.y)) || state.hasKey) {
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath(); ctx.arc(ox + (exit.x + 0.5) * cell, oy + (exit.y + 0.5) * cell, Math.max(4, cell * 0.55), 0, Math.PI * 2); ctx.fill();
  }
  if (!state.hasKey && visited.has(keyOf(keyCell.x, keyCell.y))) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(ox + (keyCell.x + 0.5) * cell, oy + (keyCell.y + 0.5) * cell, Math.max(3.5, cell * 0.45), 0, Math.PI * 2); ctx.fill();
  }
  for (const gem of state.level.gems) {
    if (gem.taken || !visited.has(keyOf(gem.x, gem.y))) continue;
    ctx.fillStyle = PALETTE.gem;
    ctx.fillRect(ox + (gem.x + 0.5) * cell - 2.5, oy + (gem.y + 0.5) * cell - 2.5, 5, 5);
  }
  // Keeper, pulsing so the eye finds it at a glance.
  const px = ox + state.player.x * cell, py = oy + state.player.y * cell;
  ctx.strokeStyle = 'rgba(255,140,60,' + (0.55 + 0.4 * Math.sin(time * 4)).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.8), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff8c3c';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, cell * 0.45), 0, Math.PI * 2); ctx.fill();
  return oy + cell * rows + 6;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
}
