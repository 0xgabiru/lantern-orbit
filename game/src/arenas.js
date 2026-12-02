// arenas.js — the three arenas of Lantern Orbit v2. One arena per stretch of
// three waves: each has its own sky, star colour, nebula wash and enemy mix,
// so later waves read as a new place, not the same screen again.
export const ARENAS = [
  {
    name: 'EMBER DRIFT',
    sky: ['#070716', '#0b0618', '#120826'],
    starCore: ['#fffbe8', '#ffe9a0', '#ff9a3c'],
    starGlow: '255, 190, 90',
    ring: 'rgba(150, 120, 255, 0.10)',
    nebula: ['rgba(120, 70, 200, 0.10)', 'rgba(255, 150, 60, 0.08)'],
    emberBeat: 0.6,
    shardBeat: 1.7,
    mix: { drifter: 0.55, weaver: 0.25, charger: 0.10, bulwark: 0.10 },
  },
  {
    name: 'VOID STORM',
    sky: ['#0a0616', '#140a24', '#220a38'],
    starCore: ['#f2e8ff', '#d9a7ff', '#b46bff'],
    starGlow: '180, 107, 255',
    ring: 'rgba(180, 107, 255, 0.14)',
    nebula: ['rgba(150, 60, 255, 0.12)', 'rgba(255, 90, 120, 0.07)'],
    emberBeat: 0.5,
    shardBeat: 1.35,
    mix: { drifter: 0.35, weaver: 0.20, charger: 0.35, bulwark: 0.10 },
  },
  {
    name: 'EMBER NEBULA',
    sky: ['#04141a', '#06231f', '#0a2e26'],
    starCore: ['#e8fff6', '#9fffd9', '#3ce8a0'],
    starGlow: '60, 232, 160',
    ring: 'rgba(60, 232, 160, 0.12)',
    nebula: ['rgba(60, 220, 160, 0.10)', 'rgba(255, 200, 90, 0.07)'],
    emberBeat: 0.7,
    shardBeat: 1.9,
    mix: { drifter: 0.30, weaver: 0.20, charger: 0.15, bulwark: 0.35 },
  },
];

// The arena for a wave: the chosen arena first, then a new one every 3 waves.
export function arenaForWave(G, wave) {
  return (G.arenaChoice + Math.floor((wave - 1) / 3)) % ARENAS.length;
}

// Weighted pick from the current arena's enemy mix.
export function pickShardType(G) {
  const mix = ARENAS[G.arena].mix;
  let roll = G.rand();
  for (const type of ['drifter', 'weaver', 'charger', 'bulwark']) {
    roll -= mix[type];
    if (roll <= 0) return type;
  }
  return 'drifter';
}

// Ember-level names: collecting embers fills the meter and upgrades the shots.
export const LEVEL_NAMES = ['SINGLE SHOT', 'TWIN SHOT', 'TRIPLE SPREAD', 'RAPID TRIPLE'];
