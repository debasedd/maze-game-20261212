// Canvas rendering: moonlit hedge garden, lantern light, fog of the
// unvisited, the exit beacon, wisps, gems, the brass key, and the keeper.

import { MAZE_BOX, PALETTE } from './config.js';
import { keyOf } from './maze-gen.js';

export function mazeGeometry(cols, rows) {
  const cell = Math.min(MAZE_BOX.w / cols, MAZE_BOX.h / rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * rows) / 2,
  };
}

// Deterministic per-cell speckle so hedges look grown, not tiled.
function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, width, height, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0d1838');
  grad.addColorStop(0.55, PALETTE.night);
  grad.addColorStop(1, PALETTE.nightDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 7, 1) * width;
    const y = hash2(i, 13, 2) * height * 0.5;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.fillStyle = 'rgba(220,232,255,' + (0.5 * tw).toFixed(3) + ')';
    ctx.fillRect(x, y, 2, 2);
  }
}

export function drawMaze(ctx, state, time) {
  const { grid, visited } = state.level;
  const geo = mazeGeometry(grid[0].length, grid.length);
  const { cell, ox, oy } = geo;
  state.geo = geo;

  ctx.save();
  roundRect(ctx, ox - 10, oy - 10, cell * grid[0].length + 20, cell * grid.length + 20, 16);
  ctx.fillStyle = '#0b1531';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();

  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      const seen = visited.has(keyOf(x, y));
      if (grid[y][x] === 0) {
        ctx.fillStyle = seen ? PALETTE.pathLit : PALETTE.path;
        ctx.fillRect(px, py, cell + 1, cell + 1);
        ctx.strokeStyle = 'rgba(140,165,225,0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3);
        if (seen) { // breadcrumb of walked stone
          ctx.fillStyle = 'rgba(255,211,77,0.20)';
          ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, cell * 0.07, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const nearSeen = seen
          || visited.has(keyOf(x + 1, y)) || visited.has(keyOf(x - 1, y))
          || visited.has(keyOf(x, y + 1)) || visited.has(keyOf(x, y - 1));
        ctx.fillStyle = nearSeen ? PALETTE.hedge : '#17452e';
        ctx.fillRect(px, py, cell + 1, cell + 1);
        if (!nearSeen) {
          ctx.fillStyle = 'rgba(47,174,95,0.35)';
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(px + hash2(x, y, i * 5 + 1) * cell, py + hash2(x, y, i * 5 + 2) * cell, cell * 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (nearSeen) {
          ctx.fillStyle = PALETTE.hedgeLit;
          roundRect(ctx, px + 1, py + 1, cell - 2, cell - 2, cell * 0.22);
          ctx.fill();
          for (let i = 0; i < 5; i++) {
            const lx = px + hash2(x, y, i * 3 + 1) * cell;
            const ly = py + hash2(x, y, i * 3 + 2) * cell;
            ctx.fillStyle = i % 3 === 0 ? PALETTE.hedgeTop : '#27a35a';
            ctx.beginPath(); ctx.arc(lx, ly, cell * (0.09 + hash2(x, y, i) * 0.08), 0, Math.PI * 2); ctx.fill();
          }
          if (hash2(x, y, 99) > 0.93) { // ember blossom in the hedge
            ctx.fillStyle = PALETTE.amber;
            ctx.beginPath(); ctx.arc(px + cell * 0.5, py + cell * 0.34, cell * 0.08, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
  }

  drawExitGate(ctx, state, geo, time);
  if (!state.hasKey) drawKey(ctx, state.level.keyCell, geo, time);
  for (const gem of state.level.gems) if (!gem.taken) drawGem(ctx, gem, geo, time);
  for (const wisp of state.wisps) drawWisp(ctx, wisp, geo, time);
  drawKeeper(ctx, state, geo, time);
  drawLanternLight(ctx, state, geo);
  drawFireflies(ctx, state, geo, time);
  ctx.restore();
  return geo;
}

function drawExitGate(ctx, state, geo, time) {
  const { cell, ox, oy } = geo;
  const ex = state.level.exit;
  const cx = ox + (ex.x + 0.5) * cell, cy = oy + (ex.y + 0.5) * cell;
  const open = state.hasKey;
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
  // Beacon: a column of light so the way out is findable across the garden.
  const beam = ctx.createLinearGradient(0, cy - cell * 3.4, 0, cy);
  beam.addColorStop(0, 'rgba(92,255,157,0)');
  beam.addColorStop(1, 'rgba(92,255,157,' + (open ? 0.42 * pulse : 0.16) + ')');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.34, cy - cell * 3.4, cell * 0.68, cell * 3.4);
  ctx.save();
  ctx.shadowColor = open ? PALETTE.exit : PALETTE.gold;
  ctx.shadowBlur = 22 * pulse;
  ctx.strokeStyle = open ? PALETTE.exit : PALETTE.gold;
  ctx.lineWidth = Math.max(3, cell * 0.13);
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.18, cell * 0.40, Math.PI, 0);
  ctx.lineTo(cx + cell * 0.40, cy + cell * 0.46);
  ctx.moveTo(cx - cell * 0.40, cy + cell * 0.46);
  ctx.lineTo(cx - cell * 0.40, cy + cell * 0.18);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = open ? 'rgba(92,255,157,0.30)' : 'rgba(255,211,77,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy + cell * 0.1, cell * 0.34, 0, Math.PI * 2); ctx.fill();
  if (!open) { // padlock until the brass key is carried
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, cx - cell * 0.17, cy - cell * 0.02, cell * 0.34, cell * 0.30, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy - cell * 0.02, cell * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5a3d00';
    ctx.beginPath(); ctx.arc(cx, cy + cell * 0.13, cell * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = open ? PALETTE.exit : PALETTE.gold;
  ctx.font = '700 ' + Math.max(11, cell * 0.34) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy - cell * 0.58);
}

export function drawKeyShape(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.beginPath(); ctx.arc(cx - s * 0.34, cy, s * 0.30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.08, cy);
  ctx.lineTo(cx + s * 0.62, cy);
  ctx.stroke();
  ctx.fillRect(cx + s * 0.34, cy, s * 0.13, s * 0.30);
  ctx.fillRect(cx + s * 0.56, cy, s * 0.13, s * 0.38);
  ctx.restore();
}

function drawKey(ctx, cellPos, geo, time) {
  const { cell, ox, oy } = geo;
  const cx = ox + (cellPos.x + 0.5) * cell;
  const cy = oy + (cellPos.y + 0.5) * cell + Math.sin(time * 2.6) * cell * 0.07;
  ctx.save();
  ctx.shadowColor = PALETTE.gold;
  ctx.shadowBlur = 18;
  drawKeyShape(ctx, cx, cy, cell * 0.85, PALETTE.gold);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,211,77,0.9)';
  ctx.font = '700 ' + Math.max(10, cell * 0.3) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KEY', cx, cy + cell * 0.72);
}

function drawGem(ctx, gem, geo, time) {
  const { cell, ox, oy } = geo;
  const cx = ox + (gem.x + 0.5) * cell;
  const cy = oy + (gem.y + 0.5) * cell + Math.sin(time * 2.2 + gem.x) * cell * 0.05;
  const r = cell * 0.26;
  ctx.save();
  ctx.shadowColor = PALETTE.gem;
  ctx.shadowBlur = 13;
  ctx.fillStyle = PALETTE.gem;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.34, cy - r * 0.1); ctx.lineTo(cx - r * 0.34, cy - r * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawWisp(ctx, wisp, geo, time) {
  const { cell, ox, oy } = geo;
  const cx = ox + wisp.x * cell;
  const cy = oy + wisp.y * cell + Math.sin(wisp.phase) * cell * 0.09;
  const r = cell * 0.34;
  ctx.save();
  ctx.shadowColor = wisp.chase ? PALETTE.danger : PALETTE.wisp;
  ctx.shadowBlur = 20;
  const body = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.15, cx, cy, r * 1.25);
  body.addColorStop(0, wisp.chase ? '#ffd3dc' : '#ecd9ff');
  body.addColorStop(0.55, wisp.chase ? PALETTE.danger : PALETTE.wisp);
  body.addColorStop(1, 'rgba(120,60,200,0.05)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 2.05);
  for (let i = 0; i <= 4; i++) {
    const fx = cx + r - (i / 4) * r * 2;
    const fy = cy + r * (0.95 + 0.28 * Math.sin(time * 9 + i * 1.9 + wisp.phase));
    ctx.lineTo(fx, fy);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#1c0b33';
  const look = wisp.chase ? 0.10 : 0.04;
  ctx.beginPath(); ctx.arc(cx - r * 0.34 + r * look, cy - r * 0.12, r * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.34 + r * look, cy - r * 0.12, r * 0.15, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, state, geo, time) {
  const { cell, ox, oy } = geo;
  const p = state.player;
  const cx = ox + p.x * cell;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * cell * 0.07 : Math.sin(time * 2) * cell * 0.02;
  const cy = oy + p.y * cell - bob;
  const r = cell * 0.34;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, oy + p.y * cell + r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#e8572a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.15);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.8, cy + r * 1.0);
  ctx.quadraticCurveTo(cx, cy + r * 0.72, cx - r * 0.8, cy + r * 1.0);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.15);
  ctx.fill();
  ctx.fillStyle = '#c23e18';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.62, r * 0.62, Math.PI, 0); ctx.fill();
  // Face in the hood
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.52, r * 0.44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33231a';
  ctx.beginPath(); ctx.arc(cx - r * 0.16 + p.facing * r * 0.06, cy - r * 0.56, r * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r * 0.16 + p.facing * r * 0.06, cy - r * 0.56, r * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33231a';
  ctx.lineWidth = Math.max(1.4, r * 0.06);
  ctx.beginPath(); ctx.arc(cx + p.facing * r * 0.05, cy - r * 0.38, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Lantern held out front
  const lx = cx + p.facing * r * 1.05;
  const ly = cy + r * 0.28 + Math.sin(time * 3.4) * r * 0.06;
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.beginPath(); ctx.moveTo(cx + p.facing * r * 0.55, cy + r * 0.1); ctx.lineTo(lx, ly - r * 0.34); ctx.stroke();
  ctx.save();
  ctx.shadowColor = PALETTE.amber;
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffca6a';
  roundRect(ctx, lx - r * 0.26, ly - r * 0.34, r * 0.52, r * 0.68, r * 0.14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = Math.max(1.6, r * 0.08);
  roundRect(ctx, lx - r * 0.26, ly - r * 0.34, r * 0.52, r * 0.68, r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.15, 0, Math.PI * 2); ctx.fill();
}

function drawLanternLight(ctx, state, geo) {
  const { cell, ox, oy } = geo;
  const cx = ox + state.player.x * cell, cy = oy + state.player.y * cell;
  const radius = cell * 4.6;
  const glow = ctx.createRadialGradient(cx, cy, cell * 0.4, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255,190,90,0.20)');
  glow.addColorStop(0.55, 'rgba(255,170,70,0.07)');
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  // The unvisited garden sleeps darker; walked ground stays lit on the map.
  const dark = ctx.createRadialGradient(cx, cy, cell * 2.2, cx, cy, cell * 9);
  dark.addColorStop(0, 'rgba(4,8,24,0)');
  dark.addColorStop(1, 'rgba(4,8,24,0.34)');
  ctx.fillStyle = dark;
  ctx.fillRect(ox, oy, cell * state.level.grid[0].length, cell * state.level.grid.length);
}

function drawFireflies(ctx, state, geo, time) {
  const { cell, ox, oy } = geo;
  for (let i = 0; i < 26; i++) {
    const fx = ox + ((hash2(i, 3, 5) * state.level.grid[0].length
      + Math.sin(time * 0.35 + i * 2.1) * 0.8) * cell);
    const fy = oy + ((hash2(i, 9, 6) * state.level.grid.length
      + Math.cos(time * 0.28 + i * 1.3) * 0.8) * cell);
    const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.4 + i * 2.7));
    ctx.fillStyle = 'rgba(190,255,150,' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 2.1, 0, Math.PI * 2); ctx.fill();
  }
}
