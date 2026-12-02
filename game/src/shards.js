// shards.js — void shards, the threat, in four kinds. They drift in from the
// dark, spin, telegraph their attacks, and burst into embers when a lantern
// shot hits them. Every kind reads differently at a glance: shape, colour,
// motion and the warning it gives before it hurts you.
export function spawnVoidShard(G, x, y, size, type) {
  const kind = type || 'drifter';
  const stats = {
    drifter: {
      small: { r: 17, hp: 1, speed: 110 },
      medium: { r: 28, hp: 2, speed: 78 },
      large: { r: 42, hp: 3, speed: 52 },
    }[size] || { r: 17, hp: 1, speed: 110 },
    weaver: { r: 20, hp: 1, speed: 150 },
    charger: { r: 22, hp: 1, speed: 60 },
    bulwark: { r: 54, hp: 5, speed: 34 },
  }[kind];
  const angle = Math.atan2(G.star.y - y, G.star.x - x) + (G.rand() - 0.5) * 0.9;
  G.shards.push({
    x, y,
    vx: Math.cos(angle) * stats.speed,
    vy: Math.sin(angle) * stats.speed,
    radius: stats.r,
    hp: stats.hp,
    maxHp: stats.hp,
    size,
    type: kind,
    state: kind === 'charger' ? 'enter' : 'fly',
    enterTime: 0.6,
    aimTime: 0,
    lockX: x,
    lockY: y,
    rot: G.rand() * Math.PI * 2,
    rotSpeed: (G.rand() - 0.5) * 2.4,
    wobble: G.rand() * Math.PI * 2,
    flash: 0,
  });
}

export function spawnShardAtEdge(G, size, type) {
  const edge = Math.floor(G.rand() * 4);
  const m = 30;
  let x, y;
  if (edge === 0) { x = G.rand() * G.width; y = -m; }
  else if (edge === 1) { x = G.width + m; y = G.rand() * G.height; }
  else if (edge === 2) { x = G.rand() * G.width; y = G.height + m; }
  else { x = -m; y = G.rand() * G.height; }
  spawnVoidShard(G, x, y, size, type);
}

