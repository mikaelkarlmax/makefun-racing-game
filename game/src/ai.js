// Ember Coast GP — AI drivers: chase a point ahead on the centreline, brake
// for curvature, and rubber-band gently toward the player so the field stays
// close for the whole race. The same driver steers the autopilot playtest.
import { CONFIG } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive input for one car this step. `playerProgress` is the player's total
 * progress (laps + fraction) for rubber-banding; pass null to disable it.
 */
export function aiDrive(track, car, playerProgress, dt) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.42;
  const aheadDist = car.sampleIndex + Math.round(lookAhead / (track.length / track.points.length));
  const target = track.points[((aheadDist % track.points.length) + track.points.length) % track.points.length];
  // A second, nearer point tells us how sharp the corner ahead is.
  const nearIdx = (car.sampleIndex + 26) % track.points.length;
  const near = track.points[nearIdx];
  const farIdx = (car.sampleIndex + 90) % track.points.length;
  const far = track.points[farIdx];
  const curvature = Math.abs(angleDiff(far.angle, near.angle));

  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  const steerErr = angleDiff(wantAngle, car.angle);
  const steer = Math.max(-1, Math.min(1, steerErr * 2.2));

  // Target speed: slow for sharp corners, flat out on straights.
  let targetSpeed = CONFIG.topSpeed[car.model];
  if (curvature > 0.55) targetSpeed *= 0.45;
  else if (curvature > 0.3) targetSpeed *= 0.65;
  else if (curvature > 0.15) targetSpeed *= 0.85;

  // Rubber-band: up to +-9% so a lone leader never vanishes and a backmarker
  // can still fight back. Only the AI gets it, never the player.
  if (!car.isPlayer && playerProgress !== null && playerProgress !== undefined) {
    const myTotal = (car.lap - 1) + car.progress;
    const gap = playerProgress - myTotal; // >0 means the AI trails
    const band = Math.max(-0.09, Math.min(0.09, gap * 0.35));
    targetSpeed *= 1 + band;
  }

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 60 ? 0.9 : 0;
  return { throttle, brake, steer, drift: false };
}
