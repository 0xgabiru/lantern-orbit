// main.js — Lantern Orbit: bootstrap, game loop, input, the dimming star,
// and the deterministic shot-staging hook the screenshots are taken with.
import { createAudioEngine } from './audio.js';
import { createLanternShip, updateLanternShip, dashThroughShards, drawLanternShip } from './ship.js';
import { updateVoidShards, updateParticles, drawParticles, drawVoidShards } from './shards.js';
import { updateEmbers, drawEmbers, drawPowerUps, spawnEmber } from './embers.js';
import { startNextWave, updateWaveDirector } from './waves.js';
import { drawHud, drawTitleScreen, drawPauseScreen, drawGameOverScreen } from './hud.js';
import { ARENAS } from './arenas.js';

const WIDTH = 1280;
const HEIGHT = 720;

// Small seeded RNG so staged screenshots are deterministic.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function seededRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function buildStarfield(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({
      x: rng() * WIDTH, y: rng() * HEIGHT,
      r: 0.6 + rng() * 1.8, tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return stars;
}

// Slow-drifting nebula clouds: big soft washes of colour so the frame is
// never empty dark space, even between spawn beats.
function buildNebula(seed) {
  const rng = mulberry32(seed);
  const blobs = [];
  for (let i = 0; i < 6; i++) {
    blobs.push({
      x: rng() * WIDTH, y: rng() * HEIGHT,
      r: 180 + rng() * 160, drift: 3 + rng() * 8,
      colorIdx: i % 2, phase: rng() * Math.PI * 2,
    });
  }
  return blobs;
}

function freshGame(seed) {
  return {
    width: WIDTH, height: HEIGHT,
    time: 0,
    rand: mulberry32(seed),
    state: 'title', // title | playing | paused | gameover
    frozen: false,
    score: 0,
    combo: 0, comboTimer: 0, comboFlash: 0,
    bestCombo: 0, bestComboCount: 0,
    multiplier: 1,
    lives: 3,
    wave: 0, waveTime: 0, waveDuration: 45,
    pattern: 'rain',
    arena: 0, arenaChoice: 0,
    level: 1, emberMeter: 0, levelFlash: 0,
    spawnTimer: 1, emberTimer: 0.5,
    banner: '', bannerTime: 0,
    finalScore: 0, waveReached: 0,
    shake: 0, flashRed: 0,
    star: { x: WIDTH / 2, y: HEIGHT / 2, radius: 66 },
    starfield: buildStarfield(1337),
    nebula: buildNebula(777),
    ship: createLanternShip(WIDTH / 2, HEIGHT / 2 + 170),
    bullets: [], shards: [], embers: [], powerups: [], particles: [],
    effects: { magnet: 0, spread: 0, shield: false },
    input: {
      left: false, right: false, up: false, down: false,
      firing: false, spaceHeld: false,
      mouseX: WIDTH / 2, mouseY: HEIGHT / 2 - 200, mouseSeen: false,
    },
    audio: createAudioEngine(),
    onGameOver: () => {},
  };
}

let G = freshGame((Date.now() % 2147483647) || 1);
G.onGameOver = () => endGame(G);

function resetGame() {
  const seed = (Date.now() % 2147483647) || 1;
  const audio = G.audio;
  const choice = G.arenaChoice;
  G = freshGame(seed);
  G.audio = audio;
  G.arenaChoice = choice;
  G.onGameOver = () => endGame(G);
  G.state = 'playing';
  startNextWave(G);
}

function endGame(g) {
  g.state = 'gameover';
  g.finalScore = g.score;
  g.waveReached = g.wave;
  g.bestComboCount = g.bestCombo;
}

