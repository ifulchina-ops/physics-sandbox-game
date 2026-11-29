// Tumbleworks — game loop, state, UI wiring, demolition scoring and
// the ?shot= staging used for screenshots. All game code is original,
// written for this entry; the physics engine lives in physics.js.

import { World } from './physics.js';
import { drawWorld, drawGhost } from './render.js';
import { Input, bindToolbar } from './input.js';
import { LEVELS, PRESETS, snapshotStanding, countToppled } from './levels.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');
const hudScore = document.getElementById('hud-score');
const hudShots = document.getElementById('hud-shots');
const hudBodies = document.getElementById('hud-bodies');
const hudFps = document.getElementById('hud-fps');
const levelNameEl = document.getElementById('level-name');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // cover | flight | springs | blast | null

const world = new World(canvas.width, canvas.height);
const sfx = new Sfx();

const state = {
  tool: 'ball',
  material: 'wood',
  mode: 'sandbox',
  paused: false,
  levelIndex: 0,
  standing: [],
  shotsLeft: 5,
  won: false,
  over: false,
  presetIndex: 0,
  grabbed: null,
  grabWasReal: false,
  mouseVel: { x: 0, y: 0 },
  lastMouse: null,
  fps: 60,
};

let toastTimer = null;
function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}
function setStatus(msg) { statusEl.textContent = msg; }

function material() {
  return document.getElementById('material').value;
}

function spawnAt(tool, x, y) {
  const mat = material();
  const floor = world.h - 46;
  if (state.mode === 'demo') {
    fireCannon(x, y);
    return;
  }
  if (tool === 'ball') world.addBall(x, y, 18, mat);
  else if (tool === 'box') world.addBox(x, y, 56, 56, mat);
  else if (tool === 'plank') world.addPlank(x, y, 150, mat);
  else if (tool === 'triangle') world.addTriangle(x, y, 64, mat);
  else if (tool === 'spring') { /* springs are drag-drawn, not clicked */ return; }
  else return;
  sfx.spawn();
  setStatus(`Spawned a ${mat} ${tool} at (${Math.round(x)}, ${Math.round(y)}).`);
}

function fireCannon(tx, ty) {
  if (state.over) { toast('Round over — press 1–4 for a new level.'); return; }
  if (state.shotsLeft <= 0) { toast('Out of shots!'); sfx.lose(); return; }
  state.shotsLeft--;
  state.lastShotAt = world.time;
  const ox = 70, oy = world.h - 46 - 130;
  const dx = tx - ox, dy = ty - oy;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 1500;
  const ball = world.addBall(ox, oy, 26, 'metal');
  const p = world.particles[ball.particles[0]];
  p.px = p.x - (dx / d) * speed * 0.016;
  p.py = p.y - (dy / d) * speed * 0.016;
  sfx.noise(0.18, 0.2, 800);
  toast(`Shot fired! ${state.shotsLeft} left.`);
  updateHud();
}

function grabAt(x, y) {
  let best = null, bestD = 46;
  world.particles.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  });
  state.grabbed = best;
  state.grabWasReal = best !== null;
  if (best !== null) sfx.click();
  return best;
}

function dragTo(x, y) {
  if (state.grabbed === null) return;
  const p = world.particles[state.grabbed];
  if (!p) return;
  state.mouseVel = { x: x - (state.lastMouse?.x ?? x), y: y - (state.lastMouse?.y ?? y) };
  state.lastMouse = { x, y };
  // Pin the particle to the cursor; its previous position trails so a
  // fast flick becomes a real throw on release.
  p.px = p.x; p.py = p.y;
  p.x = x; p.y = y;
}

function releaseThrow(moved) {
  if (state.grabbed === null) return;
  const p = world.particles[state.grabbed];
  if (p && moved > 6) {
    p.px = p.x - state.mouseVel.x * 1.6;
    p.py = p.y - state.mouseVel.y * 1.6;
  }
  state.grabbed = null;
  state.mouseVel = { x: 0, y: 0 };
}

