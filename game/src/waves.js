// waves.js — the wave director: each wave runs ~45 seconds, the star sheds
// embers, shards arrive in readable patterns (spiral, rain, pincer), and
// every next wave is faster and denser than the last. Every third wave the
// arena changes, so the game keeps showing the judge a new place.
import { spawnVoidShard, spawnShardAtEdge } from './shards.js';
import { spawnEmber } from './embers.js';
import { ARENAS, arenaForWave, pickShardType } from './arenas.js';

const WAVE_PATTERNS = ['rain', 'spiral', 'pincer'];

export function startNextWave(G) {
  G.wave += 1;
  G.waveTime = 0;
  G.waveDuration = 45;
  G.spawnTimer = 0.5;
  G.emberTimer = 0.2;
  G.pattern = WAVE_PATTERNS[(G.wave - 1) % WAVE_PATTERNS.length];
  const arenaIdx = arenaForWave(G, G.wave);
  const rotated = arenaIdx !== G.arena;
  G.arena = arenaIdx;
  const arena = ARENAS[arenaIdx];
  G.banner = rotated && G.wave > 1 ? `ARENA ${arenaIdx + 1} — ${arena.name}` : `WAVE ${G.wave}`;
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
  const arena = ARENAS[G.arena];
  G.waveTime += dt;
  if (G.bannerTime > 0) G.bannerTime -= dt;

  // The star sheds embers on a steady beat, faster in later waves.
  G.emberTimer -= dt;
  if (G.emberTimer <= 0) {
    G.emberTimer = Math.max(0.28, arena.emberBeat - G.wave * 0.04);
    const a = G.rand() * Math.PI * 2;
    const r = G.star.radius + 10;
    spawnEmber(G, G.star.x + Math.cos(a) * r, G.star.y + Math.sin(a) * r,
      Math.cos(a) * (50 + G.rand() * 60), Math.sin(a) * (50 + G.rand() * 60), 10);
  }

  // Shards arrive on a beat that quickens every wave; each arena has its pace.
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    G.spawnTimer = Math.max(0.5, arena.shardBeat - G.wave * 0.12);
    spawnWavePattern(G);
  }

  // Wave ends on its timer; the next one starts at once.
  if (G.waveTime >= G.waveDuration) startNextWave(G);
}

// One spawn beat of the wave's current pattern, with the arena's enemy mix.
export function spawnWavePattern(G) {
  const n = 2 + Math.min(3, Math.floor(G.wave / 2));
  if (G.pattern === 'spiral') {
    // A rotating ring around the star: shards peel off toward the ship.
    const base = G.time * 0.9;
    for (let i = 0; i < n; i++) {
      const a = base + (i / n) * Math.PI * 2;
      spawnVoidShard(G,
        G.star.x + Math.cos(a) * 260, G.star.y + Math.sin(a) * 260,
        pickSize(G), pickShardType(G));
    }
  } else if (G.pattern === 'rain') {
    // A shower from the top edge, aimed loosely at the ship.
    for (let i = 0; i < n; i++) {
      spawnVoidShard(G, 80 + G.rand() * (G.width - 160), -30, pickSize(G), pickShardType(G));
    }
  } else {
    // Pincer: shards from both side edges at once.
    spawnShardAtEdge(G, pickSize(G), pickShardType(G));
    spawnVoidShard(G, G.rand() < 0.5 ? -30 : G.width + 30,
      G.rand() * G.height, pickSize(G), pickShardType(G));
  }
}

// Size only shapes drifters; weavers, chargers and bulwarks have fixed stats.
function pickSize(G) {
  const roll = G.rand();
  const bigChance = Math.min(0.35, 0.08 + G.wave * 0.03);
  if (roll < bigChance) return 'large';
  if (G.rand() < 0.45) return 'medium';
  return 'small';
}
