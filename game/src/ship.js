// ship.js — the lantern ship: movement, aiming, firing and dashing.
// The ship is drawn LARGE (body + glow ~170px tall) so it reads at thumbnail size.
export function createLanternShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    aimAngle: -Math.PI / 2,
    moveAngle: -Math.PI / 2,
    radius: 36,
    fireCooldown: 0,
    dashTime: 0,
    dashCooldown: 0,
    invulnerableTime: 0,
    thrust: 0,
  };
}

export function updateLanternShip(G, dt) {
  const ship = G.ship;
  const input = G.input;
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  const len = Math.hypot(ax, ay);
  if (len > 0) {
    ax /= len; ay /= len;
    ship.moveAngle = Math.atan2(ay, ax);
    ship.thrust = 1;
  } else {
    ship.thrust = 0;
  }
  const accel = ship.dashTime > 0 ? 2600 : 900;
  ship.vx += ax * accel * dt;
  ship.vy += ay * accel * dt;
  const damp = Math.pow(0.12, dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const maxSpeed = ship.dashTime > 0 ? 780 : 340;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > maxSpeed) { ship.vx = ship.vx / sp * maxSpeed; ship.vy = ship.vy / sp * maxSpeed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const m = 46;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > G.width - m) { ship.x = G.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > G.height - m) { ship.y = G.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Aim at the mouse; keyboard-only play aims along the last move direction.
  if (input.mouseSeen) ship.aimAngle = Math.atan2(input.mouseY - ship.y, input.mouseX - ship.x);
  else if (len > 0) ship.aimAngle = ship.moveAngle;

  if (ship.fireCooldown > 0) ship.fireCooldown -= dt;
  if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
  if (ship.dashTime > 0) ship.dashTime -= dt;
  if (ship.invulnerableTime > 0) ship.invulnerableTime -= dt;

  const wantFire = input.firing || input.spaceHeld;
  if (wantFire && ship.fireCooldown <= 0) fireLanternShot(G);

  // Bullets fly straight and fade fast; they are the ship's own shots.
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > G.width + 20 || b.y < -20 || b.y > G.height + 20) {
      G.bullets.splice(i, 1);
    }
  }
}

// Fire lantern shots. The ember level shapes the fire: level 1 shoots one
// bolt, level 2 fires twin parallel bolts, level 3 a triple spread, and
// level 4 the triple spread faster. SPREAD SHOT always fires triple.
export function fireLanternShot(G) {
  const ship = G.ship;
  const spread = G.effects.spread > 0;
  const level = G.level || 1;
  let angles;
  let offsets = [0];
  if (spread) { angles = [-0.22, 0, 0.22]; }
  else if (level >= 3) { angles = [-0.18, 0, 0.18]; }
  else if (level === 2) { angles = [0, 0]; offsets = [-11, 11]; }
  else { angles = [0]; }
  for (let i = 0; i < angles.length; i++) {
    const a = ship.aimAngle + angles[i];
    const off = offsets[i] || 0;
    const px = -Math.sin(a) * off, py = Math.cos(a) * off;
    G.bullets.push({
      x: ship.x + Math.cos(a) * 44 + px,
      y: ship.y + Math.sin(a) * 44 + py,
      vx: Math.cos(a) * 780 + ship.vx * 0.4,
      vy: Math.sin(a) * 780 + ship.vy * 0.4,
      life: 0.9,
      radius: 6,
    });
  }
  ship.fireCooldown = spread ? 0.19 : (level >= 4 ? 0.11 : 0.15);
  ship.vx -= Math.cos(ship.aimAngle) * 14;
  ship.vy -= Math.sin(ship.aimAngle) * 14;
  G.audio.playLanternShot();
}