function loadLevel(index) {
  const level = LEVELS[index % LEVELS.length];
  state.levelIndex = index % LEVELS.length;
  state.mode = 'demo';
  state.won = false; state.over = false;
  state.shotsLeft = level.shots;
  world.clear();
  level.build(world);
  state.standing = snapshotStanding(world);
  levelNameEl.textContent = level.name;
  document.getElementById('mode-demo').classList.add('active');
  document.getElementById('mode-sandbox').classList.remove('active');
  setStatus(`${level.name} — ${level.blurb}`);
  toast(`${level.name} · ${level.shots} shots`);
  updateHud();
}

function loadPreset() {
  const preset = PRESETS[state.presetIndex % PRESETS.length];
  state.presetIndex++;
  world.clear();
  state.mode = 'sandbox';
  preset.build(world);
  state.standing = [];
  levelNameEl.textContent = `Preset — ${preset.name}`;
  document.getElementById('mode-sandbox').classList.add('active');
  document.getElementById('mode-demo').classList.remove('active');
  setStatus(`Preset loaded: ${preset.name}. Click to add parts, drag to throw.`);
  toast(`Preset: ${preset.name}`);
  updateHud();
}

function setMode(mode) {
  if (mode === 'demo') { loadLevel(state.levelIndex); return; }
  state.mode = 'sandbox';
  document.getElementById('mode-sandbox').classList.add('active');
  document.getElementById('mode-demo').classList.remove('active');
  levelNameEl.textContent = 'Free play';
  setStatus('Sandbox — build anything. Drag parts to throw them.');
  updateHud();
}

function updateHud() {
  const total = state.standing.length;
  const toppled = state.mode === 'demo' ? countToppled(world, state.standing) : 0;
  hudScore.textContent = state.mode === 'demo' ? `Toppled ${toppled} / ${total}` : 'Toppled — / —';
  hudShots.textContent = state.mode === 'demo' ? `Shots ${state.shotsLeft}` : 'Shots —';
  hudBodies.textContent = `Bodies ${world.bodies.length}`;
}

function checkDemoEnd() {
  if (state.mode !== 'demo' || state.over) return;
  const total = state.standing.length;
  const toppled = countToppled(world, state.standing);
  if (toppled === total && total > 0) {
    state.over = true; state.won = true;
    sfx.win();
    toast(`🏆 Demolished! ${toppled}/${total} down with ${state.shotsLeft} shots to spare.`, 4000);
    setStatus(`Cleared ${LEVELS[state.levelIndex].name} — press ${state.levelIndex + 2 <= 4 ? state.levelIndex + 2 : 1} for the next level.`);
  } else if (state.shotsLeft <= 0 && toppled < total) {
    // Give the last shot a moment to settle before calling it.
    if (world.time - (state.lastShotAt || 0) > 2.5) {
      state.over = true;
      sfx.lose();
      toast(`So close — ${toppled}/${total} down. Press ${state.levelIndex + 1} to retry.`, 4000);
    }
  }
}

// ---- shot staging for screenshots (?shot=...) ----
function stageShot() {
  if (!SHOT) return;
  if (SHOT === 'cover') {
    loadLevel(0);
    // Fire at the tower's base right away so the screenshot catches mid-collapse.
    setTimeout(() => fireCannon(world.w / 2, world.h - 46 - 70), 350);
  } else if (SHOT === 'flight') {
    world.clear();
    PRESETS[1].build(world); // rope bridge
    const b = world.addBall(220, 260, 26, 'metal');
    const p = world.particles[b.particles[0]];
    p.px = p.x - 620 * 0.016; p.py = p.y - 260 * 0.016;
    const b2 = world.addBall(980, 200, 22, 'rubber');
    const p2 = world.particles[b2.particles[0]];
    p2.px = p2.x + 480 * 0.016; p2.py = p2.y - 200 * 0.016;
    levelNameEl.textContent = 'Mid-flight — rope bridge';
  } else if (SHOT === 'springs') {
    world.clear();
    PRESETS[1].build(world);
    // Two rope swings pinned to the sky, rubber balls tied to the
    // free ends, kicked sideways so the screenshot catches them mid-swing.
    const swing = (x1, y1, x2, y2, kick) => {
      const rope = world.addRope(x1, y1, x2, y2, 8, true);
      world.particles[rope.particles[0]].invMass = 0; // pinned anchor
      const end = rope.particles[rope.particles.length - 1];
      const ep = world.particles[end];
      const ball = world.addBall(ep.x, ep.y + 10, 20, 'rubber');
      world.link(ball.particles[0], end, 0.9);
      const mid = world.particles[rope.particles[4]];
      mid.px = mid.x - kick * 0.016;
    };
    swing(430, 80, 560, 330, 320);
    swing(860, 80, 740, 310, -320);
    levelNameEl.textContent = 'Spring swings in motion';
  } else if (SHOT === 'blast') {
    loadLevel(1);
    setTimeout(() => {
      world.explode(world.w / 2, world.h - 46 - 120, 200, 2800);
      sfx.boom();
    }, 700);
  }
  updateHud();
}

