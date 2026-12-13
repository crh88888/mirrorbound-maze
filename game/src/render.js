// render.js — painting the mirror. Day is parchment and lamplight, night is
// indigo and starlight, and the seam between them is a real mirror spine
// down the middle of the screen. Unexplored floor stays dim blueprint; every
// cell a twin has walked fills with warm ink, so the map visibly fills in
// as the run goes on.

export const W = 1280;
export const H = 800;

const DAY = {
  panelTop: '#f6e3ba',
  panelBottom: '#eac98e',
  floorDim: 'rgba(146,104,52,0.16)',
  floorLit: 'rgba(255,250,232,0.85)',
  wall: '#5a3820',
  wallEdge: 'rgba(255,236,190,0.55)',
  ink: '#d97706',
  gate: '#b45309',
  gateGlow: 'rgba(245,158,11,0.55)',
  shard: '#e11d48',
  cloak: '#c2410c',
  scarf: '#f59e0b',
  label: '#6b4423',
};

const NIGHT = {
  panelTop: '#1b2450',
  panelBottom: '#0d1230',
  floorDim: 'rgba(120,150,255,0.10)',
  floorLit: 'rgba(70,100,220,0.38)',
  wall: '#93b8ff',
  wallEdge: 'rgba(190,215,255,0.5)',
  ink: '#22d3ee',
  gate: '#7dd3fc',
  gateGlow: 'rgba(56,189,248,0.55)',
  shard: '#f0abfc',
  cloak: '#1e40af',
  scarf: '#22d3ee',
  label: '#a5c4ff',
};

export function boardGeometry(cols, rows, side) {
  const areaX = side === 'day' ? 36 : 676;
  const areaY = 124;
  const areaW = 568;
  const areaH = 548;
  const cell = Math.floor(Math.min(areaW / cols, areaH / rows));
  const w = cell * cols;
  const h = cell * rows;
  return { x: areaX + (areaW - w) / 2, y: areaY + (areaH - h) / 2, cell, w, h, cols, rows };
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

function drawPanel(ctx, geo, pal, title, subtitle) {
  const grad = ctx.createLinearGradient(geo.x, geo.y - 14, geo.x, geo.y + geo.h + 14);
  grad.addColorStop(0, pal.panelTop);
  grad.addColorStop(1, pal.panelBottom);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, geo.x - 14, geo.y - 14, geo.w + 28, geo.h + 28, 18);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = pal.label;
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, geo.x - 2, geo.y - 24);
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(subtitle, geo.x + geo.w + 2, geo.y - 24);
}

