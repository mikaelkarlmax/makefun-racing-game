// Ember Coast GP — the minimap: the whole Coastal Loop shrunk into the
// top-right corner, with a dot per car (the player dot is white-ringed).
export function drawMinimap(ctx, track, cars, player, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  // World bounds: the track spans roughly x 280..2070, y 280..1170.
  const minX = 260;
  const minY = 260;
  const scale = Math.min((w - 24) / (2070 - 260), (h - 24) / (1170 - 260));
  const ox = x + 12 + ((w - 24) - (2070 - 260) * scale) / 2;
  const oy = y + 12 + ((h - 24) - (1170 - 260) * scale) / 2;
  const px = (wx) => ox + (wx - minX) * scale;
  const py = (wy) => oy + (wy - minY) * scale;

  ctx.beginPath();
  const pts = track.points;
  ctx.moveTo(px(pts[0].x), py(pts[0].y));
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(px(pts[i].x), py(pts[i].y));
  ctx.closePath();
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Start/finish tick on the minimap.
  const s = pts[0];
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(px(s.x) - 4, py(s.y) - 4, 8, 8);

  for (const car of cars) {
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car === player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = car.color;
    ctx.fill();
    if (car === player) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }
  ctx.restore();
}
