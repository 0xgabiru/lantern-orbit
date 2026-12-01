// shards.js — void shards: the threat. They drift in from the dark, spin,
// and burst into embers when a lantern shot hits them.
export function spawnVoidShard(G, x, y, size) {
  const sizes = {
    small: { r: 17, hp: 1, speed: 110 },
    medium: { r: 28, hp: 2, speed: 78 },
    large: { r: 42, hp: 3, speed: 52 },
  };
  const s = sizes[size] || sizes.small;
  const angle = Math.atan2(G.star.y - y, G.star.x - x) + (G.rand() - 0.5) * 0.9;
  G.shards.push({
    x, y,
    vx: Math.cos(angle) * s.speed,
    vy: Math.sin(angle) * s.speed,
    radius: s.r,
    hp: s.hp,
    maxHp: s.hp,
    size,
    rot: G.rand() * Math.PI * 2,
    rotSpeed: (G.rand() - 0.5) * 2.4,
    wobble: G.rand() * Math.PI * 2,
    flash: 0,
  });
}

export function spawnShardAtEdge(G, size) {
  const edge = Math.floor(G.rand() * 4);
  const m = 30;
  let x, y;
  if (edge === 0) { x = G.rand() * G.width; y = -m; }
  else if (edge === 1) { x = G.width + m; y = G.rand() * G.height; }
  else if (edge === 2) { x = G.rand() * G.width; y = G.height + m; }
  else { x = -m; y = G.rand() * G.height; }
  spawnVoidShard(G, x, y, size);
}

export function updateVoidShards(G, dt) {
  const ship = G.ship;
  for (let i = G.shards.length - 1; i >= 0; i--) {
    const s = G.shards[i];
    s.wobble += dt * 2;
    s.x += (s.vx + Math.cos(s.wobble) * 18) * dt;
    s.y += (s.vy + Math.sin(s.wobble) * 18) * dt;
    s.rot += s.rotSpeed * dt;
    if (s.flash > 0) s.flash -= dt;
    // Drift off the far edge: recycle instead of piling up.
    if (s.x < -90 || s.x > G.width + 90 || s.y < -90 || s.y > G.height + 90) {
      G.shards.splice(i, 1);
      continue;
    }
    // Lantern shots vs shard.
    let dead = false;
    for (let j = G.bullets.length - 1; j >= 0; j--) {
      const b = G.bullets[j];
      const dx = b.x - s.x, dy = b.y - s.y;
      if (dx * dx + dy * dy < (s.radius + b.radius) * (s.radius + b.radius)) {
        G.bullets.splice(j, 1);
        s.hp -= 1;
        s.flash = 0.12;
        spawnShardSpark(G, b.x, b.y, 4);
        if (s.hp <= 0) { burstVoidShard(G, s); G.shards.splice(i, 1); dead = true; }
        break;
      }
    }
    if (dead) continue;
    // Shard vs ship: a hit costs a lantern unless shielded, dashing or invulnerable.
    const dx = ship.x - s.x, dy = ship.y - s.y;
    const rr = s.radius + ship.radius - 6;
    if (dx * dx + dy * dy < rr * rr) {
      if (ship.invulnerableTime > 0 || ship.dashTime > 0) {
        // Dash straight through: the shard bursts without costing a life.
        burstVoidShard(G, s);
        G.shards.splice(i, 1);
        continue;
      }
      if (G.effects.shield) {
        G.effects.shield = false;
        burstVoidShard(G, s);
        G.shards.splice(i, 1);
        ship.invulnerableTime = 1.2;
        G.audio.playShardBurst();
        continue;
      }
      burstVoidShard(G, s);
      G.shards.splice(i, 1);
      loseLantern(G);
    }
  }
}

