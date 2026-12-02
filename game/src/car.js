// Ember Coast GP — race state: laps, positions, checkpoints, finish order.
// Progress is the nearest track sample; a lap counts only after the car has
// passed the 75% checkpoint, so cutting the start straight can never cheat.
import { CONFIG } from './config.js';

export function createRace(track, cars) {
  const race = {
    cars,
    timeMs: 0,
    countdownMs: CONFIG.countdownMs,
    state: 'countdown', // countdown | racing | finished
    results: [],
    lapTimes: new Map(),
  };

  function placeOnGrid() {
    // Two columns behind the line, player at the back of the front row.
    const order = [cars[1], cars[2], cars[0], cars[3], cars[4], cars[5]];
    order.forEach((car, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const behind = 60 + row * 62;
      const lateral = col === 0 ? -34 : 34;
      const p = track.pointAtProgress(-behind / track.length, lateral);
      car.x = p.x;
      car.y = p.y;
      car.angle = p.angle;
      car.velAngle = p.angle;
      car.speed = 0;
      car.progress = ((-behind / track.length) % 1 + 1) % 1;
      car.sampleIndex = Math.floor(car.progress * track.points.length);
      car.lap = 1;
      car.checkpointsPassed = 0;
    });
  }

  function totalProgress(car) {
    return (car.lap - 1) + car.progress;
  }

  function positions() {
    return [...cars]
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return totalProgress(b) - totalProgress(a);
      })
      .map((car, i) => ({ car, pos: i + 1 }));
  }

  function positionOf(car) {
    return positions().find((p) => p.car === car).pos;
  }

  function step(dt) {
    if (race.state === 'countdown') {
      race.countdownMs -= dt * 1000;
      if (race.countdownMs <= 0) {
        race.state = 'racing';
        race.timeMs = 0;
        for (const car of cars) car.lapStartTime = 0;
      }
      return;
    }
    if (race.state !== 'racing') return;
    race.timeMs += dt * 1000;

    for (const car of cars) {
      if (car.finished) continue;
      const near = track.nearestSample(car.x, car.y, car.sampleIndex);
      car.sampleIndex = near.index;
      const prev = car.progress;
      car.progress = near.index / track.points.length;
      // Passed the 75% checkpoint this step.
      if (prev < 0.75 && car.progress >= 0.75) car.checkpointsPassed = 1;
      if (prev < 0.5 && car.progress >= 0.5 && car.checkpointsPassed === 0) car.checkpointsPassed = 0;
      // Wrapped past the line with the checkpoint banked: lap counts.
      if (prev > 0.9 && car.progress < 0.1 && car.checkpointsPassed === 1) {
        const lapMs = race.timeMs - car.lapStartTime;
        car.lastLapMs = lapMs;
        if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
        car.lapStartTime = race.timeMs;
        car.checkpointsPassed = 0;
        car.lap += 1;
        if (car.lap > CONFIG.lapsToWin) {
          car.finished = true;
          car.finishTimeMs = race.timeMs;
          car.totalTimeMs = race.timeMs;
          race.results.push(car);
          if (race.results.length === cars.length) race.state = 'finished';
        }
      }
      car.totalTimeMs = race.timeMs;
    }
  }

  placeOnGrid();
  return { race, placeOnGrid, positions, positionOf, totalProgress, step };
}
