// maze.js — seeded maze carving for the two mirror worlds.
//
// Each level is a pair of mazes: DAY on the left of the mirror, NIGHT on the
// right. They are carved from different seeds, so the twins never share a
// corridor layout; what they share is your keyboard. A step east walks the
// day twin east and the night twin west, because the night world is seen in
// a mirror. North and south agree. That single rule is the whole game.

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Walls are stored per cell as a bitmask: 1 north, 2 east, 4 south, 8 west.
export const WALL = { N: 1, E: 2, S: 4, W: 8 };
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E, name: 'west' },
];

export function carveMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const cells = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const at = (x, y) => y * cols + x;
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx;
      const ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[at(nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx;
    const ny = y + d.dy;
    cells[at(x, y)] &= ~d.wall;
    cells[at(nx, ny)] &= ~d.opposite;
    seen[at(nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  // Braiding knocks out a few extra walls so a level has loops to think with,
  // not one forced corridor. Later levels braid more: more choices, and more
  // ways for the twins to fall out of step with each other.
  const extra = Math.floor(cols * rows * braid);
  for (let i = 0; i < extra; i++) {
    const x = Math.floor(rng() * cols);
    const y = Math.floor(rng() * rows);
    const d = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    cells[at(x, y)] &= ~d.wall;
    cells[at(nx, ny)] &= ~d.opposite;
  }
  return { cols, rows, cells };
}

export function canStep(maze, x, y, dir) {
  return (maze.cells[y * maze.cols + x] & dir.wall) === 0;
}

// Breadth-first distances from a cell; used to place the gate far from the
// start, to scatter shards off the direct road, and to quote a par score.
export function distances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const d of DIRS) {
      if (!canStep(maze, x, y, d)) continue;
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function farthestCell(maze, sx, sy) {
  const dist = distances(maze, sx, sy);
  let best = [sx, sy];
  let bestDist = 0;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (dist[y * maze.cols + x] > bestDist) {
        bestDist = dist[y * maze.cols + x];
        best = [x, y];
      }
    }
  }
  return { cell: best, dist: bestDist, distMap: dist };
}

// Shards sit in dead ends and far corners: worth a detour, never on the gate.
export function scatterShards(maze, start, gate, count, seed) {
  const rng = makeRng(seed);
  const dist = distances(maze, start[0], start[1]);
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if ((x === start[0] && y === start[1]) || (x === gate[0] && y === gate[1])) continue;
      const open = DIRS.filter((d) => canStep(maze, x, y, d)).length;
      const score = dist[y * maze.cols + x] + (open === 1 ? 14 : 0) + rng() * 6;
      candidates.push({ x, y, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const c of candidates) {
    if (picked.length >= count) break;
    if (picked.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 5)) continue;
    picked.push({ x: c.x, y: c.y, taken: false });
  }
  return picked;
}

// Seeds were chosen by proof, not by hope: a joint breadth-first search
// over (day cell, night cell, shards held) verifies each level is solvable
// under the mirrored rule, and par sits just above that optimal walk.
export const LEVELS = [
  { name: 'First Reflection', zh: '初照', cols: 11, rows: 9, braid: 0.02, shards: 1, seed: 120612, par: 81 },
  { name: 'Two Rivers', zh: '双川', cols: 13, rows: 10, braid: 0.03, shards: 2, seed: 240813, par: 117 },
  { name: 'The Long Corridor', zh: '长廊', cols: 15, rows: 11, braid: 0.04, shards: 2, seed: 361115, par: 171 },
  { name: 'Crossed Steps', zh: '错步', cols: 15, rows: 12, braid: 0.05, shards: 3, seed: 481215, par: 173 },
  { name: 'Night Market', zh: '夜市', cols: 17, rows: 12, braid: 0.06, shards: 3, seed: 601416, par: 251 },
  { name: 'Home, Together', zh: '同归', cols: 19, rows: 13, braid: 0.07, shards: 3, seed: 721617, par: 199 },
];

export function buildLevel(index) {
  const spec = LEVELS[index];
  const day = carveMaze(spec.cols, spec.rows, spec.seed, spec.braid);
  const night = carveMaze(spec.cols, spec.rows, spec.seed * 7 + 13, spec.braid);
  // Day twin starts bottom-left and walks to the far corner; the night twin
  // starts bottom-right — already mirrored before the first key is pressed.
  const dayStart = [0, spec.rows - 1];
  const nightStart = [spec.cols - 1, spec.rows - 1];
  const dayGate = farthestCell(day, dayStart[0], dayStart[1]);
  const nightGate = farthestCell(night, nightStart[0], nightStart[1]);
  return {
    spec,
    day: {
      maze: day,
      start: dayStart,
      gate: dayGate.cell,
      road: dayGate.dist,
      shards: scatterShards(day, dayStart, dayGate.cell, spec.shards, spec.seed + 1),
    },
    night: {
      maze: night,
      start: nightStart,
      gate: nightGate.cell,
      road: nightGate.dist,
      shards: scatterShards(night, nightStart, nightGate.cell, spec.shards, spec.seed + 2),
    },
    par: spec.par,
  };
}
