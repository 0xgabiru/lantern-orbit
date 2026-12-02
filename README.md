# LANTERN ORBIT

![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![rank](https://make.fun/badge/best-arcade-game-20261201-2000/0xgabiru/lantern-orbit/rank.svg)
![reward](https://make.fun/badge/best-arcade-game-20261201-2000/0xgabiru/lantern-orbit/reward.svg)

An arcade game built for [make.fun — Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).

You pilot a small lantern-ship orbiting a dimming star. Collect embers falling from the star before it goes out, while blasting or dodging void shards. Survive as long as you can — lose all 3 lanterns and the run ends.

## What's new in v2

- **Three arenas** — EMBER DRIFT, VOID STORM, EMBER NEBULA. Pick one with keys 1-3 on the title screen; a new arena rotates in every 3 waves, each with its own sky, star colour and enemy mix.
- **Four shard kinds** — drifters (classic crystals), weavers (fast cyan zigzags), chargers (red darts that telegraph with an aim line, then lunge), bulwarks (big magenta hex tanks that split into drifters).
- **Ember levels** — collecting embers fills the meter under the score; a full meter upgrades your shots (single → twin → triple spread → rapid triple). Getting hit drops a level as well as a lantern.

## How to play

- **WASD / arrows** — move. **Mouse** — aim. **Click / Space** — shoot.
- **1 / 2 / 3** — pick your starting arena on the title screen.
- **Shift** — dash (brief invulnerability, cooldown).
- **P** — pause. **Esc** — menu. **R** — retry after game over.

Chain ember pickups to raise your combo multiplier up to x5; getting hit resets the combo and costs a lantern. Each wave is faster and denser than the last. Power-ups: MAGNET, SPREAD SHOT, SHIELD.

## Tech

Vanilla JavaScript + Canvas 2D, no libraries, no network. Sound is synthesised with WebAudio. Play it by serving `game/` from any static server and opening `game/index.html` in desktop Chrome.