export function updateVoidShards(G, dt) {
  const ship = G.ship;
  for (let i = G.shards.length - 1; i >= 0; i--) {
    const s = G.shards[i];
    const kind = s.type || 'drifter';
    s.wobble += dt * 2;
    if (kind === 'weaver') {
      // A weaver zigzags across its course: fast, hard to lead, 1 hit.
      const a = Math.atan2(G.star.y - s.y, G.star.x - s.x);
      const px = -Math.sin(a), py = Math.cos(a);
      const side = Math.cos(s.wobble * 1.5) * 170;
      s.x += (Math.cos(a) * 150 + px * side) * dt;
      s.y += (Math.sin(a) * 150 + py * side) * dt;
    } else if (kind === 'charger') {
      // A charger enters, locks on, telegraphs with a red aim line, then lunges.
      if (s.state === 'enter') {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.enterTime -= dt;
        if (s.enterTime <= 0) {
          s.state = 'aim';
          s.aimTime = 0.7;
          s.lockX = ship.x;
          s.lockY = ship.y;
          G.audio.playTelegraph();
        }
      } else if (s.state === 'aim') {
        s.aimTime -= dt;
        if (s.aimTime <= 0) {
          s.state = 'lunge';
          const a = Math.atan2(s.lockY - s.y, s.lockX - s.x);
          s.vx = Math.cos(a) * 640;
          s.vy = Math.sin(a) * 640;
        }
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
    } else {
      // Drifters and bulwarks ride straight at the star, wobbling.
      s.x += (s.vx + Math.cos(s.wobble) * 18) * dt;
      s.y += (s.vy + Math.sin(s.wobble) * 18) * dt;
    }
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
    // Shard vs ship: a hit costs a lantern unless shielded, dashing or
    // invulnerable. A charger still telegraphing cannot hurt you yet.
    const canHit = kind !== 'charger' || s.state === 'lunge';
    const dx = ship.x - s.x, dy = ship.y - s.y;
    const rr = s.radius + ship.radius - 6;
    if (canHit && dx * dx + dy * dy < rr * rr) {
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

// A shard bursts: big flash, sparks, flying fragments, a spray of small
// embers, and a floating score popup so the hit reads at a glance.
export function burstVoidShard(G, shard) {
  const kind = shard.type || 'drifter';
  const SCORES = { drifter: 50, weaver: 80, charger: 120, bulwark: 250 };
  const COLORS = { drifter: '#b46bff', weaver: '#6edcff', charger: '#ff7a5a', bulwark: '#ff5ad9' };
  const gained = SCORES[kind] * G.multiplier;
  G.score += gained;
  G.particles.push({
    x: shard.x, y: shard.y - shard.radius - 8, vx: 0, vy: -70,
    life: 0.9, maxLife: 0.9, size: 20, color: '#ffe9a8',
    kind: 'text', text: `+${gained}`,
  });
  const n = kind === 'bulwark' ? 34 : kind === 'charger' ? 22 : shard.size === 'large' ? 26 : shard.size === 'medium' ? 18 : 12;
  spawnExplosion(G, shard.x, shard.y, COLORS[kind], n, shard.radius);
  const emberCount = kind === 'bulwark' ? 8 : kind === 'charger' ? 4 : kind === 'weaver' ? 3
    : shard.size === 'large' ? 5 : shard.size === 'medium' ? 4 : 3;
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
  // A large drifter splits into two small ones that keep flying.
  if (kind === 'drifter' && shard.size === 'large') {
    for (let k = 0; k < 2; k++) {
      spawnVoidShard(G, shard.x + (G.rand() - 0.5) * 40, shard.y + (G.rand() - 0.5) * 40, 'small', 'drifter');
    }
  }
  // A bulwark breaks into three small drifters that scatter.
  if (kind === 'bulwark') {
    for (let k = 0; k < 3; k++) {
      spawnVoidShard(G, shard.x + (G.rand() - 0.5) * 60, shard.y + (G.rand() - 0.5) * 60, 'small', 'drifter');
    }
  }
  // Occasionally a power-up drops from the wreck.
  if (G.rand() < 0.13) dropPowerUp(G, shard.x, shard.y);
  G.shake = Math.min(14, G.shake + (kind === 'bulwark' ? 11 : shard.size === 'large' ? 9 : 5));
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
  for (let i = 0; i < Math.min(8, 2 + Math.floor(radius / 12)); i++) {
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
  // Core flash: gold-white and slow enough to read, small enough that the
  // bursting shard stays visible inside it.
  G.particles.push({
    x, y, vx: 0, vy: 0, life: 0.22, maxLife: 0.22,
    size: radius * 1.6, color: '#fff3c4', kind: 'flash',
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
    if (p.kind !== 'text') {
      p.vx *= Math.pow(0.1, dt);
      p.vy *= Math.pow(0.1, dt);
    }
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
    } else if (p.kind === 'text') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255, 180, 60, 0.8)';
      ctx.shadowBlur = 10;
      // Dark outline so the popup reads on a bright explosion flash too.
      ctx.strokeStyle = 'rgba(20, 8, 40, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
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
    const kind = s.type || 'drifter';
    // A charger about to lunge draws its red aim line first: the threat is
    // readable before it hurts you.
    if (kind === 'charger' && s.state === 'aim') {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(G.time * 18);
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.lockX, s.lockY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius + 14 + Math.sin(G.time * 18) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(s.x, s.y);
    // Dark aura in the kind's colour.
    const auraColor = kind === 'weaver' ? '110, 220, 255' : kind === 'charger' ? '255, 90, 60' : kind === 'bulwark' ? '255, 90, 217' : '150, 80, 255';
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, s.radius * 1.9);
    aura.addColorStop(0, `rgba(${auraColor}, 0.4)`);
    aura.addColorStop(1, `rgba(${auraColor}, 0)`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(s.rot);
    if (kind === 'weaver') {
      // Cyan diamond: a fast zigzag shard.
      ctx.fillStyle = s.flash > 0 ? '#d8f6ff' : '#0e4a63';
      ctx.strokeStyle = '#6edcff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius);
      ctx.lineTo(s.radius * 0.8, 0);
      ctx.lineTo(0, s.radius);
      ctx.lineTo(-s.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bff1ff';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'charger') {
      // Red-orange dart, nose toward its motion.
      ctx.rotate(Math.atan2(s.vy, s.vx) - s.rot);
      ctx.fillStyle = s.flash > 0 ? '#ffe0d0' : '#5a1408';
      ctx.strokeStyle = '#ff7a5a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.radius + 8, 0);
      ctx.lineTo(-s.radius * 0.7, s.radius * 0.7);
      ctx.lineTo(-s.radius * 0.3, 0);
      ctx.lineTo(-s.radius * 0.7, -s.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb08a';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bulwark') {
      // Magenta hex plate: the tank. Its HP pips sit above it.
      ctx.fillStyle = s.flash > 0 ? '#ffd8f2' : '#4d0a3d';
      ctx.strokeStyle = '#ff5ad9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        if (i === 0) ctx.moveTo(Math.cos(a) * s.radius, Math.sin(a) * s.radius);
        else ctx.lineTo(Math.cos(a) * s.radius, Math.sin(a) * s.radius);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9de2';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 157, 226, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Spiked violet crystal: the classic drifter.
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
      ctx.fillStyle = '#d9a7ff';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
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

// A hit: combo resets, one lantern goes dark, one ember level is lost,
// brief invulnerability. Called from updateVoidShards; lives reaching zero
// ends the game in main.js.
export function loseLantern(G) {
  G.lives -= 1;
  G.combo = 0;
  G.multiplier = 1;
  G.comboTimer = 0;
  if (G.level > 1) { G.level -= 1; G.emberMeter = 0; }
  G.ship.invulnerableTime = 2.0;
  G.shake = 18;
  G.flashRed = 0.5;
  spawnExplosion(G, G.ship.x, G.ship.y, '#ff5a5a', 20, 30);
  G.audio.playShipHit();
  if (G.lives <= 0) G.onGameOver();
}
