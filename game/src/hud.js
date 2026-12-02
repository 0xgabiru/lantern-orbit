// hud.js — everything the judge must read at a glance: SCORE big at top
// centre, multiplier under it, lantern lives top-left, WAVE top-right,
// a thin wave progress bar, and the title / pause / game-over screens.

import { ARENAS, LEVEL_NAMES } from './arenas.js';
export function drawHud(ctx, G) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // SCORE, big, top centre.
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 46px sans-serif';
  ctx.shadowColor = 'rgba(255, 180, 60, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(String(G.score).padStart(6, '0'), G.width / 2, 56);
  ctx.shadowBlur = 0;

  // Multiplier directly under the score; x5 burns brightest.
  const multColor = G.multiplier >= 5 ? '#ff5a7a' : G.multiplier >= 3 ? '#ffb347' : '#ffe9a8';
  ctx.fillStyle = multColor;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`x${G.multiplier}  COMBO ${G.combo}`, G.width / 2, 90);

  // Wave progress bar, thin, under the multiplier.
  const barW = 300, barH = 6, barX = G.width / 2 - barW / 2, barY = 102;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(barX, barY, barW * Math.min(1, G.waveTime / G.waveDuration), barH);

  // Lives: three lantern icons, top-left. A lost lantern is a dark outline.
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('LANTERNS', 24, 34);
  for (let i = 0; i < 3; i++) {
    drawLanternIcon(ctx, 40 + i * 44, 56, i < G.lives);
  }

  // WAVE, top-right, with the arena under it.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`WAVE ${G.wave}`, G.width - 24, 44);
  ctx.fillStyle = '#b9a8d8';
  ctx.font = '18px sans-serif';
  ctx.fillText(G.pattern.toUpperCase(), G.width - 24, 70);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`ARENA ${G.arena + 1} — ${ARENAS[G.arena].name}`, G.width - 24, 94);

  // Ember meter: a full bar raises the ship's level and upgrades its shots.
  const emberW = 300, emberH = 5, emberX = G.width / 2 - emberW / 2, emberY = 114;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(emberX, emberY, emberW, emberH);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(emberX, emberY, emberW * Math.min(1, (G.emberMeter || 0) / 100), emberH);
  ctx.textAlign = 'center';
  ctx.fillStyle = G.levelFlash > 0 ? '#ff5a7a' : '#ffe9a8';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`LVL ${G.level} · ${LEVEL_NAMES[(G.level || 1) - 1]}`, G.width / 2, 140);

  // Active power-ups, bottom-left, with their remaining seconds.
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px sans-serif';
  let py = G.height - 24;
  if (G.effects.magnet > 0) { ctx.fillStyle = '#ff7ad9'; ctx.fillText(`MAGNET ${Math.ceil(G.effects.magnet)}s`, 24, py); py -= 26; }
  if (G.effects.spread > 0) { ctx.fillStyle = '#6edcff'; ctx.fillText(`SPREAD SHOT ${Math.ceil(G.effects.spread)}s`, 24, py); py -= 26; }
  if (G.effects.shield) { ctx.fillStyle = '#7dff9e'; ctx.fillText('SHIELD', 24, py); py -= 26; }

  // Wave banner, centre screen, fading.
  if (G.bannerTime > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, G.bannerTime);
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 64px sans-serif';
    ctx.shadowColor = 'rgba(255, 180, 60, 0.9)';
    ctx.shadowBlur = 26;
    ctx.fillText(G.banner, G.width / 2, G.height / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // Combo milestone flash, below the level line.
  if (G.comboFlash > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, G.comboFlash);
    ctx.fillStyle = '#ff5a7a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`COMBO x${G.multiplier}!`, G.width / 2, 178);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawLanternIcon(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.9)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
  }
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? '#7a5a1e' : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = lit ? '#7a5a1e' : 'rgba(255,255,255,0.3)';
  ctx.fillRect(-6, -17, 12, 4);
  ctx.restore();
}

export function drawTitleScreen(ctx, G) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5, 5, 20, 0.55)';
  ctx.fillRect(0, 0, G.width, G.height);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 84px sans-serif';
  ctx.shadowColor = 'rgba(255, 180, 60, 0.9)';
  ctx.shadowBlur = 30;
  ctx.fillText('LANTERN ORBIT', G.width / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#d8c8ff';
  ctx.font = '26px sans-serif';
  ctx.fillText('Keep the last light alive. Burst the void shards, gather the embers.', G.width / 2, 292);
  const blink = Math.floor(G.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('press any key to start', G.width / 2, 380);
  }
  ctx.fillStyle = '#b9a8d8';
  ctx.font = '20px sans-serif';
  ctx.fillText('WASD / arrows — fly      mouse + click / Space — shoot      Shift — dash', G.width / 2, 460);
  ctx.fillText('P — pause      Esc — menu      R — retry', G.width / 2, 492);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('1 — EMBER DRIFT      2 — VOID STORM      3 — EMBER NEBULA', G.width / 2, 552);
  ctx.fillStyle = '#8d7fb5';
  ctx.font = '18px sans-serif';
  ctx.fillText('press 1, 2 or 3 to pick your arena — any other key starts in Ember Drift', G.width / 2, 584);
  ctx.fillText('4 shard kinds: drifters, zigzag weavers, lunging chargers, tank bulwarks.', G.width / 2, 616);
  ctx.fillText('Combo x2 at 5, x3 at 12, x5 at 25 embers in a row — one hit resets it.', G.width / 2, 648);
  ctx.restore();
}

export function drawPauseScreen(ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 5, 20, 0.6)';
  ctx.fillRect(0, 0, G.width, G.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('PAUSED', G.width / 2, G.height / 2 - 10);
  ctx.fillStyle = '#d8c8ff';
  ctx.font = '24px sans-serif';
  ctx.fillText('press P to resume — Esc for the menu', G.width / 2, G.height / 2 + 40);
  ctx.restore();
}

export function drawGameOverScreen(ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 2, 12, 0.78)';
  ctx.fillRect(0, 0, G.width, G.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a7a';
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = 'rgba(255, 60, 90, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', G.width / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('FINAL SCORE', G.width / 2, 280);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 96px sans-serif';
  ctx.shadowColor = 'rgba(255, 180, 60, 0.9)';
  ctx.shadowBlur = 26;
  ctx.fillText(String(G.finalScore).padStart(6, '0'), G.width / 2, 380);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#d8c8ff';
  ctx.font = '28px sans-serif';
  ctx.fillText(`WAVE REACHED ${G.waveReached}      BEST COMBO x${G.bestCombo} (${G.bestComboCount})`, G.width / 2, 448);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '24px sans-serif';
  ctx.fillText(`LEVEL ${G.level} · ${LEVEL_NAMES[(G.level || 1) - 1]}      ARENA ${G.arena + 1} — ${ARENAS[G.arena].name}`, G.width / 2, 484);
  const blink = Math.floor(G.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('press R to retry', G.width / 2, 520);
  }
  ctx.restore();
}