// Dash: 0.4s of invulnerability and a burst of speed, then a cooldown.
// The core risk decision: spend the dash to save a combo or to punch through a crowd.
export function dashThroughShards(G) {
  const ship = G.ship;
  if (ship.dashCooldown > 0 || ship.dashTime > 0) return false;
  ship.dashTime = 0.4;
  ship.dashCooldown = 2.5;
  ship.invulnerableTime = Math.max(ship.invulnerableTime, 0.4);
  const dir = Math.hypot(ship.vx, ship.vy) > 40
    ? Math.atan2(ship.vy, ship.vx)
    : ship.aimAngle;
  ship.vx = Math.cos(dir) * 760;
  ship.vy = Math.sin(dir) * 760;
  for (let i = 0; i < 14; i++) {
    G.particles.push({
      x: ship.x - Math.cos(dir) * i * 6,
      y: ship.y - Math.sin(dir) * i * 6,
      vx: -Math.cos(dir) * 120 + (G.rand() - 0.5) * 120,
      vy: -Math.sin(dir) * 120 + (G.rand() - 0.5) * 120,
      life: 0.35, maxLife: 0.35, size: 5 + G.rand() * 5,
      color: '#ffd76a', kind: 'spark',
    });
  }
  G.audio.playDashWhoosh();
  return true;
}

export function drawLanternShip(ctx, G) {
  const ship = G.ship;
  const t = G.time;
  const blink = ship.invulnerableTime > 0 && Math.floor(t * 14) % 2 === 0;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // v2: the ship draws 22% larger, so it reads at thumbnail size.
  ctx.scale(1.22, 1.22);
  if (blink) ctx.globalAlpha = 0.35;

  // Big warm halo so the ship reads at thumbnail size.
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 92);
  halo.addColorStop(0, 'rgba(255, 214, 106, 0.55)');
  halo.addColorStop(0.45, 'rgba(255, 170, 60, 0.22)');
  halo.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.fill();

  // Flame trail behind the ship.
  const back = Math.atan2(ship.vy, ship.vx);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 40) {
    const fl = 26 + Math.min(30, speed * 0.05) + Math.sin(t * 30) * 4;
    const fg = ctx.createLinearGradient(0, 0, -Math.cos(back) * fl, -Math.sin(back) * fl);
    fg.addColorStop(0, 'rgba(255, 200, 90, 0.85)');
    fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(back) * 18, -Math.sin(back) * 18);
    ctx.lineTo(-Math.cos(back) * fl - Math.sin(back) * 10, -Math.sin(back) * fl + Math.cos(back) * 10);
    ctx.lineTo(-Math.cos(back) * fl + Math.sin(back) * 10, -Math.sin(back) * fl - Math.cos(back) * 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a brass lantern ringed by the ship's frame, nose toward the aim.
  ctx.rotate(ship.aimAngle + Math.PI / 2);
  ctx.fillStyle = '#2a1e3f';
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(30, 18);
  ctx.lineTo(16, 40);
  ctx.lineTo(-16, 40);
  ctx.lineTo(-30, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Lantern glass: the glowing heart of the ship.
  const glass = ctx.createRadialGradient(0, -6, 2, 0, -6, 26);
  glass.addColorStop(0, '#fff6d8');
  glass.addColorStop(0.55, '#ffd76a');
  glass.addColorStop(1, 'rgba(255, 150, 50, 0.85)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, -6, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5a1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -6, 24, 0, Math.PI * 2);
  ctx.stroke();
  // Wicks / fins.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-30, 18); ctx.lineTo(-44, 34); ctx.lineTo(-16, 34); ctx.closePath();
  ctx.moveTo(30, 18); ctx.lineTo(44, 34); ctx.lineTo(16, 34); ctx.closePath();
  ctx.fill();
  ctx.restore();

  // SHIELD ring, drawn unrotated.
  if (G.effects.shield) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.strokeStyle = 'rgba(110, 220, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Dash cooldown arc under the ship.
  if (ship.dashCooldown > 0) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 90, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - ship.dashCooldown / 2.5));
    ctx.stroke();
    ctx.restore();
  }
}
