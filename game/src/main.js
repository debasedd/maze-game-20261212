// Emberwick Labyrinth — game state machine and main loop.
// Title -> play -> level complete -> next garden; wisps, hearts, the brass
// key, the locked exit gate, and a run that is timed and counted throughout.

import { START_HEARTS, VIEW, WISP_TIME_PENALTY, formatTime, levelSpec, starRating } from './config.js';
import { buildLevel, keyOf, makeRng, openCells } from './maze-gen.js';
import { followWalkPath, makePlayer, movePlayer, setWalkTarget } from './player.js';
import { makeWisps, updateWisp } from './enemies.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { drawBackdrop, drawMaze } from './render.js';
import { drawHeart, drawHud, drawSidePanel } from './hud.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');

const state = {
  screen: 'title', // title | play | pause | complete | over | win
  levelIndex: 0,
  spec: levelSpec(0),
  level: null,
  player: null,
  wisps: [],
  elapsed: 0,
  hearts: START_HEARTS,
  hasKey: false,
  gemsGot: 0,
  best: null,
  message: '',
  messageUntil: 0,
  invulnerableUntil: 0,
  result: null,
  geo: null,
  totalGems: 0,
  totalSteps: 0,
};

function startLevel(index) {
  state.levelIndex = index;
  state.spec = levelSpec(index);
  const built = buildLevel(state.spec, baseSeed + index * 101);
  built.visited = new Set();
  built.openCount = openCells(built.grid).length;
  state.level = built;
  state.player = makePlayer(built.start);
  state.wisps = makeWisps(built.wisps, built.grid, makeRng(baseSeed + index * 31 + 7));
  state.elapsed = 0;
  state.hearts = START_HEARTS;
  state.hasKey = false;
  state.gemsGot = 0;
  state.invulnerableUntil = 0;
  revealAround(state.player.cellX, state.player.cellY);
  announce('Level ' + (index + 1) + ': ' + state.spec.name + '. Find the brass key, then the exit gate.');
}

// The map fills as you go: walking inks your cell and the hedges beside it.
function revealAround(cx, cy) {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++)
      if (state.level.grid[cy + dy] && state.level.grid[cy + dy][cx + dx] !== undefined)
        state.level.visited.add(keyOf(cx + dx, cy + dy));
}

function announce(text) {
  if (status) status.textContent = text;
}

function flash(text, seconds) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + (seconds || 2.2);
}

function beginPlay() {
  audio.unlock();
  if (state.screen === 'title' || state.screen === 'over' || state.screen === 'win') {
    state.totalGems = 0;
    state.totalSteps = 0;
    startLevel(state.screen === 'title' ? state.levelIndex : 0);
  }
  state.screen = 'play';
}

function completeLevel() {
  const stars = starRating(state.elapsed, state.spec.par, state.hearts);
  state.result = {
    time: state.elapsed, steps: state.player.steps, gems: state.gemsGot,
    gemsTotal: state.level.gems.length, stars, hearts: state.hearts,
  };
  if (!state.best || state.elapsed < state.best) state.best = state.elapsed;
  state.totalGems += state.gemsGot;
  state.totalSteps += state.player.steps;
  state.screen = state.levelIndex >= 3 ? 'win' : 'complete';
  audio.complete();
  announce('Level complete in ' + formatTime(state.elapsed) + ' with ' + state.player.steps + ' steps.');
}

function hurtByWisp(now) {
  if (now < state.invulnerableUntil) return;
  state.hearts--;
  state.elapsed += WISP_TIME_PENALTY;
  state.invulnerableUntil = now + 2;
  audio.wispHit();
  if (state.hearts <= 0) {
    state.screen = 'over';
    audio.gameOver();
    announce('The wisps dimmed your lantern. Game over.');
    return;
  }
  flash('A wisp caught you! -1 heart, +' + WISP_TIME_PENALTY + 's');
  // Back to the garden gate, key and gems kept — costly, not run-ending.
  const start = state.level.start;
  state.player.x = start.x + 0.5;
  state.player.y = start.y + 0.5;
  state.player.cellX = start.x;
  state.player.cellY = start.y;
  state.player.path = null;
}

function checkPickups(now) {
  const { cellX, cellY } = state.player;
  const level = state.level;
  if (!state.hasKey && cellX === level.keyCell.x && cellY === level.keyCell.y) {
    state.hasKey = true;
    audio.key();
    flash('Brass key found! The EXIT gate is open.');
    announce('Brass key found. Reach the exit gate.');
  }
  for (const gem of level.gems) {
    if (!gem.taken && gem.x === cellX && gem.y === cellY) {
      gem.taken = true;
      state.gemsGot++;
      audio.gem();
      flash('Moon gem ' + state.gemsGot + ' of ' + level.gems.length);
    }
  }
  if (cellX === level.exit.x && cellY === level.exit.y) {
    if (state.hasKey) completeLevel();
    else if (now - (state.lockedAt || 0) > 1.6) {
      state.lockedAt = now;
      audio.gateLocked();
      flash('Locked! The gate needs the brass key.');
    }
  }
}

