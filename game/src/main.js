// main.js — MIRRORBOUND 《镜界双生》
//
// One sentence: two twins are lost in two mazes on either side of a mirror,
// and every key you press walks both of them at once — east and west swapped
// for the twin in the glass. Collect the shards, then bring both twins onto
// their gates in the same step. Pin one twin against a wall when you need
// the other to walk alone; that little trick is the heart of every level.

import { buildLevel, canStep, DIRS, LEVELS } from './maze.js';
import { draw } from './render.js';
import { stepSound, shardSound, gateSound, winSound, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').style.display = 'none';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

// The mirror: horizontal steps flip for the night twin, vertical steps agree.
function mirrored(dir) {
  if (dir === DIRS[1]) return DIRS[3];
  if (dir === DIRS[3]) return DIRS[1];
  return dir;
}

function loadBest() {
  try {
    const raw = localStorage.getItem('mirrorbound-best');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const state = {
  screen: 'title',
  levelIndex: 0,
  level: null,
  pos: { day: { x: 0, y: 0 }, night: { x: 0, y: 0 } },
  renderPos: { day: { x: 0, y: 0 }, night: { x: 0, y: 0 } },
  facing: { day: 1, night: -1 },
  explored: { day: null, night: null },
  steps: 0,
  elapsed: 0,
  startedAt: null,
  shardsTaken: 0,
  shardsTotal: 0,
  exploredPct: 0,
  stars: '',
  particles: [],
  geo: null,
  best: loadBest(),
  journeySteps: 0,
  journeyTime: 0,
};

let history = [];
let moveQueue = [];
let anim = null; // { fromDay, fromNight, t0 }

function markExplored(side, x, y) {
  const { cols } = state.level.spec;
  state.explored[side][y * cols + x] = 1;
}

function refreshCounts() {
  const { cols, rows } = state.level.spec;
  let lit = 0;
  for (const side of ['day', 'night']) {
    for (let i = 0; i < cols * rows; i++) if (state.explored[side][i]) lit++;
  }
  state.exploredPct = Math.round((lit / (2 * cols * rows)) * 100);
  state.shardsTaken =
    state.level.day.shards.filter((s) => s.taken).length +
    state.level.night.shards.filter((s) => s.taken).length;
}

function startLevel(index) {
  state.levelIndex = index;
  state.level = buildLevel(index);
  const { cols, rows } = state.level.spec;
  state.pos.day = { x: state.level.day.start[0], y: state.level.day.start[1] };
  state.pos.night = { x: state.level.night.start[0], y: state.level.night.start[1] };
  state.renderPos.day = { ...state.pos.day };
  state.renderPos.night = { ...state.pos.night };
  state.facing = { day: 1, night: -1 };
  state.explored = { day: new Uint8Array(cols * rows), night: new Uint8Array(cols * rows) };
  markExplored('day', state.pos.day.x, state.pos.day.y);
  markExplored('night', state.pos.night.x, state.pos.night.y);
  state.steps = 0;
  state.elapsed = 0;
  state.startedAt = null;
  state.shardsTotal = state.level.day.shards.length + state.level.night.shards.length;
  state.particles = [];
  history = [];
  moveQueue = [];
  anim = null;
  refreshCounts();
}

function burst(side, cellX, cellY, color, count) {
  if (!state.geo) return;
  const geo = state.geo[side];
  const cx = geo.x + (cellX + 0.5) * geo.cell;
  const cy = geo.y + (cellY + 0.5) * geo.cell;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.2;
    state.particles.push({
      x: cx, y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      r: 2 + Math.random() * 3,
      life: 1,
      color,
    });
  }
}

function snapshot() {
  return {
    day: { ...state.pos.day },
    night: { ...state.pos.night },
    steps: state.steps,
    taken: [
      ...state.level.day.shards.map((s) => s.taken),
      ...state.level.night.shards.map((s) => s.taken),
    ],
  };
}

function onGate(side) {
  const gate = state.level[side].gate;
  return state.pos[side].x === gate[0] && state.pos[side].y === gate[1];
}

function checkWin() {
  if (state.screen !== 'playing') return false;
  if (state.shardsTaken < state.shardsTotal) return false;
  if (!onGate('day') || !onGate('night')) return false;
  state.screen = 'win';
  const ratio = state.steps / state.level.par;
  state.stars = ratio <= 1 ? '★ ★ ★' : ratio <= 1.6 ? '★ ★ ☆' : '★ ☆ ☆';
  state.journeySteps += state.steps;
  state.journeyTime += state.elapsed;
  burst('day', state.pos.day.x, state.pos.day.y, '#f59e0b', 42);
  burst('night', state.pos.night.x, state.pos.night.y, '#38bdf8', 42);
  winSound();
  if (state.levelIndex === LEVELS.length - 1) {
    const run = { time: state.journeyTime, steps: state.journeySteps };
    if (!state.best || run.time < state.best.time) {
      state.best = run;
      try { localStorage.setItem('mirrorbound-best', JSON.stringify(run)); } catch { /* file:// may refuse */ }
    }
    state.journeySteps = 0;
    state.journeyTime = 0;
  }
  return true;
}

// One keypress, two walkers. Returns true when at least one twin moved.
function step(dir, silent = false) {
  if (state.screen !== 'playing') return false;
  const dayDir = dir;
  const nightDir = mirrored(dir);
  const dayCan = canStep(state.level.day.maze, state.pos.day.x, state.pos.day.y, dayDir);
  const nightCan = canStep(state.level.night.maze, state.pos.night.x, state.pos.night.y, nightDir);
  if (!dayCan && !nightCan) {
    if (!silent) stepSound(false, false);
    return false;
  }
  history.push(snapshot());
  if (history.length > 400) history.shift();
  const fromDay = { ...state.pos.day };
  const fromNight = { ...state.pos.night };
  if (dayCan) {
    state.pos.day.x += dayDir.dx;
    state.pos.day.y += dayDir.dy;
    if (dayDir.dx !== 0) state.facing.day = dayDir.dx;
    markExplored('day', state.pos.day.x, state.pos.day.y);
  }
  if (nightCan) {
    state.pos.night.x += nightDir.dx;
    state.pos.night.y += nightDir.dy;
    if (nightDir.dx !== 0) state.facing.night = nightDir.dx;
    markExplored('night', state.pos.night.x, state.pos.night.y);
  }
  state.steps++;
  if (state.startedAt === null) state.startedAt = performance.now() - state.elapsed;
  anim = { fromDay, fromNight, t0: performance.now() };

  for (const side of ['day', 'night']) {
    for (const shard of state.level[side].shards) {
      if (!shard.taken && shard.x === state.pos[side].x && shard.y === state.pos[side].y) {
        shard.taken = true;
        burst(side, shard.x, shard.y, side === 'day' ? '#e11d48' : '#f0abfc', 22);
        if (!silent) shardSound();
      }
    }
  }
  refreshCounts();
  if (!silent) stepSound(dayCan, nightCan);
  const won = checkWin();
  if (!won && !silent && (onGate('day') || onGate('night'))) gateSound();
  return true;
}

function undo() {
  const prev = history.pop();
  if (!prev || state.screen !== 'playing') return;
  state.pos.day = { ...prev.day };
  state.pos.night = { ...prev.night };
  state.renderPos.day = { ...prev.day };
  state.renderPos.night = { ...prev.night };
  state.steps = prev.steps;
  const all = [...state.level.day.shards, ...state.level.night.shards];
  all.forEach((s, i) => { s.taken = prev.taken[i]; });
  anim = null;
  refreshCounts();
}

const held = new Set();
let lastRepeat = 0;

window.addEventListener('keydown', (event) => {
  const code = event.code;
  if (KEY_DIRS[code] || code === 'Space') event.preventDefault();
  if (event.repeat) return;

  if (code === 'KeyM') { setMuted(!isMuted()); return; }

  if (state.screen === 'title') {
    if (code === 'Enter' || code === 'Space') {
      startLevel(state.levelIndex);
      state.screen = 'playing';
    }
    return;
  }
  if (state.screen === 'win') {
    if (code === 'Enter' || code === 'Space') {
      const next = state.levelIndex + 1;
      startLevel(next >= LEVELS.length ? 0 : next);
      state.screen = 'playing';
    }
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (state.screen === 'playing') {
      state.screen = 'paused';
      if (state.startedAt !== null) state.elapsed = performance.now() - state.startedAt;
      state.startedAt = null;
    } else if (state.screen === 'paused') {
      state.screen = 'playing';
      if (state.steps > 0) state.startedAt = performance.now() - state.elapsed;
    }
    return;
  }
  if (state.screen !== 'playing') return;

  if (code === 'KeyZ' || code === 'Backspace') { undo(); return; }
  if (code === 'KeyR') { startLevel(state.levelIndex); state.screen = 'playing'; return; }
  if (/^Digit[1-6]$/.test(code)) {
    startLevel(Number(code.slice(5)) - 1);
    state.screen = 'playing';
    return;
  }
  const dir = KEY_DIRS[code];
  if (dir) {
    held.add(code);
    moveQueue.push(dir);
    lastRepeat = performance.now();
  }
});

window.addEventListener('keyup', (event) => held.delete(event.code));

// Clicking a side of the mirror nudges the twins that way — mouse players
// get the same mirrored rule, aimed from the day twin's point of view.
canvas.addEventListener('pointerdown', (event) => {
  if (state.screen === 'title' || state.screen === 'win') {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
    return;
  }
  if (state.screen !== 'playing' || !state.geo) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * 1280;
  const my = ((event.clientY - rect.top) / rect.height) * 800;
  const geo = state.geo.day;
  const cx = geo.x + (state.pos.day.x + 0.5) * geo.cell;
  const cy = geo.y + (state.pos.day.y + 0.5) * geo.cell;
  const dx = mx - cx;
  const dy = my - cy;
  const dir = Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? DIRS[1] : DIRS[3])
    : (dy > 0 ? DIRS[2] : DIRS[0]);
  moveQueue.push(dir);
});

function tick(now) {
  if (state.screen === 'playing') {
    if (state.startedAt !== null) state.elapsed = now - state.startedAt;
    // Held keys repeat at a walking pace; queued taps always land.
    if (held.size > 0 && now - lastRepeat > 150) {
      const code = [...held].pop();
      if (KEY_DIRS[code]) moveQueue.push(KEY_DIRS[code]);
      lastRepeat = now;
    }
    if (!anim && moveQueue.length > 0) step(moveQueue.shift());
  }
  if (anim) {
    const t = Math.min(1, (now - anim.t0) / 115);
    const ease = 1 - (1 - t) * (1 - t);
    for (const side of ['day', 'night']) {
      const from = side === 'day' ? anim.fromDay : anim.fromNight;
      state.renderPos[side].x = from.x + (state.pos[side].x - from.x) * ease;
      state.renderPos[side].y = from.y + (state.pos[side].y - from.y) * ease;
    }
    if (t >= 1) anim = null;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const p of state.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.03;
    p.life -= 0.022;
  }
  draw(ctx, state, now);
  requestAnimationFrame(tick);
}

// --- Screenshot staging -------------------------------------------------
// ?shot=title|walk|gates|win renders a real, deterministic moment of play:
// the walk and gates scenes are reached by pressing the game's own step()
// along a solver's path, so explored ink, shards and counters are genuine.
function solvePath(side, target) {
  const maze = state.level[side].maze;
  const start = state.pos[side];
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(start.x, start.y), null]]);
  const queue = [[start.x, start.y]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === target[0] && y === target[1]) break;
    for (const d of DIRS) {
      if (!canStep(maze, x, y, d)) continue;
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), { from: [x, y], dir: d });
      queue.push([nx, ny]);
    }
  }
  const dirs = [];
  let cur = target;
  while (prev.get(key(cur[0], cur[1]))) {
    const node = prev.get(key(cur[0], cur[1]));
    dirs.unshift(node.dir);
    cur = node.from;
  }
  return dirs;
}

