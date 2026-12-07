# Emberfield Cup — Foxes vs Gulls

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ray5367/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ray5367/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original five-a-side soccer game for the make.fun bounty
**“Make the best soccer game”** (best-soccer-game-20261207-1600).
It runs offline in a desktop browser from static files, with no network request.

Built for the [make.fun bounty — Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).

## The game

Under the floodlights at Emberfield Park, the **Foxes** (ember orange) meet the
**Gulls** (sea teal) for three minutes of five-a-side soccer. Most goals when the
final whistle blows takes the cup.

- **A real match** — kickoff countdown, a 3:00 clock that runs to full time,
  goals with a celebration banner and a kickoff reset, throw-ins and goal kicks,
  and a full-time panel with the result and a restart.
- **Two teams of five** — a goalkeeper, two defenders, a midfielder and a forward
  each, with shirt numbers, formation play, pressing, shooting and diving keepers.
- **Ball physics** — friction, driven passes and shots, deflections off players,
  and bounces off the goalposts.
- **You control the Foxes** — the gold ring marks your player and follows the ball.
  Teammates hold their shape and support; the Gulls press, dribble and shoot.
- **Sound, synthesised** — kick thumps, post pings, the referee's whistle and a
  goal cheer, all built with WebAudio. No audio files.
- **Deterministic scenes** — `?shot=start|play|goal|end&seed=1` stages the kickoff,
  open play, a goal and the full-time whistle from the same seed every time.

## How to play

| Key / mouse | Does |
| --- | --- |
| WASD or arrow keys | Move your player (gold ring) |
| Click | Pass toward the pointer — or shoot, if you click far away |
| Space | Shoot at goal |
| Shift | Sprint |
| P | Pause |
| M | Mute |
| R | Restart the match |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (pitch, teams, tuning), `random.js` (seeded generator),
  `world.js` (the match: players, ball, goals, restarts, clock, AI),
  `input.js` (keyboard and mouse), `audio.js` (synth sounds),
  `render.js` (pitch, players, scoreboard, panels), `shots.js` (staged scenes),
  `main.js` (boot and the game loop).
- `screenshots/` — four real renders of the game's own code.
- `main.ts` — builds `/output` (game, screenshots, dossier.json) for the grader.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
