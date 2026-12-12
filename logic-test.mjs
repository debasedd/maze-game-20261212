// Logic tests for Emberwick Labyrinth: maze solvability, wall collision,
// key-before-exit ordering, step counting, star rating, wisp patrol.
// Run: node logic-test.mjs

import { LEVELS, formatTime, levelSpec, starRating } from './game/src/config.js';
import { buildLevel, distanceField, findPath, generateMaze, makeRng } from './game/src/maze-gen.js';
import { circleHitsWall, makePlayer, movePlayer, setWalkTarget, followWalkPath } from './game/src/player.js';
import { makeWisps, updateWisp } from './game/src/enemies.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) { passed++; console.log('ok   ' + name); }
  else { failed++; console.log('FAIL ' + name); }
}

// Every level, several seeds: start reaches key, key reaches exit.
for (let i = 0; i < LEVELS.length; i++) {
  for (const seed of [1, 42, 20261212]) {
    const level = buildLevel(levelSpec(i), seed + i * 101);
    check('L' + (i + 1) + ' seed ' + seed + ' start->key solvable',
      findPath(level.grid, level.start, level.keyCell) !== null);
    check('L' + (i + 1) + ' seed ' + seed + ' key->exit solvable',
      findPath(level.grid, level.keyCell, level.exit) !== null);
    check('L' + (i + 1) + ' seed ' + seed + ' exit is far from start',
      level.solution.length > levelSpec(i).cols);
    check('L' + (i + 1) + ' seed ' + seed + ' gems placed',
      level.gems.length >= Math.min(3, levelSpec(i).gems));
    check('L' + (i + 1) + ' seed ' + seed + ' wisps placed',
      level.wisps.length >= 1);
  }
}

// Braiding creates loops: more than one distinct route on a big garden.
{
  const grid = generateMaze(25, 17, 0.2, 7);
  const dist = distanceField(grid, { x: 1, y: 15 });
  const reachable = dist.flat().filter((d) => d >= 0).length;
  const open = grid.flat().filter((c) => c === 0).length;
  check('braided maze fully connected', reachable === open);
}

// Wall collision: pushing into a hedge never enters it, sliding works.
{
  const level = buildLevel(levelSpec(0), 99);
  const player = makePlayer(level.start);
  for (let i = 0; i < 600; i++) movePlayer(player, level.grid, -1, 0, 1 / 60);
  check('keeper cannot walk through the west hedge',
    Math.floor(player.x) === level.start.x && !circleHitsWall(level.grid, player.x, player.y, 0.3));
  const before = player.steps;
  for (let i = 0; i < 600; i++) movePlayer(player, level.grid, 1, 1, 1 / 60);
  check('steps are counted as cells crossed', player.steps > before);
  check('keeper never overlaps a hedge while sliding',
    !circleHitsWall(level.grid, player.x, player.y, 0.29));
}

// Click-to-walk reaches the key cell through corridors only.
{
  const level = buildLevel(levelSpec(1), 1234);
  const player = makePlayer(level.start);
  check('walk target accepted', setWalkTarget(player, level.grid, level.keyCell));
  let guard = 0;
  while (player.path && guard++ < 20000) followWalkPath(player, level.grid, 1 / 60);
  check('walk path arrives at the key',
    Math.floor(player.x) === level.keyCell.x && Math.floor(player.y) === level.keyCell.y);
  check('walk path counted steps', player.steps > 10);
}

// Wisps patrol on open cells and can catch a stationary keeper nearby.
{
  const level = buildLevel(levelSpec(2), 555);
  const rng = makeRng(3);
  const wisps = makeWisps(level.wisps, level.grid, rng);
  const keeper = { x: level.start.x + 0.5, y: level.start.y + 0.5 };
  let stayedOpen = true;
  for (let i = 0; i < 3600; i++) {
    for (const w of wisps) {
      updateWisp(w, level.grid, keeper, 1 / 60, rng);
      if (level.grid[Math.floor(w.y)][Math.floor(w.x)] === 1) stayedOpen = false;
    }
  }
  check('wisps patrol only through corridors', stayedOpen);
  const hunter = wisps[0];
  hunter.x = keeper.x + 1.2; hunter.y = keeper.y; hunter.path = null; hunter.repath = 0;
  let caught = false;
  for (let i = 0; i < 600 && !caught; i++) caught = updateWisp(hunter, level.grid, keeper, 1 / 60, rng);
  check('wisp chases and catches a nearby keeper', caught);
}

// Timer formatting and star rating.
check('formatTime 0', formatTime(0) === '0:00');
check('formatTime 65', formatTime(65) === '1:05');
check('formatTime 600', formatTime(600) === '10:00');
check('three stars at par with hearts', starRating(50, 55, 3) === 3);
check('two stars a little over par', starRating(80, 55, 3) === 2);
check('one star for a slow escape', starRating(300, 55, 1) === 1);
check('levels grow', levelSpec(3).cols > levelSpec(0).cols && levelSpec(6).wisps > levelSpec(3).wisps);

console.log('\n' + passed + '/' + (passed + failed) + ' logic tests passed');
process.exit(failed ? 1 : 0);