function updatePlaying(g, dt) {
  g.time += dt;
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0 && g.combo > 0) { g.combo = 0; g.multiplier = 1; }
  }
  if (g.comboFlash > 0) g.comboFlash -= dt;
  if (g.levelFlash > 0) g.levelFlash -= dt;
  if (g.effects.magnet > 0) g.effects.magnet -= dt;
  if (g.effects.spread > 0) g.effects.spread -= dt;
  if (g.flashRed > 0) g.flashRed -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 26);
  updateLanternShip(g, dt);
  updateWaveDirector(g, dt);
  updateVoidShards(g, dt);
  // A lethal hit ends the game mid-frame: stop here so nothing scores after
  // the final score is set.
  if (g.state !== 'playing') return;
  updateEmbers(g, dt);
  updateParticles(g, dt);
  // Multiplier milestone flash.
  const prev = g._shownMult || 1;
  if (g.multiplier > prev) g.comboFlash = 1.2;
  g._shownMult = g.multiplier;
}

function drawBackground(g) {
  // The current arena's sky, with slow nebula washes over it.
  const arena = ARENAS[g.arena];
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, arena.sky[0]);
  bg.addColorStop(0.6, arena.sky[1]);
  bg.addColorStop(1, arena.sky[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const b of g.nebula) {
    const bx = b.x + Math.sin(g.time * 0.05 * b.drift + b.phase) * 24;
    const by = b.y + Math.cos(g.time * 0.04 * b.drift + b.phase) * 16;
    const wash = ctx.createRadialGradient(bx, by, 10, bx, by, b.r);
    wash.addColorStop(0, arena.nebula[b.colorIdx]);
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of g.starfield) {
    const a = 0.35 + 0.5 * Math.abs(Math.sin(g.time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#cdd8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Faint orbit rings around the star.
  ctx.strokeStyle = arena.ring;
  ctx.lineWidth = 1.5;
  for (const r of [150, 230, 310]) {
    ctx.beginPath();
    ctx.arc(g.star.x, g.star.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDimmingStar(g) {
  const s = g.star;
  const arena = ARENAS[g.arena];
  // The star dims and flares on a slow breath; later waves burn lower.
  const breath = 0.72 + 0.28 * Math.sin(g.time * 0.8);
  const dim = Math.max(0.45, 1 - (g.wave - 1) * 0.07) * breath;
  const glowR = s.radius * 3.4;
  const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, glowR);
  glow.addColorStop(0, `rgba(${arena.starGlow}, ${0.85 * dim})`);
  glow.addColorStop(0.35, `rgba(${arena.starGlow}, ${0.4 * dim})`);
  glow.addColorStop(1, `rgba(${arena.starGlow}, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
  core.addColorStop(0, arena.starCore[0]);
  core.addColorStop(0.6, arena.starCore[1]);
  core.addColorStop(1, arena.starCore[2]);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
  ctx.fill();
  // Dark sunspot cracks: the star is dying.
  ctx.strokeStyle = 'rgba(120, 50, 10, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x - 30, s.y - 12);
  ctx.quadraticCurveTo(s.x - 6, s.y + 4, s.x + 14, s.y - 8);
  ctx.moveTo(s.x - 8, s.y + 22);
  ctx.quadraticCurveTo(s.x + 10, s.y + 30, s.x + 30, s.y + 18);
  ctx.stroke();
}

function render(g) {
  ctx.save();
  if (g.shake > 0.3) {
    ctx.translate((g.rand() - 0.5) * g.shake, (g.rand() - 0.5) * g.shake);
  }
  drawBackground(g);
  drawDimmingStar(g);
  drawEmbers(ctx, g);
  drawPowerUps(ctx, g);
  drawVoidShards(ctx, g);
  // Bullets: bright lantern bolts with a short trail.
  for (const b of g.bullets) {
    ctx.strokeStyle = 'rgba(255, 220, 130, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.035, b.y - b.vy * 0.035);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  drawParticles(ctx, g);
  if (g.state !== 'title' && g.state !== 'gameover') drawLanternShip(ctx, g);
  ctx.restore();
  if (g.state === 'playing' || g.state === 'paused') drawHud(ctx, g);
  if (g.state === 'title') drawTitleScreen(ctx, g);
  if (g.state === 'paused') drawPauseScreen(ctx, g);
  if (g.state === 'gameover') drawGameOverScreen(ctx, g);
  if (g.flashRed > 0) {
    ctx.fillStyle = `rgba(255, 40, 60, ${g.flashRed * 0.35})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.frozen && G.state === 'playing') updatePlaying(G, dt);
  else if (!G.frozen && (G.state === 'title' || G.state === 'gameover')) G.time += dt;
  render(G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- input ----
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};
window.addEventListener('keydown', (e) => {
  G.audio.unlockAudio();
  if (KEYMAP[e.code] !== undefined) {
    G.input[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'Space') { G.input.spaceHeld = true; e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (G.state === 'playing') dashThroughShards(G);
  }
  if (e.code === 'KeyP') {
    if (G.state === 'playing') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'playing';
  }
  if (e.code === 'Escape') {
    if (G.state === 'playing' || G.state === 'paused') G.state = 'title';
  }
  if (e.code === 'KeyR' && G.state === 'gameover') resetGame();
  // Keys 1-3 pick the starting arena on the title screen.
  if (G.state === 'title' && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
    G.arenaChoice = Number(e.code.slice(5)) - 1;
  }
  if (G.state === 'title') resetGame();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) G.input[KEYMAP[e.code]] = false;
  if (e.code === 'Space') G.input.spaceHeld = false;
});
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  G.input.mouseX = (e.clientX - r.left) * (WIDTH / r.width);
  G.input.mouseY = (e.clientY - r.top) * (HEIGHT / r.height);
  G.input.mouseSeen = true;
});
canvas.addEventListener('mousedown', (e) => {
  G.audio.unlockAudio();
  if (e.button === 0) {
    if (G.state === 'title') { resetGame(); return; }
    G.input.firing = true;
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) G.input.firing = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- deterministic shot staging (used only to take the entry screenshots) ----
// Each shot builds a fixed scene with a seeded RNG, advances the simulation
// a fixed number of steps, then freezes it, so the capture is a real render
// of the game's own code in a reproducible state.
function stageScene(seed, build) {
  const audio = G.audio;
  G = freshGame(seed);
  G.audio = audio;
  G.onGameOver = () => endGame(G);
  G.state = 'playing';
  build(G);
  for (let i = 0; i < 6; i++) updatePlaying(G, 1 / 60);
  G.frozen = true;
}

function placeShip(G, x, y, aim) {
  G.ship.x = x; G.ship.y = y;
  G.ship.vx = 0; G.ship.vy = 0;
  G.ship.aimAngle = aim;
  G.input.mouseSeen = true;
  G.input.mouseX = x + Math.cos(aim) * 200;
  G.input.mouseY = y + Math.sin(aim) * 200;
}

const SHOTS = {
  // COVER: Void Storm, wave 4, level 3 — the big ship centre-left firing
  // twin bolts into a bursting bulwark, two chargers telegraphing their
  // lunge with red aim lines, embers everywhere, x5, LVL 3.
  cover(G) {
    G.wave = 4; G.pattern = 'spiral';
    G.arena = 1; G.arenaChoice = 1;
    G.level = 3; G.emberMeter = 65;
    G.score = 21480; G.combo = 31; G.bestCombo = 31; G.bestComboCount = 31;
    G.multiplier = 5; G.comboTimer = 4; G.lives = 3;
    G.waveTime = 30; G.waveDuration = 45;
    const aim = Math.atan2(330 - 540, 820 - 520);
    placeShip(G, 520, 540, aim);
    // Twin bolts mid-flight toward the bulwark.
    for (const dist of [70, 130]) {
      for (const off of [-11, 11]) {
        const px = -Math.sin(aim) * off, py = Math.cos(aim) * off;
        G.bullets.push({
          x: 520 + Math.cos(aim) * dist + px, y: 540 + Math.sin(aim) * dist + py,
          vx: Math.cos(aim) * 780, vy: Math.sin(aim) * 780,
          life: 0.8, radius: 6,
        });
      }
    }
    // The bulwark the shots are about to burst, caught mid-explosion.
    G.shards.push(
      { x: 820, y: 330, vx: -15, vy: 12, radius: 54, hp: 2, maxHp: 5, size: 'large', type: 'bulwark', state: 'fly', enterTime: 0, aimTime: 0, lockX: 820, lockY: 330, rot: 0.6, rotSpeed: 0.5, wobble: 0, flash: 0.35 },
      { x: 430, y: 240, vx: 40, vy: 30, radius: 20, hp: 1, maxHp: 1, size: 'small', type: 'weaver', state: 'fly', enterTime: 0, aimTime: 0, lockX: 430, lockY: 240, rot: 1.2, rotSpeed: -1, wobble: 0, flash: 0 },
      { x: 980, y: 380, vx: -50, vy: 20, radius: 17, hp: 1, maxHp: 1, size: 'small', type: 'drifter', state: 'fly', enterTime: 0, aimTime: 0, lockX: 980, lockY: 380, rot: 0, rotSpeed: 1.5, wobble: 0, flash: 0 },
      // Two chargers telegraphing their lunge at the ship.
      { x: 320, y: 180, vx: 0, vy: 0, radius: 22, hp: 1, maxHp: 1, size: 'small', type: 'charger', state: 'aim', enterTime: 0, aimTime: 0.65, lockX: 520, lockY: 540, rot: 0.4, rotSpeed: 0, wobble: 0, flash: 0 },
      { x: 1010, y: 560, vx: 0, vy: 0, radius: 22, hp: 1, maxHp: 1, size: 'small', type: 'charger', state: 'aim', enterTime: 0, aimTime: 0.65, lockX: 520, lockY: 540, rot: -0.8, rotSpeed: 0, wobble: 0, flash: 0 },
    );
    for (let i = 0; i < 14; i++) {
      const a = G.rand() * Math.PI * 2;
      const d = 60 + G.rand() * 260;
      spawnEmber(G, 640 + Math.cos(a) * d, 470 + Math.sin(a) * d * 0.7,
        (G.rand() - 0.5) * 60, (G.rand() - 0.5) * 60, 10);
    }
    // Burst flash + sparks + flying fragments around the bulwark.
    G.particles.push({
      x: 820, y: 330, vx: 0, vy: 0, life: 0.2, maxLife: 0.22,
      size: 90, color: '#fff3c4', kind: 'flash',
    });
    G.particles.push({
      x: 820, y: 300, vx: 0, vy: -70, life: 0.9, maxLife: 0.9,
      size: 20, color: '#ffe9a8', kind: 'text', text: '+1250',
    });
    for (let i = 0; i < 26; i++) {
      const a = G.rand() * Math.PI * 2;
      const sp = 60 + G.rand() * 320;
      G.particles.push({
        x: 820, y: 330, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.9 + G.rand() * 0.4, maxLife: 1.3,
        size: 5 + G.rand() * 6, color: i % 3 === 0 ? '#ffd76a' : '#ff5ad9', kind: 'spark',
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = G.rand() * Math.PI * 2;
      G.particles.push({
        x: 820, y: 330, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130,
        rot: G.rand() * 3, rotSpeed: 4, life: 1.0, maxLife: 1.2,
        size: 12 + G.rand() * 5, color: '#7a3fd1', kind: 'fragment',
      });
    }
  },
  // Wave 1 gameplay, Ember Drift: the ember stream orbits the dimming star,
  // a weaver zigzags in, a drifter closes in, full HUD with LVL 1.
  wave1(G) {
    G.wave = 1; G.pattern = 'rain';
    G.arena = 0; G.arenaChoice = 0;
    G.level = 1; G.emberMeter = 38;
    G.score = 420; G.combo = 6; G.multiplier = 2; G.comboTimer = 4; G.lives = 3;
    G.waveTime = 12; G.waveDuration = 45;
    placeShip(G, 640, 520, -Math.PI / 2 - 0.2);
    for (let i = 0; i < 8; i++) {
      spawnEmber(G, 560 + i * 22 + (G.rand() - 0.5) * 20, 180 + i * 26,
        (G.rand() - 0.5) * 30, 40 + G.rand() * 30, 10);
    }
    G.shards.push(
      { x: 880, y: 200, vx: -60, vy: 50, radius: 20, hp: 1, maxHp: 1, size: 'small', type: 'weaver', state: 'fly', enterTime: 0, aimTime: 0, lockX: 880, lockY: 200, rot: 0.4, rotSpeed: 1, wobble: 0, flash: 0 },
      { x: 350, y: 160, vx: 50, vy: 55, radius: 17, hp: 1, maxHp: 1, size: 'small', type: 'drifter', state: 'fly', enterTime: 0, aimTime: 0, lockX: 350, lockY: 160, rot: 1, rotSpeed: -1.4, wobble: 0, flash: 0 },
    );
  },
  // Power-up: Ember Nebula, wave 5, level 2 — SHIELD ring on, MAGNET
  // pulling a stream of embers in, a charger mid-lunge, x3 combo glowing.
  powerup(G) {
    G.wave = 5; G.pattern = 'spiral';
    G.arena = 2; G.arenaChoice = 2;
    G.level = 2; G.emberMeter = 45;
    G.score = 9840; G.combo = 24; G.bestCombo = 24; G.bestComboCount = 24;
    G.multiplier = 3; G.comboTimer = 4; G.lives = 3;
    G.effects.magnet = 4.2;
    G.effects.shield = true;
    G.waveTime = 30; G.waveDuration = 45;
    placeShip(G, 640, 500, -Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i - 6) * 0.16;
      const d = 120 + i * 22;
      G.embers.push({
        x: 640 + Math.cos(a) * d, y: 500 + Math.sin(a) * d,
        vx: 0, vy: 0, life: 8, maxLife: 8, value: 10, small: false,
        pulse: G.rand() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      G.shards.push({
        x: G.star.x + Math.cos(a) * 260, y: G.star.y + Math.sin(a) * 260,
        vx: 0, vy: 0, radius: 17, hp: 1, maxHp: 1, size: 'small',
        type: 'drifter', state: 'fly', enterTime: 0, aimTime: 0,
        lockX: 0, lockY: 0, rot: a, rotSpeed: 1, wobble: 0, flash: 0,
      });
    }
    // A charger mid-lunge toward the ship, and a bulwark holding the corner.
    const la = Math.atan2(500 - 220, 640 - 300);
    G.shards.push({
      x: 300, y: 220, vx: Math.cos(la) * 640, vy: Math.sin(la) * 640,
      radius: 22, hp: 1, maxHp: 1, size: 'small', type: 'charger',
      state: 'lunge', enterTime: 0, aimTime: 0, lockX: 640, lockY: 500,
      rot: 0, rotSpeed: 0, wobble: 0, flash: 0,
    });
    G.shards.push({
      x: 1060, y: 180, vx: -12, vy: 20, radius: 54, hp: 4, maxHp: 5,
      size: 'large', type: 'bulwark', state: 'fly', enterTime: 0, aimTime: 0,
      lockX: 1060, lockY: 180, rot: 0.3, rotSpeed: 0.4, wobble: 0, flash: 0,
    });
  },
  // Game over: dark screen, FINAL SCORE big, wave reached, best combo,
  // level and arena reached, retry hint.
  gameover(G) {
    G.state = 'gameover';
    G.score = 21480;
    G.finalScore = 21480;
    G.waveReached = 5;
    G.bestCombo = 5;
    G.bestComboCount = 31;
    G.level = 3;
    G.arena = 1;
    G.lives = 0;
    G.time = 1.2;
  },
};

window.__lantern = {
  // Headless logic self-test: runs the real update functions on a scratch
  // game (seeded) and reports whether the loop, scoring, dash and game-over
  // paths behave. Used only by the local shots driver, never by the game.
  selfTest() {
    const saved = G;
    const audio = G.audio;
    const out = { ok: true, notes: [] };
    try {
      G = freshGame(42);
      G.audio = audio;
      G.onGameOver = () => endGame(G);
      G.state = 'playing';
      startNextWave(G);
      // Fly and fire for 30 simulated seconds, steering at the nearest ember.
      G.input.firing = true;
      G.input.mouseSeen = true;
      for (let i = 0; i < 1800; i++) {
        let target = null;
        let best = Infinity;
        for (const e of G.embers) {
          const d = (e.x - G.ship.x) ** 2 + (e.y - G.ship.y) ** 2;
          if (d < best) { best = d; target = e; }
        }
        if (!target) target = G.star;
        G.input.up = target.y < G.ship.y - 12;
        G.input.down = target.y > G.ship.y + 12;
        G.input.left = target.x < G.ship.x - 12;
        G.input.right = target.x > G.ship.x + 12;
        let aim = G.star;
        let bestS = Infinity;
        for (const s of G.shards) {
          const d = (s.x - G.ship.x) ** 2 + (s.y - G.ship.y) ** 2;
          if (d < bestS) { bestS = d; aim = s; }
        }
        G.input.mouseX = aim.x;
        G.input.mouseY = aim.y;
        updatePlaying(G, 1 / 60);
        if (G.state === 'gameover') break;
      }
      out.after30s = {
        score: G.score, wave: G.wave, lives: G.lives,
        combo: G.combo, multiplier: G.multiplier,
        shards: G.shards.length, embers: G.embers.length,
        bulletsFired: G.bullets.length, state: G.state,
      };
      if (G.score <= 0) { out.ok = false; out.notes.push('score stayed 0 after 30s of play'); }
      if (G.wave < 1) { out.ok = false; out.notes.push('wave never started'); }
      // Dash works and grants invulnerability.
      const dashOk = dashThroughShards(G);
      if (!dashOk || G.ship.dashTime <= 0) { out.ok = false; out.notes.push('dash did not trigger'); }
      out.dashOk = dashOk;
      // A shard on the ship costs a life; at 1 life it ends the game.
      G.lives = 1;
      G.ship.invulnerableTime = 0; G.ship.dashTime = 0;
      G.shards.push({
        x: G.ship.x, y: G.ship.y, vx: 0, vy: 0, radius: 20,
        hp: 1, maxHp: 1, size: 'small', rot: 0, rotSpeed: 0, wobble: 0, flash: 0,
      });
      updatePlaying(G, 1 / 60);
      out.afterHit = { lives: G.lives, state: G.state, finalScore: G.finalScore };
      if (G.state !== 'gameover') { out.ok = false; out.notes.push('lethal hit did not end the game'); }
      if (G.finalScore !== G.score) { out.ok = false; out.notes.push('final score mismatch'); }
    } catch (err) {
      out.ok = false;
      out.notes.push(`exception: ${err.message}`);
    }
    G = freshGame((Date.now() % 2147483647) || 1);
    G.audio = audio;
    G.onGameOver = () => endGame(G);
    G.state = 'title';
    return out;
  },
  stageShot(name) {
    const build = SHOTS[name];
    if (!build) throw new Error(`unknown shot: ${name}`);
    if (name === 'gameover') {
      const audio = G.audio;
      G = freshGame(99);
      G.audio = audio;
      G.onGameOver = () => endGame(G);
      build(G);
      G.frozen = true;
      return name;
    }
    stageScene(1000 + name.length * 77, build);
    return name;
  },
  getState() {
    return {
      state: G.state, score: G.score, wave: G.wave,
      lives: G.lives, combo: G.combo, multiplier: G.multiplier,
      shards: G.shards.length, embers: G.embers.length,
    };
  },
};
