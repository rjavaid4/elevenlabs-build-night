// Draws the circuit, cars, and minimap on the canvas. The camera follows the player.
import { HALF_WIDTH } from "./track.js";

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext("2d");
  const path = new Path2D();
  path.moveTo(track.x[0], track.y[0]);
  for (let i = 1; i < track.N; i++) path.lineTo(track.x[i], track.y[i]);
  path.closePath();

  // Ardennes forest around Spa: trees anywhere that isn't too close to the track.
  const trees = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tb = track.bounds;
  for (let k = 0; k < 2500 && trees.length < 700; k++) {
    const tx = tb.minX - 400 + rand() * (tb.maxX - tb.minX + 800);
    const ty = tb.minY - 400 + rand() * (tb.maxY - tb.minY + 800);
    if (track.nearest(tx, ty).dist > HALF_WIDTH + 100) trees.push([tx, ty, 24 + rand() * 34]);
  }

  const cam = { x: track.x[0], y: track.y[0], ready: false };
  let dpr = 1, W = 0, H = 0;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  window.addEventListener("resize", resize);
  resize();

  function drawStartLine() {
    const a = track.angle[0];
    ctx.save();
    ctx.translate(track.x[0], track.y[0]);
    ctx.rotate(a);
    const sq = 10;
    for (let row = -HALF_WIDTH; row < HALF_WIDTH; row += sq) {
      for (let col = 0; col < 3; col++) {
        ctx.fillStyle = ((row / sq + col) & 1) ? "#111" : "#f4f4f4";
        ctx.fillRect(col * sq - 15, row, sq, sq);
      }
    }
    ctx.restore();
  }

  function drawCar(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = "#0b0b0b";
    for (const [wx, wy] of [[12, -12], [12, 12], [-13, -12], [-13, 12]]) ctx.fillRect(wx - 6, wy - 4, 12, 8);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(14, -6); ctx.lineTo(-18, -7); ctx.lineTo(-18, 7); ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(20, -13, 5, 26); // front wing
    ctx.fillRect(-24, -11, 6, 22); // rear wing
    ctx.beginPath(); ctx.ellipse(-2, 0, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (c.isPlayer) {
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(14, -6); ctx.lineTo(-18, -7); ctx.lineTo(-18, 7); ctx.lineTo(14, 6); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    ctx.font = "700 13px 'Titillium Web', system-ui, sans-serif";
    ctx.textAlign = "center";
    const label = c.isPlayer ? "YOU" : c.name.slice(0, 3).toUpperCase();
    ctx.fillStyle = c.isPlayer ? "#ffd400" : "rgba(255,255,255,0.85)";
    ctx.fillText(label, c.x, c.y - 26);
  }

  function drawMinimap(race) {
    const b = track.bounds, mw = 220, mh = 150, pad = 16;
    const scale = Math.min(mw / (b.maxX - b.minX), mh / (b.maxY - b.minY));
    const ox = W - mw - pad, oy = H - mh - pad - 8;
    ctx.save();
    ctx.fillStyle = "rgba(10,10,14,0.65)";
    ctx.fillRect(ox - 8, oy - 8, mw + 16, mh + 16);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.translate(-b.minX, -b.minY);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 3 / scale;
    ctx.stroke(path);
    for (const c of race.cars) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, (c.isPlayer ? 6 : 4) / scale, 0, Math.PI * 2);
      ctx.fill();
      if (c.isPlayer) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2 / scale; ctx.stroke(); }
    }
    ctx.restore();
  }

  function draw(race, dt) {
    const p = race.player;
    const tx = p.x + Math.cos(p.angle) * p.speed * 0.22;
    const ty = p.y + Math.sin(p.angle) * p.speed * 0.22;
    if (!cam.ready) { cam.x = tx; cam.y = ty; cam.ready = true; }
    const k = Math.min(1, dt * 4);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    const zoom = Math.max(0.55, Math.min(1.1, Math.min(W, H) / 900));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#2f6d33";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    const vw = W / zoom, vh = H / zoom, x0 = cam.x - vw / 2, y0 = cam.y - vh / 2, band = 140;
    ctx.fillStyle = "#2a6430";
    for (let y = Math.floor(y0 / band / 2) * band * 2; y < y0 + vh; y += band * 2) ctx.fillRect(x0, y, vw, band);
    for (const [tx, ty, r] of trees) {
      if (tx < x0 - r || tx > x0 + vw + r || ty < y0 - r || ty > y0 + vh + r) continue;
      ctx.fillStyle = "#1c4521"; ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#265a2b"; ctx.beginPath(); ctx.arc(tx - r * 0.25, ty - r * 0.25, r * 0.6, 0, Math.PI * 2); ctx.fill();
    }

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#d9d9d9"; ctx.lineWidth = HALF_WIDTH * 2 + 22; ctx.stroke(path);
    ctx.setLineDash([26, 26]); ctx.strokeStyle = "#d3202a"; ctx.stroke(path); ctx.setLineDash([]);
    ctx.strokeStyle = "#3a3a40"; ctx.lineWidth = HALF_WIDTH * 2; ctx.stroke(path);
    ctx.setLineDash([36, 44]); ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 3; ctx.stroke(path); ctx.setLineDash([]);
    drawStartLine();

    for (const c of race.cars) if (!c.isPlayer) drawCar(c);
    drawCar(p);
    ctx.restore();
    drawMinimap(race);
  }

  return { draw };
}
