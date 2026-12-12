// Seeded procedural maze generation: recursive backtracker, then braiding.
// Braiding knocks down extra walls so there is always a risky shortcut and a
// safe long way round — route choice is the game, not a single corridor.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export const keyOf = (x, y) => x + ',' + y;

// grid[y][x] === 1 is hedge wall, 0 is open path. cols/rows are odd so the
// lattice of rooms sits on odd coordinates with walls between them.
export function generateMaze(cols, rows, braid, seed) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, cx + dx / 2, cy + dy / 2])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === 1);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[wy][wx] = 0;
    grid[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  // Braid: open a share of interior walls that join two paths, making loops.
  const candidates = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horiz = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
      const vert = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
      if (horiz !== vert) candidates.push([x, y]);
    }
  }
  shuffle(candidates, rng);
  const open = Math.floor(candidates.length * braid);
  for (let i = 0; i < open; i++) grid[candidates[i][1]][candidates[i][0]] = 0;
  return grid;
}

export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function openCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === 0) cells.push({ x, y });
  return cells;
}

// Breadth-first distances over open cells; -1 where unreachable.
export function distanceField(grid, from) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === 1 || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest open-cell path from a to b (inclusive), or null when sealed off.
export function findPath(grid, a, b) {
  const dist = distanceField(grid, b);
  if (dist[a.y][a.x] < 0) return null;
  const path = [{ ...a }];
  let cur = { ...a };
  while (cur.x !== b.x || cur.y !== b.y) {
    let stepped = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (dist[ny] && dist[ny][nx] === dist[cur.y][cur.x] - 1) {
        cur = { x: nx, y: ny };
        path.push(cur);
        stepped = true;
        break;
      }
    }
    if (!stepped) return null;
  }
  return path;
}

function farthestCell(grid, from, avoid) {
  const dist = distanceField(grid, from);
  let best = from, bestD = -1;
  for (const c of openCells(grid)) {
    if (avoid.has(keyOf(c.x, c.y))) continue;
    if (dist[c.y][c.x] > bestD) { bestD = dist[c.y][c.x]; best = c; }
  }
  return best;
}

// Lay out one level: start bottom-left, exit the farthest cell from start,
// the brass key in a far dead-end off the direct route, gems scattered on
// cells worth detouring for, wisp patrol anchors spread over the garden.
export function buildLevel(spec, seed) {
  const grid = generateMaze(spec.cols, spec.rows, spec.braid, seed);
  const rng = makeRng(seed * 7919 + 13);
  const start = { x: 1, y: spec.rows - 2 };
  const exit = farthestCell(grid, start, new Set([keyOf(start.x, start.y)]));
  const solution = findPath(grid, start, exit);
  const onSolution = new Set(solution.map((c) => keyOf(c.x, c.y)));

  const deadEnds = openCells(grid).filter((c) => {
    if (onSolution.has(keyOf(c.x, c.y))) return false;
    const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => grid[c.y + dy][c.x + dx] === 1).length;
    return walls >= 3;
  });
  const keyCell = deadEnds.length
    ? farthestCell(grid, start, new Set(openCells(grid)
        .filter((c) => !deadEnds.some((d) => d.x === c.x && d.y === c.y))
        .map((c) => keyOf(c.x, c.y))))
    : farthestCell(grid, exit, new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]));

  const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y), keyOf(keyCell.x, keyCell.y)]);
  const gemSpots = shuffle(openCells(grid).filter((c) => !taken.has(keyOf(c.x, c.y))), rng);
  const gems = [];
  for (const c of gemSpots) {
    if (gems.length >= spec.gems) break;
    if (gems.some((g) => Math.abs(g.x - c.x) + Math.abs(g.y - c.y) < 4)) continue;
    gems.push({ x: c.x, y: c.y, taken: false });
  }

  const anchors = shuffle(openCells(grid).filter((c) => !taken.has(keyOf(c.x, c.y))), rng);
  const wisps = [];
  for (const c of anchors) {
    if (wisps.length >= spec.wisps) break;
    if (Math.abs(c.x - start.x) + Math.abs(c.y - start.y) < 7) continue;
    if (wisps.some((w) => Math.abs(w.home.x - c.x) + Math.abs(w.home.y - c.y) < 6)) continue;
    wisps.push({ home: { ...c } });
  }
  return { grid, start, exit, keyCell, gems, wisps, solution };
}