// Joint solver: the state is both twins' cells plus which shards are held.
// A press moves the day twin one way and the night twin mirrored, each
// stopped by its own walls — exactly the rule step() enforces.
function jointSolve() {
  const { cols, rows } = state.level.spec;
  const dayMaze = state.level.day.maze;
  const nightMaze = state.level.night.maze;
  const shardCells = [
    ...state.level.day.shards.map((s) => ({ side: 'day', x: s.x, y: s.y })),
    ...state.level.night.shards.map((s) => ({ side: 'night', x: s.x, y: s.y })),
  ];
  const fullMask = (1 << shardCells.length) - 1;
  const maskAt = (day, night, mask) => {
    let m = mask;
    shardCells.forEach((s, i) => {
      const p = s.side === 'day' ? day : night;
      if (p.x === s.x && p.y === s.y) m |= 1 << i;
    });
    return m;
  };
  const start = {
    day: { ...state.pos.day },
    night: { ...state.pos.night },
    mask: maskAt(state.pos.day, state.pos.night, 0),
  };
  const keyOf = (n) =>
    ((n.day.y * cols + n.day.x) * cols * rows + (n.night.y * cols + n.night.x)) * (fullMask + 1) + n.mask;
  const prev = new Map([[keyOf(start), null]]);
  const queue = [start];
  const isHome = (n) =>
    n.mask === fullMask &&
    n.day.x === state.level.day.gate[0] && n.day.y === state.level.day.gate[1] &&
    n.night.x === state.level.night.gate[0] && n.night.y === state.level.night.gate[1];
  let goal = null;
  for (let head = 0; head < queue.length && !goal; head++) {
    const node = queue[head];
    for (const dir of DIRS) {
      const nightDir = mirrored(dir);
      const day = canStep(dayMaze, node.day.x, node.day.y, dir)
        ? { x: node.day.x + dir.dx, y: node.day.y + dir.dy }
        : node.day;
      const night = canStep(nightMaze, node.night.x, node.night.y, nightDir)
        ? { x: node.night.x + nightDir.dx, y: node.night.y + nightDir.dy }
        : node.night;
      if (day === node.day && night === node.night) continue;
      const next = { day, night, mask: maskAt(day, night, node.mask) };
      const k = keyOf(next);
      if (prev.has(k)) continue;
      prev.set(k, { from: keyOf(node), dir });
      if (isHome(next)) { goal = next; break; }
      queue.push(next);
    }
  }
  const dirs = [];
  let k = goal ? keyOf(goal) : null;
  while (k !== null && prev.get(k)) {
    dirs.unshift(prev.get(k).dir);
    k = prev.get(k).from;
  }
  return dirs;
}

