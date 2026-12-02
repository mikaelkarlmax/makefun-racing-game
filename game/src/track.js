// Ember Coast GP — the Coastal Loop circuit.
// A closed Catmull-Rom spline through hand-placed control points: a long start
// straight, a hairpin, an S-curve, a narrow bridge and a 90-degree corner, so the
// shape is recognisable from a single screenshot. The world is sampled into a
// dense polyline once; progress, off-track checks and AI steering all read it.
import { CONFIG } from './config.js';

// Control points of the centreline (world px, 2200 x 1500). Clockwise.
const CONTROL = [
  [350, 1150], [900, 1150], [1500, 1150], [1850, 1150],
  [2010, 1010], [2050, 800], [1960, 640], [1760, 590],
  [1600, 700], [1450, 640], [1300, 500], [1150, 350],
  [1000, 300], [800, 320], [600, 450], [450, 600],
  [350, 800], [300, 1000],
];
// Per-control-point half-widths: the bridge (points 12-13) is narrow.
const CONTROL_HALF_WIDTH = [
  58, 58, 58, 58, 58, 58, 58, 58, 58, 58, 58, 58, 37, 37, 58, 58, 58, 58,
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const w0 = CONTROL_HALF_WIDTH[i];
    const w1 = CONTROL_HALF_WIDTH[(i + 1) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const t = s / SAMPLES_PER_SEGMENT;
      const [x, y] = catmullRom(p0, p1, p2, p3, t);
      pts.push({ x, y, halfWidth: w0 + (w1 - w0) * t });
    }
  }
  // Cumulative distance along the loop, and tangent angle per sample.
  let total = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - pts[i].x;
    const dy = next.y - pts[i].y;
    const seg = Math.hypot(dx, dy);
    pts[i].dist = total;
    pts[i].angle = Math.atan2(dy, dx);
    pts[i].segLen = seg;
    total += seg;
  }
  return { points: pts, length: total };
}

const BUILT = buildSamples();

// Boost pads: two short stretches, as fractions of lap distance.
const BOOST_PADS = [
  { at: 0.16, label: 'BOOST' }, // start straight, just after the line
  { at: 0.62, label: 'BOOST' }, // exit of the S-curve
];

export function createTrack() {
  const { points, length } = BUILT;

  function nearestSample(x, y, hintIndex) {
    // Local search around the hint (cars move continuously), with a coarse
    // full scan fallback when the hint is stale (e.g. after a teleport).
    let best = hintIndex >= 0 ? hintIndex : 0;
    let bestD = Infinity;
    const scan = (from, to) => {
      for (let i = from; i < to; i += 1) {
        const idx = ((i % points.length) + points.length) % points.length;
        const dx = points[idx].x - x;
        const dy = points[idx].y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = idx; }
      }
    };
    if (hintIndex >= 0) {
      scan(hintIndex - 40, hintIndex + 40);
      if (bestD > 120 * 120) { bestD = Infinity; scan(0, points.length); }
    } else {
      scan(0, points.length);
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  function sampleAt(progress) {
    const p = ((progress % 1) + 1) % 1;
    const idx = Math.floor(p * points.length) % points.length;
    return points[idx];
  }

  function pointAtProgress(progress, lateral) {
    const s = sampleAt(progress);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle, halfWidth: s.halfWidth };
  }

  function onBoostPad(progress) {
    for (const pad of BOOST_PADS) {
      const d = Math.abs(progress - pad.at);
      if (d * length < CONFIG.boostPadLength / 2) return pad;
    }
    return null;
  }

  return {
    points,
    length,
    startPoint: points[0],
    startAngle: points[0].angle,
    nearestSample,
    sampleAt,
    pointAtProgress,
    onBoostPad,
    boostPads: BOOST_PADS,
  };
}