const input = makeInput(canvas, {
  onPause() {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
  },
  onRestart() {
    if (state.screen === 'play' || state.screen === 'pause' || state.screen === 'over') {
      startLevel(state.levelIndex);
      state.screen = 'play';
    }
  },
  onMute() { flash(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.2); },
  onConfirm() {
    if (state.screen === 'complete') { startLevel(state.levelIndex + 1); state.screen = 'play'; }
    else if (state.screen !== 'play' && state.screen !== 'pause') beginPlay();
  },
  onAnyKey() { audio.unlock(); },
  onTap(x, y) {
    audio.unlock();
    if (state.screen === 'title' || state.screen === 'over' || state.screen === 'win') { beginPlay(); return; }
    if (state.screen === 'complete') { startLevel(state.levelIndex + 1); state.screen = 'play'; return; }
    if (state.screen !== 'play' || !state.geo) return;
    const cell = {
      x: Math.floor((x - state.geo.ox) / state.geo.cell),
      y: Math.floor((y - state.geo.oy) / state.geo.cell),
    };
    const grid = state.level.grid;
    if (grid[cell.y] && grid[cell.y][cell.x] === 0) setWalkTarget(state.player, grid, cell);
  },
});

function update(dt, now) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  const dir = input.direction();
  let stepped = false;
  if (dir.x || dir.y) {
    state.player.path = null;
    stepped = movePlayer(state.player, state.level.grid, dir.x, dir.y, dt);
  } else {
    stepped = followWalkPath(state.player, state.level.grid, dt);
  }
  if (stepped) {
    revealAround(state.player.cellX, state.player.cellY);
    if (state.player.steps % 2 === 0) audio.step();
  }
  const rng = makeRng(Math.floor(now * 60) + state.levelIndex);
  for (const wisp of state.wisps) {
    if (updateWisp(wisp, state.level.grid, state.player, dt, rng)) hurtByWisp(now);
    if (state.screen !== 'play') return;
  }
  checkPickups(now);
}

// ---- Screens drawn over the living garden ----

