# DOSSIER v2 — LANTERN ORBIT (best-arcade-game-20261201-2000)

## Diagnosis from round 1 (rank 1.224/4.301, 55,97%)

- v1 screenshots read as a calm screensaver: ~60% empty dark space, small
  ship, small scattered shards, no hit that reads as a hit (the cover
  explosion rendered as a grey smudge). Judge criteria 2 (depth) and 3
  (feel) were the weak ones; criterion 1 (readable HUD) was fine.
- Winners in this family win on content density + one twist readable in a
  screenshot. v2 answers exactly that, keeping the v1 core loop.

## What changed (v1 -> v2)

1. Three arenas (`game/src/arenas.js`, new file): EMBER DRIFT, VOID STORM,
   EMBER NEBULA. Pick with keys 1-3 on the title screen; a new arena
   rotates in every 3 waves. Each arena has its own sky, star colour,
   nebula wash and enemy mix.
2. Four shard kinds (`game/src/shards.js`, rewritten): drifter (classic
   violet crystal), weaver (cyan zigzag, 1 hp), charger (red dart that
   telegraphs 0.7s with a red aim line, then lunges at 640 px/s), bulwark
   (magenta hex, 5 hp, splits into 3 drifters). Score by kind:
   50 / 80 / 120 / 250 x multiplier.
3. Ember levels (`game/src/embers.js`, `game/src/ship.js`): collecting
   embers fills a meter; a full meter raises the ship level (max 4) and
   upgrades the shots: single -> twin -> triple spread -> rapid triple.
   A hit drops one level as well as a lantern and the combo.
4. Readability (`game/src/main.js`, `game/src/hud.js`): ship drawn 22%
   larger (radius 30 -> 36), thicker brighter bolts, bigger gold-white
   explosion flash (slow enough to read), floating score popups (+250),
   denser starfield (160 -> 260), drifting nebula clouds so the frame is
   never empty. HUD adds ARENA name, LVL + ember meter; title screen lists
   the 3 arenas; game over shows level + arena reached.
5. Sound (`game/src/audio.js`): level-up fanfare + charger telegraph blips.
6. Screenshots re-staged for v2 (all 4 new renders): cover = Void Storm
   bulwark burst with two chargers telegraphing; wave 1 = Ember Drift with
   weaver; power-up = Nebula shield + magnet with a lunging charger;
   game over = level 3, arena Void Storm.

## Files changed

- NEW: game/src/arenas.js
- REWRITTEN: game/src/shards.js, game/src/waves.js
- EDITED: game/src/main.js, game/src/ship.js, game/src/embers.js,
  game/src/hud.js, game/src/audio.js, main.ts, README.md
- UNCHANGED: game/index.html, serve.ts, vendor/makefun-game.ts, LICENSE
- NEW SCREENSHOTS: screenshots/1-cover.jpg, 2-wave1.jpg, 3-powerup.jpg,
  4-gameover.jpg (re-shot from the v2 code)

## Local verification (2 Des 2026, ~11:40 WIB)

- node --check: 8/8 file JS lolos (arenas, audio, embers, hud, main,
  shards, ship, waves).
- selfTest (30s scripted play di Chrome headless 131, via shots-driver):
  ok=true, notes kosong, skor 23.120 setelah 30 detik, wave 1, lives 3,
  combo 80, multiplier x5, dash ok, lethal hit -> gameover dengan
  finalScore == score (23.370). Console errors: none.
- main.ts run 2x byte-identical dossier: sha256
  59a4ba3df7bd37ef785d91584cd8dfa839d353bd7384d9ebbc93ba3a350079b2,
  457.553 byte, kedua run sama.
- Screenshot (1280x720, JPEG): 1-cover 84.796 byte, 2-wave1 65.797 byte,
  3-powerup 83.736 byte, 4-gameover 55.883 byte — semua < 256 KiB.
- Cover diperbaiki setelah review visual pertama: flash ledakan dikecilkan
  (radius*2.2 -> *1.6) supaya hex bulwark tetap terlihat, popup skor
  (+1250) diberi outline gelap supaya terbaca di atas flash terang.
  Re-shot dan dicek ulang: bulwark, popup, garis telegraph charger, dan
  twin bolts semua terbaca.
