// embers.js — embers of light: the score. The dimming star sheds them,
// burst shards spray them, and the ship collects them to feed the combo.
// Power-ups (MAGNET / SPREAD SHOT / SHIELD) are pickups in the same family.
// Collecting embers also fills the ember meter: a full meter raises the
// ship's level and upgrades its shots, so risky grabs pay visibly.
import { spawnExplosion } from './shards.js';
import { LEVEL_NAMES } from './arenas.js';

export function spawnEmber(G, x, y, vx, vy, value) {
  G.embers.push({
    x, y, vx, vy,
    life: 8, maxLife: 8,
    value: value || 10,
    small: false,
    pulse: G.rand() * Math.PI * 2,
  });
}

export function updateEmbers(G, dt) {
  const ship = G.ship;
  for (let i = G.embers.length - 1; i >= 0; i--) {
    const e = G.embers[i];
    e.pulse += dt * 6;
    const dx = ship.x - e.x, dy = ship.y - e.y;
    const d = Math.hypot(dx, dy);
    // MAGNET pulls every ember toward the ship.
    if (G.effects.magnet > 0 && d < 320 && d > 1) {
      const pull = 620 * (1 - d / 340);
      e.vx += (dx / d) * pull * dt * 3;
      e.vy += (dy / d) * pull * dt * 3;
    } else {
      e.vx *= Math.pow(0.4, dt);
      e.vy *= Math.pow(0.4, dt);
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.life -= dt;
    if (e.life <= 0) { G.embers.splice(i, 1); continue; }
    if (d < ship.radius + 26) {
      collectEmber(G, e);
      G.embers.splice(i, 1);
    }
  }
  // Power-up pickups drift slowly and are collected the same way.
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.life -= dt;
    p.bob += dt * 3;
    if (p.life <= 0) { G.powerups.splice(i, 1); continue; }
    const dx = ship.x - p.x, dy = ship.y - p.y;
    if (Math.hypot(dx, dy) < ship.radius + 24) {
      collectPowerUp(G, p);
      G.powerups.splice(i, 1);
    }
  }
}

// Collecting an ember scores and feeds the combo; the combo raises the multiplier.
export function collectEmber(G, ember) {
  G.combo += 1;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  G.comboTimer = 4;
  raiseCombo(G);
  G.score += ember.value * G.multiplier;
  fillEmberMeter(G, ember.small ? 4 : 8);
  spawnExplosion(G, ember.x, ember.y, '#ffd76a', 3, 8);
  G.audio.playEmberPickup(G.combo);
}

// A full ember meter raises the ship's level and upgrades its shots.
export function fillEmberMeter(G, amount) {
  if (G.level >= 4) { G.emberMeter = 100; return; }
  G.emberMeter = Math.min(100, (G.emberMeter || 0) + amount);
  if (G.emberMeter >= 100) {
    G.level += 1;
    G.emberMeter = 0;
    G.levelFlash = 1.5;
    G.banner = `LEVEL ${G.level} — ${LEVEL_NAMES[G.level - 1]}`;
    G.bannerTime = 1.8;
    G.audio.playLevelUp();
  }
}

// Combo thresholds: x2 at 5, x3 at 12, x5 at 25 in a row without a hit.
export function raiseCombo(G) {
  if (G.combo >= 25) G.multiplier = 5;
  else if (G.combo >= 12) G.multiplier = 3;
  else if (G.combo >= 5) G.multiplier = 2;
  else G.multiplier = 1;
}

export function collectPowerUp(G, p) {
  if (p.type === 'MAGNET') G.effects.magnet = 6;
  else if (p.type === 'SPREAD') G.effects.spread = 8;
  else if (p.type === 'SHIELD') G.effects.shield = true;
  G.score += 100 * G.multiplier;
  spawnExplosion(G, p.x, p.y, '#6edcff', 10, 14);
  G.audio.playPowerUp();
}

export function drawEmbers(ctx, G) {
  for (const e of G.embers) {
    const blink = e.life < 2 ? (Math.floor(e.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
    const r = (e.small ? 5 : 8) + Math.sin(e.pulse) * 1.5;
    ctx.save();
    ctx.globalAlpha = blink;
    const glow = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, r * 3);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.9)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

const POWERUP_COLORS = { MAGNET: '#ff7ad9', SPREAD: '#6edcff', SHIELD: '#7dff9e' };

export function drawPowerUps(ctx, G) {
  for (const p of G.powerups) {
    const y = p.y + Math.sin(p.bob) * 5;
    const color = POWERUP_COLORS[p.type] || '#ffffff';
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life);
    const glow = ctx.createRadialGradient(p.x, y, 2, p.x, y, 42);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5 * Math.min(1, p.life);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = '#0b0618';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.type === 'MAGNET' ? 'M' : p.type === 'SPREAD' ? 'S' : 'H', p.x, y + 1);
    ctx.restore();
  }
}
