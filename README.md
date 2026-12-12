# Emberwick Labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/debasedd/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/debasedd/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A complete, original 2D canvas maze game — **Emberwick Labyrinth** — built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200). No borrowed art, music, names or code: every pixel is drawn in canvas, every sound is synthesized in WebAudio.

## The game

A moonlit hedge garden, one lantern keeper, one brass key, one glowing exit gate.

- **Procedural mazes** — seeded recursive-backtracker gardens, braided with extra loops so there is always a risky shortcut and a safe long way round. Four named gardens grow from 17×13 to 29×19, then keep growing.
- **The key and the gate** — the exit is padlocked until you carry the brass key out of its dead-end. The gate throws a beacon of light so the way out is always worth finding.
- **A map that fills as you go** — the side panel charts only the ground you have walked, in gold ink, with landmarks marked once seen and a percent-charted counter.
- **Timed and counted** — every run shows its clock, step count, gems, hearts and best time; par times award up to three stars.
- **Moon wisps** — patrol the corridors and chase the lantern light up close. A touch costs a heart and +8 seconds and sends you back to the garden gate.
- **Moon gems** — scattered off the direct route for players who dare the detour.

Walk with `WASD` / arrow keys, or click any corridor to path-walk there. `P` pauses, `R` restarts the garden, `M` mutes.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only, no build step, no network requests: `game/index.html` and its ES modules under `game/src/` (`config`, `maze-gen`, `input`, `player`, `enemies`, `audio`, `render`, `hud`, `main` — one job each).

## Verify it

```sh
node logic-test.mjs        # 76 checks: solvability, collision, patrols, scoring
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see [LICENSE](LICENSE).
