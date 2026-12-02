// Ember Coast GP — boot and the one loop.
// Screens: title (pick a car) -> countdown lights -> race -> finish.
// ?shot=cover|start|drift|finish stages a screenshot scene instead of the
// loop and sets window.__shotReady. ?autopilot=1 drives the player car with
// the AI (used by the playtest). window.__game exposes live race state.
import { CONFIG, CAR_MODELS, AI_NAMES, AI_COLORS } from './config.js';
import { createTrack } from './track.js';
import { createCar, stepCarPhysics, resolveCarCollision } from './physics.js';
import { createRace } from './car.js';
import { aiDrive } from './ai.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_FINISH } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const TITLE_CARDS = CAR_MODELS.map((m, i) => ({
  model: m.id, x: 640 - 540 + i * 360, y: 260, w: 320, h: 240,
}));

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autopilot = params.get('autopilot') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();

function buildCars(modelId) {
  const model = CAR_MODELS.find((m) => m.id === modelId) || CAR_MODELS[1];
  const cars = [createCar({
    id: 'player', name: 'YOU', model: model.id, color: model.color,
    accent: model.accent, number: model.number, isPlayer: true, x: 0, y: 0, angle: 0,
  })];
  const aiModels = ['comet', 'turtle', 'falcon', 'comet', 'turtle'];
  for (let i = 0; i < 5; i += 1) {
    cars.push(createCar({
      id: `ai-${i}`, name: AI_NAMES[i], model: aiModels[i], color: AI_COLORS[i],
      accent: '#ffffff', number: 20 + i, isPlayer: false, x: 0, y: 0, angle: 0,
    }));
  }
  return cars;
}

function createGame(modelId) {
  const cars = buildCars(modelId);
  const raceApi = createRace(track, cars);
  const game = {
    track,
    state: {
      cars,
      race: raceApi.race,
      tireMarks: [],
      smoke: [],
      positionOf: (car) => raceApi.positionOf(car),
      get racePositions() { return raceApi.positions(); },
    },
    raceApi,
    resetRace,
    stepRace,
    stepCar,
    emitDriftEffects,
    forceFinish,
  };

  function resetRace() {
    const race = raceApi.race;
    race.state = 'countdown';
    race.countdownMs = CONFIG.countdownMs;
    race.timeMs = 0;
    race.results = [];
    for (const car of cars) {
      car.speed = 0;
      car.lap = 1;
      car.lapStartTime = 0;
      car.lastLapMs = 0;
      car.bestLapMs = 0;
      car.totalTimeMs = 0;
      car.finished = false;
      car.finishTimeMs = 0;
      car.checkpointsPassed = 0;
      car.boostTimer = 0;
    }
    game.state.tireMarks = [];
    game.state.smoke = [];
    raceApi.placeOnGrid();
  }

  function surfaceAt(car) {
    const near = track.nearestSample(car.x, car.y, car.sampleIndex);
    car.sampleIndex = near.index;
    car.progress = near.index / track.points.length;
    return { onTrack: near.dist <= track.points[near.index].halfWidth };
  }

  function stepCar(car, drive, dt) {
    const surface = surfaceAt(car);
    stepCarPhysics(car, drive, dt, surface);
    const pad = track.onBoostPad(car.progress);
    if (pad && car.boostTimer <= 0) car.boostTimer = 0.6;
    if (car.boostTimer > 0 && !pad) { /* boost keeps running out */ }
    if (car.drifting && Math.abs(car.speed) > 120) emitDriftEffects(car, dt);
    if (car.shake > 0) car.shake -= dt;
  }

  function emitDriftEffects(car, dt) {
    const marks = game.state.tireMarks;
    const rearX = car.x - Math.cos(car.angle) * 18;
    const rearY = car.y - Math.sin(car.angle) * 18;
    const px = -Math.sin(car.angle);
    const py = Math.cos(car.angle);
    for (const side of [-10, 10]) {
      const wx = rearX + px * side;
      const wy = rearY + py * side;
      marks.push({ x1: wx, y1: wy, x2: wx - Math.cos(car.velAngle) * car.speed * dt, y2: wy - Math.sin(car.velAngle) * car.speed * dt, alpha: 0.55 });
    }
    if (marks.length > 500) marks.splice(0, marks.length - 500);
    const smoke = game.state.smoke;
    smoke.push({ x: rearX, y: rearY, r: 6 + Math.random() * 6, alpha: 0.5, life: 0.7 });
    if (smoke.length > 120) smoke.splice(0, smoke.length - 120);
  }

  function updateParticles(dt) {
    for (const p of game.state.smoke) {
      p.r += 26 * dt;
      p.alpha -= dt * 0.7;
      p.life -= dt;
    }
    game.state.smoke = game.state.smoke.filter((p) => p.life > 0);
    for (const m of game.state.tireMarks) m.alpha = Math.max(0.12, m.alpha - dt * 0.012);
  }

  function stepRace(dt, autopilotAll) {
    const race = raceApi.race;
    if (race.state === 'countdown') {
      raceApi.step(dt);
      return;
    }
    if (race.state !== 'racing') return;
    const player = cars[0];
    const playerTotal = raceApi.totalProgress(player);
    const drives = cars.map((car) => {
      if (car.isPlayer && !autopilotAll) return null;
      return aiDrive(track, car, playerTotal, dt);
    });
    for (let i = 0; i < cars.length; i += 1) {
      if (drives[i]) stepCar(cars[i], drives[i], dt);
    }
    // Car-car collisions, pairwise.
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        resolveCarCollision(cars[i], cars[j]);
      }
    }
    updateParticles(dt);
    raceApi.step(dt);
  }

  function forceFinish() {
    const race = raceApi.race;
    const ordered = raceApi.positions();
    ordered.forEach((row, i) => {
      const car = row.car;
      if (!car.finished) {
        car.finished = true;
        car.finishTimeMs = race.timeMs + i * 900;
        car.totalTimeMs = car.finishTimeMs;
        race.results.push(car);
      }
    });
    race.state = 'finished';
  }

  return game;
}

