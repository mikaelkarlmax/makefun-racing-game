[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/mikaelkarlmax/makefun-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/mikaelkarlmax/makefun-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# EMBER COAST GP — Make the Best Racing Game

A top-down arcade racer on an original coastal circuit. Three laps, six cars,
one shape you can recognise from a single screenshot: the Coastal Loop — a long
start straight, a sharp hairpin, an S-curve, a narrow bridge and a 90° corner,
with the sea on one side and the grandstand on the other.

## Play it

Serve `game/` with any static server (for example `node serve.ts`, then open
http://localhost:8080) and play offline — no network requests, no assets
beyond the files in `game/`.

- **Steer** ← → or A / D · **Throttle** ↑ or W · **Brake** ↓ or S
- **Drift / handbrake** SPACE (leaves tire marks + smoke)
- **Pause** P · **Restart** R

Pick one of three cars on the title screen — they genuinely play differently:

| Car | Top speed | Grip | Character |
| --- | --- | --- | --- |
| COMET | highest | lowest | Brave: fastest on the straight, loosest in corners |
| FALCON | balanced | balanced | Safe all-rounder |
| TURTLE | lowest | highest | Quick off the line, glued to the asphalt |

## What is in the race

- **3 laps vs 5 AI rivals** (6 cars), live positions P1–P6, lap counter, big
  speed readout in km/h, race timer, best lap, lap-progress bar and a minimap.
- **Corners that reward braking early**: the hairpin and the S-curve punish
  late braking; the bridge is narrow enough that two cars cannot pass side
  by side comfortably.
- **Drift** with tire marks and smoke, **boost pads** (start straight + S-curve
  exit), off-track slowdown on grass/sand, kerbs, soft car-car collisions
  with a small shake, and light AI rubber-banding so the field stays close
  for the whole race.
- **Countdown lights 3-2-1-GO**, a results screen (final position, total time,
  best lap) and restart.
- **Sound**: engine hum that follows speed, skid noise, countdown beeps and a
  finish fanfare — all synthesised in WebAudio, no audio files.

## Structure

Vanilla canvas 2D, no libraries. One job per file, named for what it does:

- `game/src/config.js` — tuning numbers + the three car models
- `game/src/track.js` — the Coastal Loop spline, progress + boost pads
- `game/src/physics.js` — car physics, drift, collisions
- `game/src/car.js` — race state: laps, checkpoints, positions, finish order
- `game/src/ai.js` — AI drivers + rubber-banding (also the autopilot)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/hud.js` — lap / speed / position / timer HUD + countdown lights
- `game/src/minimap.js` — circuit minimap with live car dots
- `game/src/render.js` — drawing: world, cars, particles, screens
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|start|drift|finish`)
- `game/src/main.js` — boot + game loop

`main.ts` at the repo root hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`.

## Screenshots

Real renders of the running game (1280×800 JPEG), staged with `?shot=`:

1. `1-cover.jpg` — lap 2, the pack tight through the S-curve, full HUD
2. `2-start.jpg` — GO! with the 6-car grid
3. `3-drift.jpg` — the hairpin, tire marks + smoke at speed
4. `4-finish.jpg` — across the checker line, results screen

## License

MIT — see `LICENSE`.