function overlayPanel(w, h) {
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(4,8,24,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(13,23,52,0.97)';
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(time) {
  const p = overlayPanel(760, 520);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('EMBERWICK', cx, p.y + 104);
  ctx.fillStyle = '#eef3ff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('L A B Y R I N T H', cx, p.y + 146);
  ctx.fillStyle = '#9db1dd';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('A moonlit hedge maze. One lantern, one brass key, one way out.', cx, p.y + 190);
  const rows = [
    ['Find the brass KEY', 'it unlocks the glowing EXIT gate'],
    ['Chart the garden', 'your map fills in as you walk'],
    ['Beat the clock', 'every run is timed and step-counted'],
    ['Dodge the moon wisps', 'a touch costs a heart and +8 seconds'],
  ];
  rows.forEach(([head, tail], i) => {
    const y = p.y + 244 + i * 44;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(head, cx - 14, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dbe6ff';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('— ' + tail, cx + 6, y);
  });
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(92,255,157,' + pulse.toFixed(3) + ')';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to enter the garden', cx, p.y + 452);
  ctx.fillStyle = '#9db1dd';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrow keys to walk · click a corridor to path-walk · P pause · R restart · M mute', cx, p.y + 486);
}

function drawStars(cx, y, stars) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 84;
    ctx.save();
    ctx.fillStyle = i < stars ? '#ffd34d' : 'rgba(157,177,221,0.28)';
    if (i < stars) { ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 18; }
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 34 : 15;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawComplete(time) {
  const r = state.result;
  const p = overlayPanel(680, 500);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5cff9d';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(state.screen === 'win' ? 'YOU ESCAPED EMBERWICK!' : 'LEVEL COMPLETE!', cx, p.y + 78);
  ctx.fillStyle = '#9db1dd';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Level ' + (state.levelIndex + 1) + ' · ' + state.spec.name, cx, p.y + 110);
  drawStars(cx, p.y + 172, r.stars);
  const stats = [
    ['TIME', formatTime(r.time) + '  (par ' + formatTime(state.spec.par) + ')'],
    ['STEPS', String(r.steps)],
    ['MOON GEMS', r.gems + ' / ' + r.gemsTotal],
    ['HEARTS LEFT', String(r.hearts)],
  ];
  stats.forEach(([label, value], i) => {
    const y = p.y + 252 + i * 42;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9db1dd';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(label, cx - 18, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef3ff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(value, cx + 18, y);
  });
  for (let i = 0; i < r.hearts; i++) drawHeart(ctx, cx + 150 + i * 30, p.y + 252 + 3 * 42 - 8, 11, true);
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(92,255,157,' + pulse.toFixed(3) + ')';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(state.screen === 'win' ? 'Press ENTER to walk the gardens again' : 'Press ENTER for the next, larger garden', cx, p.y + 462);
}

function drawOver() {
  const p = overlayPanel(640, 380);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText('THE LANTERN WENT OUT', cx, p.y + 92);
  ctx.fillStyle = '#dbe6ff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('The moon wisps caught you three times in ' + state.spec.name + '.', cx, p.y + 140);
  ctx.fillText('Time ' + formatTime(state.elapsed) + ' · Steps ' + state.player.steps + ' · Gems ' + state.gemsGot, cx, p.y + 182);
  ctx.fillStyle = '#5cff9d';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to relight and retry', cx, p.y + 262);
}

function drawPause() {
  const p = overlayPanel(460, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef3ff';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, p.y + 96);
  ctx.fillStyle = '#9db1dd';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('P to resume · R to restart the garden', VIEW.width / 2, p.y + 150);
}

function draw(now) {
  drawBackdrop(ctx, VIEW.width, VIEW.height, now);
  drawMaze(ctx, state, now);
  drawHud(ctx, state);
  drawSidePanel(ctx, state, now);
  if (state.message && now < state.messageUntil && state.screen === 'play') {
    ctx.font = '800 21px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 44;
    const x = 22 + (884 - w) / 2;
    ctx.beginPath(); ctx.roundRect(x, 96, w, 42, 21);
    ctx.fillStyle = 'rgba(10,18,42,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, x + w / 2, 124);
  }
  if (state.screen === 'title') drawTitle(now);
  else if (state.screen === 'complete' || state.screen === 'win') drawComplete(now);
  else if (state.screen === 'over') drawOver();
  else if (state.screen === 'pause') drawPause();
}

// ---- Deterministic screenshot staging (?shot=<name>&seed=1) ----
// Stages a real mid-run state through the same code paths as play, so the
// screenshots are honest renders of the game itself.
function stageShot(name) {
  if (name === 'title') {
    startLevel(1);
    walkSolution(0.55);
    state.screen = 'title';
  } else if (name === 'cover') {
    startLevel(1);
    walkSolution(0.62);
    state.hasKey = true;
    state.elapsed = 47;
    state.best = 72;
    state.screen = 'play';
    flash('Brass key found! The EXIT gate is open.', 9999);
  } else if (name === 'key') {
    startLevel(2);
    walkTo(state.level.keyCell);
    state.elapsed = 63;
    state.best = 108;
    state.screen = 'play';
    flash('The brass key — grab it, then run for the gate!', 9999);
  } else if (name === 'complete') {
    startLevel(0);
    walkSolution(1);
    state.hasKey = true;
    state.elapsed = 41;
    state.gemsGot = Math.min(4, state.level.gems.length);
    state.level.gems.forEach((g, i) => { g.taken = i < state.gemsGot; });
    completeLevel();
  }
}

function walkSolution(fraction) {
  const path = state.level.solution;
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= upto && i < path.length; i++) {
    revealAround(path[i].x, path[i].y);
    if (i % 6 === 0) revealAround(path[i].x, path[i].y);
  }
  const here = path[Math.min(upto, path.length - 1)];
  state.player.x = here.x + 0.5;
  state.player.y = here.y + 0.5;
  state.player.cellX = here.x;
  state.player.cellY = here.y;
  state.player.steps = upto;
  state.player.facing = 1;
  // A couple of gems already gathered along the way.
  let got = 0;
  for (const gem of state.level.gems) {
    if (got >= 3) break;
    if (state.level.visited.has(keyOf(gem.x, gem.y))) { gem.taken = true; got++; }
  }
  state.gemsGot = got;
  // Park the first wisp two corridors away so the danger reads in frame.
  if (state.wisps[0]) {
    const near = path[Math.min(upto + 5, path.length - 1)];
    state.wisps[0].x = near.x + 0.5;
    state.wisps[0].y = near.y + 0.5;
    state.wisps[0].chase = true;
  }
}

function walkTo(target) {
  const path = state.level.solution;
  for (const c of path) revealAround(c.x, c.y);
  // Stand beside the key, key still on the ground, wisp closing in.
  const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
    .find((c) => state.level.grid[c.y] && state.level.grid[c.y][c.x] === 0) || target;
  revealAround(target.x, target.y);
  revealAround(beside.x, beside.y);
  state.player.x = beside.x + 0.5;
  state.player.y = beside.y + 0.5;
  state.player.cellX = beside.x;
  state.player.cellY = beside.y;
  state.player.steps = 118;
  state.gemsGot = 2;
  if (state.wisps[0]) {
    state.wisps[0].x = beside.x + 2.5;
    state.wisps[0].y = beside.y + 0.5;
    state.wisps[0].chase = true;
  }
}

startLevel(0);
if (shot) stageShot(shot);

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) update(dt, now);
  draw(shot ? 12.34 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