function runShot(name) {
  const game = createGame('falcon');
  const scene = stageShot(name, game);
  const renderer = createRenderer(canvas, track);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, 'falcon');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  window.__game = game;
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  const renderer = createRenderer(canvas, track);
  let selectedModel = 'falcon';
  let game = createGame(selectedModel);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastCountdownSecond = 3;
  let fanfarePlayed = false;

  window.__game = game;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    game = createGame(selectedModel);
    window.__game = game;
    screen = SCREEN_COUNTDOWN;
    lastCountdownSecond = 3;
    fanfarePlayed = false;
    announce(`Race started in the ${selectedModel}. 3 laps, 6 cars.`);
  }

  function playerDrive() {
    return {
      throttle: input.throttle(),
      brake: input.brake(),
      steer: input.steer(),
      drift: input.drifting(),
    };
  }

  function handleActions() {
    const actions = input.takeActions();
    const mouse = input.mouse();
    if (screen === SCREEN_TITLE) {
      // Click a car card to pick it.
      if (mouse.clicked) {
        for (const card of TITLE_CARDS) {
          if (mouse.x >= card.x && mouse.x <= card.x + card.w && mouse.y >= card.y && mouse.y <= card.y + card.h) {
            selectedModel = card.model;
            audio.unlock();
          }
        }
      }
      if (actions & ACTION_CONFIRM) startRace();
    } else if (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Racing.');
      } else if (actions & ACTION_RESTART) startRace();
    } else if (screen === SCREEN_FINISH) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) startRace();
    }
  }

  function handleKeys(event) {
    if (screen !== SCREEN_TITLE) return;
    if (event.code === 'Digit1') selectedModel = 'comet';
    if (event.code === 'Digit2') selectedModel = 'falcon';
    if (event.code === 'Digit3') selectedModel = 'turtle';
  }
  window.addEventListener('keydown', handleKeys);

  function step() {
    const race = game.state.race;
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_PAUSED || screen === SCREEN_FINISH) return;
    // Countdown beeps.
    if (race.state === 'countdown') {
      const second = Math.ceil(race.countdownMs / 1000);
      if (second !== lastCountdownSecond && second >= 0) {
        lastCountdownSecond = second;
        audio.countdownBeep(second === 0);
      }
    }
    if (race.state === 'racing' || race.state === 'countdown') {
      if (autopilot) {
        game.stepRace(STEP, true);
      } else {
        // Player car driven by input; AI cars inside stepRace need the
        // player's drive too, so drive the player here first.
        if (race.state === 'racing') {
          game.stepCar(game.state.cars[0], playerDrive(), STEP);
        }
        game.stepRace(STEP, false);
        // stepRace re-drives AI only when drives[i] set; the player slot is
        // null for manual play, so the manual step above is the only one.
      }
      const player = game.state.cars[0];
      audio.update(Math.abs(player.speed) / CONFIG.topSpeed[player.model], player.drifting, race.state === 'racing');
      if (race.state === 'racing' && screen === SCREEN_COUNTDOWN) screen = SCREEN_PLAY;
      if (race.state === 'finished' && screen !== SCREEN_FINISH) {
        screen = SCREEN_FINISH;
        if (!fanfarePlayed) {
          fanfarePlayed = true;
          audio.finishFanfare();
        }
        announce(`Finished P${game.state.positionOf(player)} of 6. Total ${player.totalTimeMs} ms.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // Idle attract: keep the world visible behind the title.
    } else if (screen !== SCREEN_PAUSED && screen !== SCREEN_FINISH) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_PAUSED || screen === SCREEN_FINISH) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game.state, screen, selectedModel);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Coast GP. Pick a car, press Space to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
