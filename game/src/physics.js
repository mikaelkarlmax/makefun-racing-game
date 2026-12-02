// Ember Coast GP — arcade car physics: one car, no dependencies.
// Speed is a scalar along the heading; drift (handbrake) keeps the heading
// turning while the velocity direction lags, which reads as a slide. Off-track
// and kerb zones cap speed; boost pads add speed. Collisions are soft circles.
import { CONFIG } from './config.js';

const CAR_LENGTH = 44;
const CAR_WIDTH = 22;

export function createCar(opts) {
  return {
    id: opts.id,
    name: opts.name,
    model: opts.model,
    color: opts.color,
    accent: opts.accent,
    number: opts.number,
    isPlayer: !!opts.isPlayer,
    x: opts.x,
    y: opts.y,
    angle: opts.angle,
    speed: 0,
    // velocity direction lags behind heading while drifting
    velAngle: opts.angle,
    drift: false,
    drifting: false,
    offTrack: false,
    onBoost: false,
    boostTimer: 0,
    progress: 0,
    sampleIndex: 0,
    lap: 1,
    lapStartTime: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    totalTimeMs: 0,
    finished: false,
    finishTimeMs: 0,
    checkpointsPassed: 0,
    // rubber-band + race state set by the race loop
    aiTargetSpeed: 0,
    shake: 0,
  };
}

/**
 * Advance one car a fixed step. `drive` is { throttle 0..1, brake 0..1,
 * steer -1..1, drift bool }. `surface` tells whether the car is on asphalt.
 */
export function stepCarPhysics(car, drive, dt, surface) {
  const top = CONFIG.topSpeed[car.model];
  const accel = CONFIG.accel[car.model];
  const grip = CONFIG.grip[car.model];
  const maxSpeed = surface.onTrack
    ? top
    : top * CONFIG.offTrackMaxFactor;
  const accelNow = surface.onTrack ? accel : accel * CONFIG.offTrackAccelFactor;

  car.drifting = drive.drift && Math.abs(car.speed) > 120;
  const gripNow = car.drifting ? grip * CONFIG.driftGripFactor : grip;
  const turnBoost = car.drifting ? CONFIG.driftTurnBoost : 1;

  // Steering: stronger at speed, capped so the car never spins on the spot.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const turnRate = 2.6 * speedFactor * turnBoost;
  car.angle += drive.steer * turnRate * dt * Math.sign(car.speed || 1);

  // Longitudinal: throttle, brake, drag, boost.
  if (drive.throttle > 0) car.speed += accelNow * drive.throttle * dt;
  if (drive.brake > 0) car.speed -= (accelNow * 1.6 + 240) * drive.brake * dt;
  car.speed -= car.speed * 0.35 * dt; // rolling drag
  if (car.boostTimer > 0) {
    car.speed += CONFIG.boostPadSpeed * dt * 2.2;
    car.boostTimer -= dt;
  }
  if (car.speed > maxSpeed + (car.boostTimer > 0 ? 160 : 0)) {
    car.speed = maxSpeed + (car.boostTimer > 0 ? 160 : 0);
  }
  if (car.speed < -140) car.speed = -140;

  // Velocity follows the heading, lagging while drifting (the slide).
  const blend = car.drifting ? 1 - Math.min(1, gripNow * dt * 0.55) : 1 - Math.min(1, gripNow * dt);
  let diff = car.angle - car.velAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  car.velAngle += diff * (1 - blend);

  car.x += Math.cos(car.velAngle) * car.speed * dt;
  car.y += Math.sin(car.velAngle) * car.speed * dt;
  car.offTrack = !surface.onTrack;
  car.onBoost = car.boostTimer > 0;
}

/** Soft circle push-apart for two cars; returns true when they touched. */
export function resolveCarCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 46;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Push apart, keep momentum: speeds are averaged, not damped per pair
  // (damping per pair would crush the whole pack's speed in one step).
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg;
  b.speed = avg;
  a.shake = 0.25;
  b.shake = 0.25;
  return true;
}

export const CAR_SIZE = { length: CAR_LENGTH, width: CAR_WIDTH };