// A shard bursts: big flash, sparks, flying fragments, and a spray of small embers.
export function burstVoidShard(G, shard) {
  const n = shard.size === 'large' ? 26 : shard.size === 'medium' ? 18 : 12;
  spawnExplosion(G, shard.x, shard.y, '#b46bff', n, shard.radius);
  const emberCount = shard.size === 'large' ? 5 : shard.size === 'medium' ? 4 : 3;
  for (let k = 0; k < emberCount; k++) {
    const a = G.rand() * Math.PI * 2;
    const sp = 60 + G.rand() * 140;
    G.embers.push({
      x: shard.x, y: shard.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 8, maxLife: 8, value: 10, small: true,
      pulse: G.rand() * Math.PI * 2,
    });
  }
  // A large shard splits into two small ones that keep flying.
  if (shard.size === 'large') {
    for (let k = 0; k < 2; k++) {
      spawnVoidShard(G, shard.x + (G.rand() - 0.5) * 40, shard.y + (G.rand() - 0.5) * 40, 'small');
    }
  }
  // Occasionally a power-up drops from the wreck.
  if (G.rand() < 0.13) dropPowerUp(G, shard.x, shard.y);
  G.score += 50 * G.multiplier;
  G.shake = Math.min(14, G.shake + (shard.size === 'large' ? 9 : 5));
  G.audio.playShardBurst();
}

export function spawnExplosion(G, x, y, color, count, radius) {
  for (let i = 0; i < count; i++) {
    const a = G.rand() * Math.PI * 2;
    const sp = 60 + G.rand() * 320;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.45 + G.rand() * 0.4, maxLife: 0.85,
      size: 3 + G.rand() * 7, color, kind: 'spark',
    });
  }
  for (let i = 0; i < Math.min(7, 2 + Math.floor(radius / 12)); i++) {
    const a = G.rand() * Math.PI * 2;
    const sp = 40 + G.rand() * 130;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      rot: G.rand() * Math.PI * 2, rotSpeed: (G.rand() - 0.5) * 10,
      life: 0.7 + G.rand() * 0.5, maxLife: 1.2,
      size: 7 + G.rand() * 9, color: '#7a3fd1', kind: 'fragment',
    });
  }
  // Core flash.
  G.particles.push({
    x, y, vx: 0, vy: 0, life: 0.18, maxLife: 0.18,
    size: radius * 1.7, color: '#ffffff', kind: 'flash',
  });
}

export function spawnShardSpark(G, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = G.rand() * Math.PI * 2;
    const sp = 80 + G.rand() * 200;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.25, maxLife: 0.25, size: 3 + G.rand() * 3,
      color: '#ffd76a', kind: 'spark',
    });
  }
}

export function updateParticles(G, dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.1, dt);
    p.vy *= Math.pow(0.1, dt);
    if (p.rotSpeed) p.rot += p.rotSpeed * dt;
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
}

export function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'flash') {
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - a * 0.4), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'fragment') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function dropPowerUp(G, x, y) {
  const types = ['MAGNET', 'SPREAD', 'SHIELD'];
  const type = types[Math.floor(G.rand() * types.length)];
  G.powerups.push({ x, y, type, life: 9, bob: G.rand() * Math.PI * 2 });
}

export function drawVoidShards(ctx, G) {
  for (const s of G.shards) {
    ctx.save();
    ctx.translate(s.x, s.y);
    // Dark violet aura.
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, s.radius * 1.9);
    aura.addColorStop(0, 'rgba(150, 80, 255, 0.4)');
    aura.addColorStop(1, 'rgba(150, 80, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(s.rot);
    // Spiked crystal body.
    ctx.fillStyle = s.flash > 0 ? '#e8d8ff' : '#3a1c63';
    ctx.strokeStyle = '#b46bff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const spikes = 7;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? s.radius : s.radius * 0.55;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hot core.
    ctx.fillStyle = '#d9a7ff';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // HP pips for tough shards.
    if (s.maxHp > 1) {
      ctx.rotate(-s.rot);
      ctx.fillStyle = '#ffffff';
      for (let h = 0; h < s.maxHp; h++) {
        ctx.globalAlpha = h < s.hp ? 0.9 : 0.25;
        ctx.beginPath();
        ctx.arc((h - (s.maxHp - 1) / 2) * 12, -s.radius - 10, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

// A hit: combo resets, one lantern goes dark, brief invulnerability.
// Called from updateVoidShards; lives reaching zero ends the game in main.js.
export function loseLantern(G) {
  G.lives -= 1;
  G.combo = 0;
  G.multiplier = 1;
  G.comboTimer = 0;
  G.ship.invulnerableTime = 2.0;
  G.shake = 18;
  G.flashRed = 0.5;
  spawnExplosion(G, G.ship.x, G.ship.y, '#ff5a5a', 20, 30);
  G.audio.playShipHit();
  if (G.lives <= 0) G.onGameOver();
}
