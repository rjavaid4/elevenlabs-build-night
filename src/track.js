// The circuit: a closed Catmull-Rom spline through control points, sampled into a centerline.
export const HALF_WIDTH = 80;

const CONTROL = [
  [480, 1900], [470, 1350], [500, 850], [700, 520], [1100, 420], [1500, 560],
  [1750, 900], [2150, 950], [2550, 650], [2950, 700], [3050, 1150], [2700, 1450],
  [2200, 1400], [1800, 1700], [1300, 2050], [800, 2200],
];
const PER_SEGMENT = 24;
const START_POINT = [472, 1290]; // start/finish line on the main straight; the whole grid fits behind it

// Must match the player's handling in game.js so the AI line is drivable.
const MAX_SPEED = 620;
const TURN = 2.6;
const AI_BRAKE = 800;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t +
    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}

export function buildTrack() {
  const n = CONTROL.length;
  let pts = [];
  let seg = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < PER_SEGMENT; j++) {
      pts.push(catmull(p0, p1, p2, p3, j / PER_SEGMENT));
      seg.push(i + j / PER_SEGMENT);
    }
  }
  // Rotate so sample 0 is the start/finish line.
  let best = 0, bestD = Infinity;
  pts.forEach(([x, y], i) => {
    const d = (x - START_POINT[0]) ** 2 + (y - START_POINT[1]) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  pts = pts.slice(best).concat(pts.slice(0, best));
  seg = seg.slice(best).concat(seg.slice(0, best));

  const N = pts.length;
  const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]);
  const cum = new Array(N).fill(0);
  for (let i = 1; i < N; i++) cum[i] = cum[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
  const L = cum[N - 1] + Math.hypot(x[0] - x[N - 1], y[0] - y[N - 1]);
  const angle = pts.map((_, i) => {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    return Math.atan2(y[b] - y[a], x[b] - x[a]);
  });
  // "Turn N" label: nearest control point (0 = main straight).
  const turn = seg.map((s) => Math.round(s) % n);

  // Fastest speed the player's car can carry through each sample, then a braking pass.
  const ds = L / N;
  const limit = angle.map((_, i) => {
    let turnSum = 0;
    for (let k = -3; k < 3; k++) {
      let d = angle[(i + k + 1 + N) % N] - angle[(i + k + N) % N];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      turnSum += Math.abs(d);
    }
    const radius = turnSum < 1e-6 ? 1e9 : (6 * ds) / turnSum;
    return Math.min(MAX_SPEED, (TURN * radius) / (1 + (0.35 * TURN * radius) / MAX_SPEED));
  });
  for (let pass = 0; pass < 2; pass++) {
    for (let i = N - 1; i >= 0; i--) {
      const next = limit[(i + 1) % N];
      limit[i] = Math.min(limit[i], Math.sqrt(next * next + 2 * AI_BRAKE * ds));
    }
  }

  function nearest(px, py, hint = -1, window = 40) {
    let bi = 0, bd = Infinity;
    const scan = (i) => {
      const d = (x[i] - px) ** 2 + (y[i] - py) ** 2;
      if (d < bd) { bd = d; bi = i; }
    };
    if (hint >= 0) for (let k = -window; k <= window; k++) scan((hint + k + N) % N);
    if (hint < 0 || Math.sqrt(bd) > 260) for (let i = 0; i < N; i++) scan(i);
    return { i: bi, dist: Math.sqrt(bd) };
  }

  function pointAt(s) {
    s = ((s % L) + L) % L;
    let lo = 0, hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] <= s) lo = mid; else hi = mid - 1;
    }
    const i = lo, j = (i + 1) % N;
    const segLen = (j === 0 ? L : cum[j]) - cum[i];
    const t = segLen > 0 ? (s - cum[i]) / segLen : 0;
    let da = angle[j] - angle[i];
    da = Math.atan2(Math.sin(da), Math.cos(da));
    return { x: x[i] + (x[j] - x[i]) * t, y: y[i] + (y[j] - y[i]) * t, angle: angle[i] + da * t, i };
  }

  const xs = x.concat(), ys = y.concat();
  const bounds = { minX: Math.min(...xs) - 200, maxX: Math.max(...xs) + 200, minY: Math.min(...ys) - 200, maxY: Math.max(...ys) + 200 };
  return { N, L, x, y, cum, angle, turn, limit, nearest, pointAt, bounds };
}
