// Ember Coast GP — screenshot scenes behind ?shot=cover|start|drift|finish.
// Each scene sets the real race state (no fake overlays): cars are placed on
// the track by progress, the race is stepped forward with the autopilot so
// tire marks and smoke are genuinely produced, and the frame is what a real
// game looks like at that moment. Deterministic: same shot, same frame.
import { CONFIG } from './config.js';
import { aiDrive } from './ai.js';
import { SCREEN_FINISH, SCREEN_PLAY, SCREEN_COUNTDOWN } from './render.js';

/** Place a car at a lap fraction with a lateral offset, facing the track. */
function placeAt(game, car, progress, lateral, speed) {
  const p = game.track.pointAtProgress(progress, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.velAngle = p.angle;
  car.speed = speed;
  car.progress = ((progress % 1) + 1) % 1;
  car.sampleIndex = Math.floor(car.progress * game.track.points.length);
  car.lap = 1 + Math.floor(progress);
  car.checkpointsPassed = progress % 1 > 0.75 ? 1 : 0;
}

/** Step the race forward with every car on autopilot for `seconds`. */
function autopilotSeconds(game, seconds) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i += 1) {
    game.stepRace(dt, true);
  }
}

export function stageShot(name, game) {
  const cars = game.state.cars;
  if (name === 'start') {
    // GO! just flashed: grid in place, race clock just started.
    game.resetRace();
    game.state.race.state = 'racing';
    game.state.race.timeMs = 120;
    for (const car of game.state.cars) car.lapStartTime = 0;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'drift') {
    // Lap 1 hairpin: player sliding with tire marks and smoke behind.
    game.resetRace();
    game.state.race.state = 'racing';
    game.state.race.timeMs = 3600;
    placeAt(game, cars[0], 0.24, -18, 560);
    cars[0].drifting = true;
    cars[0].lapStartTime = 0;
    placeAt(game, cars[1], 0.235, 22, 520);
    placeAt(game, cars[2], 0.245, -40, 500);
    placeAt(game, cars[3], 0.225, 40, 480);
    placeAt(game, cars[4], 0.21, 0, 460);
    placeAt(game, cars[5], 0.20, -30, 450);
    for (const car of cars) car.lap = 1;
    // Lay genuine tire marks + smoke behind the player by drifting briefly.
    const dt = 1 / 60;
    for (let i = 0; i < 55; i += 1) {
      const drive = aiDrive(game.track, cars[0], null, dt);
      drive.drift = true;
      drive.steer = -0.9;
      game.stepCar(cars[0], drive, dt);
      game.emitDriftEffects(cars[0], dt);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    // Across the line: results screen with position, total and best lap.
    game.resetRace();
    game.state.race.state = 'racing';
    game.state.race.timeMs = 42100;
    placeAt(game, cars[0], 0.995, -20, 300);
    placeAt(game, cars[1], 0.998, 20, 320);
    placeAt(game, cars[2], 0.985, -40, 280);
    placeAt(game, cars[3], 0.97, 30, 260);
    placeAt(game, cars[4], 0.955, 0, 240);
    placeAt(game, cars[5], 0.94, -25, 230);
    for (const car of cars) {
      car.lap = 3;
      car.checkpointsPassed = 1;
      car.lapStartTime = 28500;
      car.bestLapMs = 13650 + cars.indexOf(car) * 300;
    }
    autopilotSeconds(game, 2.5);
    // Force the finish screen with honest numbers if the pack has not all
    // crossed yet (the player did cross during the autopilot run).
    if (game.state.race.state !== 'finished') {
      game.forceFinish();
    }
    return { screen: SCREEN_FINISH };
  }
  // Default: cover — lap 2, the pack tight through the S-curve, HUD full,
  // drift smoke in the air.
  game.resetRace();
  game.state.race.state = 'racing';
  game.state.race.timeMs = 29000;
  placeAt(game, cars[0], 1.52, -14, 610);
  placeAt(game, cars[1], 1.55, 24, 600);
  placeAt(game, cars[2], 1.49, -42, 590);
  placeAt(game, cars[3], 1.58, 44, 580);
  placeAt(game, cars[4], 1.46, 6, 570);
  placeAt(game, cars[5], 1.61, -30, 560);
  for (const car of cars) {
    car.lap = 2;
    car.lapStartTime = 14200;
    car.bestLapMs = 13650;
    car.lastLapMs = 13650;
  }
  autopilotSeconds(game, 1.2);
  // A puff of drift smoke on the player for the cover's motion read.
  cars[0].drifting = true;
  for (let i = 0; i < 20; i += 1) game.emitDriftEffects(cars[0], 1 / 60);
  cars[0].drifting = false;
  return { screen: SCREEN_PLAY };
}