function pressForDay(dir) {
  // step() takes the day twin's direction; the night twin mirrors it.
  step(dir, true);
  anim = null;
  state.renderPos.day = { ...state.pos.day };
  state.renderPos.night = { ...state.pos.night };
}

function stage(shot) {
  if (shot === 'title') {
    startLevel(2);
    state.screen = 'title';
    return;
  }
  if (shot === 'walk') {
    startLevel(2);
    state.screen = 'playing';
    const path = solvePath('day', state.level.day.gate);
    for (const dir of path.slice(0, Math.floor(path.length * 0.55))) pressForDay(dir);
    state.elapsed = 47000;
    state.startedAt = performance.now() - state.elapsed;
    return;
  }
  if (shot === 'gates' || shot === 'win') {
    startLevel(1);
    state.screen = 'playing';
    // A joint breadth-first search over (day cell, night cell, shards held)
    // finds a true solution under the mirrored rule; staging then plays it
    // back through step(), so every counter and inked cell is earned.
    const solution = jointSolve();
    const play = shot === 'win' ? solution : solution.slice(0, -3);
    for (const dir of play) pressForDay(dir);
    state.elapsed = shot === 'win' ? 83000 : 61000;
    state.startedAt = performance.now() - state.elapsed;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stage(shot);
else {
  startLevel(0);
  state.screen = 'title';
}
requestAnimationFrame(tick);
