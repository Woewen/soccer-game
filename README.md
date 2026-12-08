# 绿茵小将 — Green Striker

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Woewen/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Woewen/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A small, complete, original 5 v 5 arcade soccer game that runs in desktop Chrome from static files — no install, no network, no build step. Open `game/index.html` and play.

Red versus blue on a striped pitch. You control the red player with the gold ring (it follows the ball). Dribble up the pitch, pass to a teammate, shoot at the blue goal — first to 3 goals wins, or lead when the 90-second clock runs out. The blue goalkeeper tracks the ball and their defenders press; your teammates spread out for the pass.

## How to play

- **Arrow keys / WASD** — run with the ball (dribbling is a touch slower).
- **Z** — pass to the best-placed teammate. Control follows the ball, so a pass switches you to the receiver.
- **X or click** — shoot. Clicking shoots toward where you clicked; X shoots at the goal.
- **Enter** — kick off. **R** — restart from the title screen.
- **Win** — first to 3 goals, or ahead at full time. A goal pauses play for a celebration, then the team that conceded kicks off.

## Files

- `game/index.html` — the page; `game/src/` holds one job per file: `config` (tuning and colours), `world` (players, ball, rules, AI, clock), `render` (all the canvas painting), `input` (keyboard and mouse), `audio` (Web Audio bleeps), `shots` (staged screenshots), `main` (boot and loop).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — local static server for testing (`node serve.ts`, then http://localhost:8080).
- `shots.json` — the four staged screenshots and the `?shot=` scenes behind them.

All art is drawn on canvas in `render.js`, all sounds are made with the Web Audio API. No external images, fonts, or network requests.