// ---- hooks for input.js ----
const hooks = {
  tool: () => state.tool,
  setTool(t) {
    state.tool = t;
    if (hooks.onToolChange) hooks.onToolChange();
    setStatus(`Tool: ${t}. ${t === 'spring' ? 'Drag from one point to another to string a rope.' : 'Click the canvas to spawn.'}`);
  },
  onToolChange: null,
  spawn: spawnAt,
  grab: grabAt,
  drag: dragTo,
  release: releaseThrow,
  hadGrab: () => state.grabWasReal,
  erase(x, y) {
    const n = world.eraseAt(x, y);
    if (n) { sfx.click(); setStatus(`Erased ${n} part${n > 1 ? 's' : ''}.`); }
    updateHud();
  },
  bomb(x, y) { world.explode(x, y); sfx.boom(); setStatus('💥 Boom!'); updateHud(); },
  wind(x, y) {
    const dir = x < world.w / 2 ? 1 : -1;
    world.applyWind(dir * 900);
    sfx.noise(0.4, 0.12, 2000);
    setStatus(dir > 0 ? '💨 Wind gust →' : '💨 Wind gust ←');
  },
  spring(x1, y1, x2, y2) {
    world.addRope(x1, y1, x2, y2, 8, true);
    sfx.spring();
    setStatus('Spring strung between the two points.');
    updateHud();
  },
  unlockAudio: () => sfx.unlock(),
  togglePause() {
    state.paused = !state.paused;
    document.getElementById('btn-pause').textContent = state.paused ? '▶ Resume' : '⏸ Pause';
    setStatus(state.paused ? 'Paused — Step advances one frame.' : 'Running.');
  },
  step() { if (state.paused) { world.step(1 / 60); drawWorld(ctx, world, canvas); } },
  clear() {
    world.clear();
    state.standing = [];
    state.over = false; state.won = false;
    setStatus('Cleared. The canvas is yours.');
    updateHud();
  },
  preset: loadPreset,
  loadLevel,
  setMode,
  setGravity(v) { world.gravityScale = v; },
  setBounce(v) { world.bounce = v; },
};

new Input(canvas, hooks);
bindToolbar(hooks);
document.getElementById('material').addEventListener('change', () => {
  setStatus(`Material: ${material()}.`);
});

// ---- main loop ----
let last = performance.now();
let frames = 0, fpsTime = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    state.fps = Math.round(frames / fpsTime);
    hudFps.textContent = `${state.fps} fps`;
    frames = 0; fpsTime = 0;
  }
  if (!state.paused) {
    // Substep for stability at high speeds.
    world.step(dt / 2);
    world.step(dt / 2);
    for (const ev of world.collisionEvents) sfx.thud(ev.strength);
    world.collisionEvents = [];
    updateHud();
    if (state.mode === 'demo') checkDemoEnd();
  }
  drawWorld(ctx, world, canvas);
  // Ghost preview follows the cursor.
  drawGhost(ctx, state.tool, window.__mouseX || 0, window.__mouseY || 0, material());
  requestAnimationFrame(frame);
}

// Track the mouse for the ghost preview.
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  window.__mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
  window.__mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
});

// Boot: a welcoming first scene, then any ?shot= staging.
PRESETS[0].build(world);
levelNameEl.textContent = 'Free play';
setStatus('Welcome to Tumbleworks — pick a tool and click the canvas.');
stageShot();
updateHud();
requestAnimationFrame(frame);
