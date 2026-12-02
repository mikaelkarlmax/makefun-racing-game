// Ember Coast GP — drawing only: world, cars, particles, screens.
// The camera follows the player car; the HUD and minimap sit on top in
// screen space. All art is flat canvas shapes — no images, no fonts fetched.
import { CONFIG, CAR_MODELS } from './config.js';
import { drawHud, formatTime, roundRect } from './hud.js';
import { drawMinimap } from './minimap.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

const WORLD = { minX: 0, minY: 0, maxX: 2350, maxY: 1500 };

// Decorations placed once, deterministically (seeded shuffle, no Math.random
// at draw time): palm trees outside the track, grandstands by the straight.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const PALMS = (() => {
  const rand = mulberry32(20261202);
  const spots = [];
  for (let i = 0; i < 90; i += 1) {
    spots.push({ x: 80 + rand() * 2200, y: 80 + rand() * 1340 });
  }
  return spots;
})();

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  canvas.width = W;
  canvas.height = H;

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    if (car.shake > 0) {
      ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, -22 + 3, -11 + 4, 46, 24, 8);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#111111';
    for (const [wx, wy] of [[-14, -12], [14, -12], [-14, 12], [14, 12]]) {
      roundRect(ctx, wx - 5, wy - 3, 10, 6, 2);
      ctx.fill();
    }
    // Body: silhouette differs per model (comet long nose, turtle short).
    const nose = car.model === 'comet' ? 26 : car.model === 'turtle' ? 20 : 23;
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(nose, 0);
    ctx.lineTo(14, -11);
    ctx.lineTo(-20, -11);
    ctx.lineTo(-23, 0);
    ctx.lineTo(-20, 11);
    ctx.lineTo(14, 11);
    ctx.closePath();
    ctx.fill();
    // Racing stripe + cockpit + number.
    ctx.fillStyle = car.accent;
    ctx.fillRect(-6, -3, 26, 6);
    ctx.fillStyle = '#1b2a3a';
    roundRect(ctx, -8, -7, 14, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -16, 0);
    ctx.restore();
  }

  function drawTrack() {
    const pts = track.points;
    // Sea along the top edge + sand beach band. Drawn far past the world
    // bounds so the camera never shows void at the track's edges.
    ctx.fillStyle = '#1f7fc9';
    ctx.fillRect(-1200, -1200, 4750, 1460);
    ctx.fillStyle = '#e8d29a';
    ctx.fillRect(-1200, 250, 4750, 60);
    ctx.fillStyle = '#7fae62';
    ctx.fillRect(-1200, 310, 4750, 2390);
    // Grass mowing stripes for texture.
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 360; y < WORLD.maxY; y += 120) ctx.fillRect(-1200, y, 4750, 60);

    // Asphalt: wide dark stroke, then a slightly narrower inner stroke.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const trace = (width, style) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    trace(124, '#c94f43'); // kerb base (red shows at the edges)
    trace(116, '#ffffff'); // white kerb ring
    // Per-sample widths: draw the asphalt in short segments so the bridge
    // really narrows.
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#33363e';
      ctx.lineWidth = a.halfWidth * 2;
      ctx.stroke();
    }
    // Centre dashes.
    ctx.setLineDash([26, 30]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);

    // Red-white kerb blocks on the outside of the hairpin + S-curve.
    for (let i = 0; i < pts.length; i += 8) {
      const s = pts[i];
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      const edge = s.halfWidth + 4;
      ctx.fillStyle = (Math.floor(i / 8) % 2 === 0) ? '#e8442e' : '#ffffff';
      ctx.fillRect(s.x + nx * edge - 6, s.y + ny * edge - 6, 12, 12);
    }

    // Boost pads: chevrons across the track.
    for (const pad of track.boostPads) {
      const c = track.pointAtProgress(pad.at, 0);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = '#ffd23e';
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-14 + k * 0, -30);
        ctx.lineTo(6, -12);
        ctx.lineTo(-14, 6);
        ctx.lineTo(-14, -12);
        ctx.lineTo(-2, -12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Start/finish checker line across the track at sample 0.
    const s0 = pts[0];
    ctx.save();
    ctx.translate(s0.x, s0.y);
    ctx.rotate(s0.angle);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 12; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(-8 + row * 8, -58 + col * 10, 8, 10);
      }
    }
    ctx.restore();

    // Grandstands beside the start straight.
    ctx.fillStyle = '#8e44ad';
    roundRect(ctx, 700, 1240, 500, 46, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('EMBER COAST GRANDSTAND', 950, 1270);

    // Palm trees (skip any that land on the asphalt).
    for (const p of PALMS) {
      const near = track.nearestSample(p.x, p.y, -1);
      if (near.dist < 110) continue;
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(p.x - 3, p.y - 3, 6, 16);
      ctx.fillStyle = '#2f9e4f';
      for (let k = 0; k < 5; k += 1) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(a) * 12, p.y - 6 + Math.sin(a) * 8, 14, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawParticles(state) {
    // Tire marks: dark translucent short segments.
    ctx.lineCap = 'round';
    for (const m of state.tireMarks) {
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.strokeStyle = `rgba(20,20,20,${m.alpha})`;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    // Drift smoke: soft grey circles that grow and fade.
    for (const p of state.smoke) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230,230,230,${p.alpha})`;
      ctx.fill();
    }
  }

  function drawTitle(state, selectedModel) {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText('EMBER COAST GP', W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('3 laps · 6 cars · Coastal Loop — brake early, drift the hairpin', W / 2, 200);
    // Car cards.
    CAR_MODELS.forEach((model, i) => {
      const x = W / 2 - 540 + i * 360;
      const y = 260;
      const selected = model.id === selectedModel;
      ctx.fillStyle = selected ? 'rgba(255,210,62,0.25)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, x, y, 320, 240, 16);
      ctx.fill();
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.35)';
      ctx.stroke();
      // Mini car top-down.
      ctx.save();
      ctx.translate(x + 160, y + 90);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = model.color;
      ctx.beginPath();
      ctx.moveTo(52, 0); ctx.lineTo(28, -22); ctx.lineTo(-40, -22);
      ctx.lineTo(-46, 0); ctx.lineTo(-40, 22); ctx.lineTo(28, 22);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = model.accent;
      ctx.fillRect(-12, -6, 52, 12);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText(model.name, x + 160, y + 170);
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillStyle = '#c8d2de';
      ctx.fillText(model.tagline, x + 160, y + 200);
      ctx.fillStyle = '#ffd23e';
      ctx.font = '700 16px system-ui, sans-serif';
      const top = { comet: 730, falcon: 680, turtle: 620 }[model.id];
      ctx.fillText(`TOP ${Math.round(top * 0.42)} km/h · ${i + 1}`, x + 160, y + 226);
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('Click a car or press 1 / 2 / 3, then SPACE to race', W / 2, 560);
    ctx.fillStyle = '#c8d2de';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('Steer ← → / A D · Throttle ↑ / W · Brake ↓ / S · Drift SPACE · Pause P', W / 2, 600);
    ctx.fillText('Boost pads, off-track slowdown, rubber-band AI — the field stays close.', W / 2, 632);
    ctx.fillStyle = '#8b93a3';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Original game · canvas 2D · sounds synthesised in WebAudio · plays offline', W / 2, 700);
  }

  function drawFinish(state) {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
    ctx.fillRect(0, 0, W, H);
    const player = state.cars[0];
    const pos = state.positionOf(player);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISH — P${pos}/6`, W / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`Total ${formatTime(player.totalTimeMs)}   ·   Best lap ${formatTime(player.bestLapMs)}`, W / 2, 200);
    // Results table.
    const ordered = state.racePositions;
    ctx.font = '700 24px system-ui, monospace';
    ordered.forEach((row, i) => {
      const y = 270 + i * 44;
      ctx.fillStyle = row.car === player ? '#ffd23e' : '#ffffff';
      const time = row.car.finished ? formatTime(row.car.finishTimeMs) : 'DNF';
      ctx.fillText(`P${row.pos}   ${row.car.name.padEnd(6, ' ')}   ${row.car.model.toUpperCase().padEnd(7, ' ')}   ${time}`, W / 2, y);
    });
    ctx.fillStyle = '#c8d2de';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press R or SPACE to race again', W / 2, 590);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = '#c8d2de';
    ctx.fillText('Press P to resume · R to restart', W / 2, H / 2 + 34);
  }

  /** Paint one frame for the given screen. */
  function draw(state, screen, selectedModel) {
    const player = state.cars[0];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, W, H);
    // Camera: follow the player, look a little ahead, zoomed out enough to
    // read the track shape.
    const zoom = CONFIG.cameraZoom;
    const lookX = Math.cos(player.angle) * CONFIG.cameraLookAhead;
    const lookY = Math.sin(player.angle) * CONFIG.cameraLookAhead;
    const camX = player.x + lookX;
    const camY = player.y + lookY;
    ctx.setTransform(zoom, 0, 0, zoom, W / 2 - camX * zoom, H / 2 - camY * zoom);
    drawTrack();
    drawParticles(state);
    // Cars sorted so the player draws last (on top).
    const sorted = [...state.cars].sort((a, b) => (a === player ? 1 : b === player ? -1 : 0));
    for (const car of sorted) drawCar(car);
    // Back to screen space for HUD + minimap + overlays.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, selectedModel);
      return;
    }
    drawHud(ctx, W, H, {
      player,
      position: state.positionOf(player),
      race: state.race,
      bestLapMs: player.bestLapMs,
    });
    drawMinimap(ctx, track, state.cars, player, W - 176, 108, 158, 118);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_FINISH) drawFinish(state);
  }

  return { draw };
}
