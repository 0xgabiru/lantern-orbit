# LANTERN ORBIT

![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![rank](https://make.fun/badge/best-arcade-game-20261201-2000/0xgabiru/lantern-orbit/rank.svg)
![reward](https://make.fun/badge/best-arcade-game-20261201-2000/0xgabiru/lantern-orbit/reward.svg)

An arcade game built for [make.fun — Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).

You pilot a small lantern-ship orbiting a dimming star. Collect embers falling from the star before it goes out, while blasting or dodging void shards. Survive as long as you can — lose all 3 lanterns and the run ends.

## How to play

- **WASD / arrows** — move. **Mouse** — aim. **Click / Space** — shoot.
- **Shift** — dash (brief invulnerability, cooldown).
- **P** — pause. **Esc** — menu. **R** — retry after game over.

Chain ember pickups to raise your combo multiplier up to x5; getting hit resets the combo and costs a lantern. Each wave is faster and denser than the last. Power-ups: MAGNET, SPREAD SHOT, SHIELD.

## Tech

Vanilla JavaScript + Canvas 2D, no libraries, no network. Sound is synthesised with WebAudio. Play it by serving `game/` from any static server and opening `game/index.html` in desktop Chrome.