function drawFloor(ctx, geo, pal, explored) {
  for (let y = 0; y < geo.rows; y++) {
    for (let x = 0; x < geo.cols; x++) {
      const lit = explored[y * geo.cols + x];
      ctx.fillStyle = lit ? pal.floorLit : pal.floorDim;
      ctx.fillRect(geo.x + x * geo.cell + 1, geo.y + y * geo.cell + 1, geo.cell - 2, geo.cell - 2);
      if (lit) {
        ctx.fillStyle = pal.ink;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(geo.x + (x + 0.5) * geo.cell, geo.y + (y + 0.5) * geo.cell, Math.max(2, geo.cell * 0.07), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawWalls(ctx, geo, pal, maze) {
  ctx.lineCap = 'round';
  // A pale under-stroke first, so the walls read as carved, not printed.
  for (const [color, width, dy] of [[pal.wallEdge, geo.cell * 0.2, 2], [pal.wall, geo.cell * 0.15, 0]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(3, width);
    ctx.beginPath();
    for (let y = 0; y < geo.rows; y++) {
      for (let x = 0; x < geo.cols; x++) {
        const bits = maze.cells[y * geo.cols + x];
        const px = geo.x + x * geo.cell;
        const py = geo.y + y * geo.cell + dy;
        if (bits & 1) { ctx.moveTo(px, py); ctx.lineTo(px + geo.cell, py); }
        if (bits & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + geo.cell); }
        if (y === geo.rows - 1 && (bits & 4)) { ctx.moveTo(px, py + geo.cell); ctx.lineTo(px + geo.cell, py + geo.cell); }
        if (x === geo.cols - 1 && (bits & 2)) { ctx.moveTo(px + geo.cell, py); ctx.lineTo(px + geo.cell, py + geo.cell); }
      }
    }
    ctx.stroke();
  }
}

function drawGate(ctx, geo, pal, gate, open, now, side) {
  const cx = geo.x + (gate[0] + 0.5) * geo.cell;
  const cy = geo.y + (gate[1] + 0.5) * geo.cell;
  const r = geo.cell * 0.42;
  const pulse = 0.75 + 0.25 * Math.sin(now / 380);
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.1);
  glow.addColorStop(0, pal.gateGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = open ? pulse : 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // The arch itself: a doorway both twins must stand in, together.
  ctx.strokeStyle = pal.gate;
  ctx.lineWidth = Math.max(3, geo.cell * 0.11);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy + r);
  ctx.lineTo(cx - r * 0.72, cy - r * 0.25);
  ctx.arc(cx, cy - r * 0.25, r * 0.72, Math.PI, 0);
  ctx.lineTo(cx + r * 0.72, cy + r);
  ctx.stroke();
  ctx.fillStyle = pal.gate;
  if (side === 'day') {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.28, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.28, r * 0.32, Math.PI * 0.35, Math.PI * 1.65);
    ctx.arc(cx + r * 0.18, cy - r * 0.28, r * 0.26, Math.PI * 1.5, Math.PI * 0.5, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawShard(ctx, geo, pal, shard, now) {
  if (shard.taken) return;
  const cx = geo.x + (shard.x + 0.5) * geo.cell;
  const cy = geo.y + (shard.y + 0.5) * geo.cell + Math.sin(now / 420 + shard.x) * 2;
  const r = geo.cell * 0.26;
  const spin = Math.abs(Math.sin(now / 520 + shard.y));
  ctx.save();
  ctx.shadowColor = pal.shard;
  ctx.shadowBlur = 14;
  ctx.fillStyle = pal.shard;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * (0.35 + 0.65 * spin), cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * (0.35 + 0.65 * spin), cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.25, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTwin(ctx, geo, pal, pos, facing, now, bobSeed) {
  const cx = geo.x + (pos.x + 0.5) * geo.cell;
  const cy = geo.y + (pos.y + 0.5) * geo.cell + Math.sin(now / 300 + bobSeed) * 1.4;
  const s = geo.cell;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * 0.26, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = pal.scarf;
  ctx.shadowBlur = 16;
  // Cloak: a little hooded figure, drawn fresh every frame.
  ctx.fillStyle = pal.cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.bezierCurveTo(cx + s * 0.3, cy - s * 0.4, cx + s * 0.34, cy + s * 0.05, cx + s * 0.3, cy + s * 0.36);
  ctx.quadraticCurveTo(cx, cy + s * 0.26, cx - s * 0.3, cy + s * 0.36);
  ctx.bezierCurveTo(cx - s * 0.34, cy + s * 0.05, cx - s * 0.3, cy - s * 0.4, cx, cy - s * 0.42);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9d2';
  ctx.beginPath();
  ctx.arc(cx + facing * s * 0.04, cy - s * 0.2, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(cx + facing * s * 0.1, cy - s * 0.2, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
  // Scarf, streaming away from the mirror.
  ctx.strokeStyle = pal.scarf;
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - facing * s * 0.08, cy - s * 0.05);
  ctx.quadraticCurveTo(
    cx - facing * s * 0.38, cy + s * 0.02 + Math.sin(now / 240 + bobSeed) * 2,
    cx - facing * s * 0.46, cy + s * 0.18,
  );
  ctx.stroke();
  ctx.restore();
}

function drawMirrorSpine(ctx, now) {
  const x = W / 2;
  const grad = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
  grad.addColorStop(0, 'rgba(245,190,90,0)');
  grad.addColorStop(0.5, 'rgba(240,240,255,0.85)');
  grad.addColorStop(1, 'rgba(110,160,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 16, 108, 32, 584);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(x - 1, 108, 2, 584);
  for (let i = 0; i < 9; i++) {
    const y = 140 + i * 66;
    const tw = 0.5 + 0.5 * Math.sin(now / 500 + i * 1.3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = `rgba(255,244,214,${0.35 + 0.55 * tw})`;
    const r = 4 + 2.5 * tw;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }
}

function fmtTime(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#f3e7cd';
  ctx.textAlign = 'left';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('MIRRORBOUND', 36, 48);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = 'rgba(243,231,205,0.75)';
  ctx.fillText('镜界双生 · one keyboard, two twins, mirrored', 36, 74);

  const lvl = state.level.spec;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e7cd';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(`Level ${state.levelIndex + 1} · ${lvl.name} ${lvl.zh}`, W / 2, 44);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(243,231,205,0.7)';
  ctx.fillText('Bring BOTH twins onto their gates at the same time', W / 2, 68);

  ctx.textAlign = 'right';
  ctx.font = '700 22px Georgia, serif';
  ctx.fillStyle = '#f3e7cd';
  ctx.fillText(`${fmtTime(state.elapsed)}   ·   ${state.steps} steps`, W - 36, 46);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(243,231,205,0.7)';
  const shards = `${state.shardsTaken}/${state.shardsTotal} shards`;
  ctx.fillText(`par ${state.level.par} · ${shards} · map ${state.exploredPct}% inked`, W - 36, 70);

  // The map-fills meter: a thin bar that inks in from both ends.
  const bw = 300;
  const bx = W - 36 - bw;
  ctx.fillStyle = 'rgba(243,231,205,0.18)';
  roundRect(ctx, bx, 80, bw, 6, 3);
  ctx.fill();
  const fill = (bw * state.exploredPct) / 100;
  ctx.fillStyle = '#f59e0b';
  roundRect(ctx, bx, 80, fill / 2, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  roundRect(ctx, bx + bw - fill / 2, 80, fill / 2, 6, 3);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(243,231,205,0.72)';
  ctx.fillText(
    '← → walk both twins (mirrored)    ↑ ↓ walk both together    Z undo    R restart    1–6 level    M sound',
    W / 2, H - 26,
  );
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(8,8,18,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ead0';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('MIRRORBOUND', W / 2, 250);
  ctx.font = '34px Georgia, serif';
  ctx.fillStyle = '#f0c169';
  ctx.fillText('镜 界 双 生', W / 2, 306);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,208,0.88)';
  ctx.fillText('Two twins. Two mazes. One keyboard — and the night twin walks in a mirror.', W / 2, 362);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,208,0.78)';
  ctx.fillText('← →  the twins step opposite ways        ↑ ↓  they step together', W / 2, 420);
  ctx.fillText('Collect every shard, then stand both twins on their gates at once.', W / 2, 452);
  ctx.fillText('Walls are your friends: pin one twin against a wall to move the other alone.', W / 2, 484);
  const pulse = 0.65 + 0.35 * Math.sin(now / 420);
  ctx.globalAlpha = pulse;
  ctx.font = '700 24px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER to step into the mirror', W / 2, 566);
  ctx.globalAlpha = 1;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,208,0.6)';
  ctx.fillText(`6 levels · timed and counted · best runs are remembered on this machine`, W / 2, 612);
  if (state.best) {
    ctx.fillText(`Best full journey: ${fmtTime(state.best.time)} in ${state.best.steps} steps`, W / 2, 640);
  }
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(8,8,18,0.58)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ead0';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(state.levelIndex >= 5 ? 'HOME, TOGETHER' : 'THE TWINS ARE HOME', W / 2, 300);
  ctx.font = '26px Georgia, serif';
  ctx.fillStyle = '#f0c169';
  ctx.fillText(state.stars, W / 2, 352);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = 'rgba(247,234,208,0.9)';
  ctx.fillText(
    `${state.level.spec.name} ${state.level.spec.zh} — ${fmtTime(state.elapsed)}, ${state.steps} steps (par ${state.level.par}), map ${state.exploredPct}% inked`,
    W / 2, 402,
  );
  ctx.font = '700 22px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    state.levelIndex >= 5 ? 'Press ENTER to walk the mirror again' : 'Press ENTER for the next level',
    W / 2, 478,
  );
}

export function draw(ctx, state, now) {
  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#241a10');
  bg.addColorStop(0.5, '#12121f');
  bg.addColorStop(1, '#0d1330');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const { cols, rows } = state.level.spec;
  const dayGeo = boardGeometry(cols, rows, 'day');
  const nightGeo = boardGeometry(cols, rows, 'night');
  state.geo = { day: dayGeo, night: nightGeo };

  drawPanel(ctx, dayGeo, DAY, '☀ DAY — the left twin', 'walks as you press');
  drawPanel(ctx, nightGeo, NIGHT, '☾ NIGHT — the right twin', 'walks mirrored ←→');
  drawFloor(ctx, dayGeo, DAY, state.explored.day);
  drawFloor(ctx, nightGeo, NIGHT, state.explored.night);
  drawGate(ctx, dayGeo, DAY, state.level.day.gate, state.shardsTaken >= state.shardsTotal, now, 'day');
  drawGate(ctx, nightGeo, NIGHT, state.level.night.gate, state.shardsTaken >= state.shardsTotal, now, 'night');
  for (const s of state.level.day.shards) drawShard(ctx, dayGeo, DAY, s, now);
  for (const s of state.level.night.shards) drawShard(ctx, nightGeo, NIGHT, s, now);
  drawWalls(ctx, dayGeo, DAY, state.level.day.maze);
  drawWalls(ctx, nightGeo, NIGHT, state.level.night.maze);
  drawTwin(ctx, dayGeo, DAY, state.renderPos.day, state.facing.day, now, 0);
  drawTwin(ctx, nightGeo, NIGHT, state.renderPos.night, state.facing.night, now, 2.4);
  drawMirrorSpine(ctx, now);
  drawParticles(ctx, state.particles);
  drawHud(ctx, state);

  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'win') drawWin(ctx, state);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(8,8,18,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7ead0';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('PAUSED — press P to return', W / 2, H / 2);
  }
}
