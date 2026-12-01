// waves.js — the wave director: each wave runs ~45 seconds, the star sheds
// embers, shards arrive in readable patterns (spiral, rain, pincer), and
// every next wave is faster and denser than the last.
import { spawnVoidShard, spawnShardAtEdge } from './shards.js';
import { spawnEmber } from './embers.js';

const WAVE_PATTERNS = ['rain', 'spiral', 'pincer'];

export function startNextWave(G) {
  G.wave += 1;
  G.waveTime = 0;
  G.waveDuration = 45;
  G.spawnTimer = 0.5;
  G.emberTimer = 0.2;
  G.pattern = WAVE_PATTERNS[(G.wave - 1) % WAVE_PATTERNS.length];
  G.banner = `WAVE ${G.wave}`;
  G.bannerTime = 2.2;
  G.audio.playWaveJingle();
  // A fresh wave bursts a ring of embers out of the star.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    spawnEmber(G, G.star.x + Math.cos(a) * 80, G.star.y + Math.sin(a) * 80,
      Math.cos(a) * 120, Math.sin(a) * 120, 10);
  }
}

export function updateWaveDirector(G, dt) {
  G.waveTime += dt;
  if (G.bannerTime > 0) G.bannerTime -= dt;

  // The star sheds embers on a steady beat, faster in later waves.
  G.emberTimer -= dt;
  if (G.emberTimer <= 0) {
    G.emberTimer = Math.max(0.28, 0.6 - G.wave * 0.04);
    const a = G.rand() * Math.PI * 2;
    const r = G.star.radius + 10;
    spawnEmber(G, G.star.x + Math.cos(a) * r, G.star.y + Math.sin(a) * r,
      Math.cos(a) * (50 + G.rand() * 60), Math.sin(a) * (50 + G.rand() * 60), 10);
  }

  // Shards arrive on a beat that quickens every wave.
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    G.spawnTimer = Math.max(0.55, 1.7 - G.wave * 0.16);
    spawnWavePattern(G);
  }

  // Wave ends on its timer; the next one starts at once.
  if (G.waveTime >= G.waveDuration) startNextWave(G);
}

// One spawn beat of the wave's current pattern.
export function spawnWavePattern(G) {
  const roll = G.rand();
  const bigChance = Math.min(0.35, 0.08 + G.wave * 0.03);
  const pickSize = () => {
    if (roll < bigChance) return 'large';
    if (G.rand() < 0.45) return 'medium';
    return 'small';
  };
  if (G.pattern === 'spiral') {
    // A rotating ring around the star: shards peel off toward the ship.
    const n = 2 + Math.min(3, Math.floor(G.wave / 2));
    const base = G.time * 0.9;
    for (let i = 0; i < n; i++) {
      const a = base + (i / n) * Math.PI * 2;
      spawnVoidShard(G,
        G.star.x + Math.cos(a) * 260, G.star.y + Math.sin(a) * 260,
        pickSize());
    }
  } else if (G.pattern === 'rain') {
    // A shower from the top edge, aimed loosely at the ship.
    const n = 2 + Math.min(3, Math.floor(G.wave / 2));
    for (let i = 0; i < n; i++) {
      spawnVoidShard(G, 80 + G.rand() * (G.width - 160), -30, pickSize());
    }
  } else {
    // Pincer: shards from both side edges at once.
    spawnShardAtEdge(G, pickSize());
    spawnVoidShard(G, G.rand() < 0.5 ? -30 : G.width + 30,
      G.rand() * G.height, pickSize());
  }
}
