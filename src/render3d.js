// 3D chase-cam view of the race (three.js). Same race state as the 2D view; the minimap stays 2D.
import * as THREE from "three";
import { HALF_WIDTH } from "./track.js";

function makeTrees(track) {
  const trees = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const b = track.bounds;
  for (let k = 0; k < 4000 && trees.length < 900; k++) {
    const x = b.minX - 600 + rand() * (b.maxX - b.minX + 1200);
    const y = b.minY - 600 + rand() * (b.maxY - b.minY + 1200);
    if (track.nearest(x, y).dist > HALF_WIDTH + 90) trees.push([x, y, 18 + rand() * 22]);
  }
  return trees;
}

function makeCar(color) {
  const car = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({ color });
  const dark = new THREE.MeshLambertMaterial({ color: "#151515" });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); car.add(m); return m; };
  add(new THREE.BoxGeometry(44, 8, 14), paint, 0, 8, 0); // body
  add(new THREE.BoxGeometry(16, 5, 8), paint, 28, 6, 0); // nose
  add(new THREE.BoxGeometry(5, 2, 30), paint, 35, 3, 0); // front wing
  add(new THREE.BoxGeometry(6, 9, 26), paint, -24, 15, 0); // rear wing
  add(new THREE.BoxGeometry(12, 7, 9), dark, -2, 14, 0); // cockpit
  const wheel = new THREE.CylinderGeometry(6.5, 6.5, 7, 14);
  for (const [x, z] of [[15, 13], [15, -13], [-16, 13], [-16, -13]]) add(wheel, dark, x, 6.5, z).rotation.x = Math.PI / 2;
  return car;
}

export function createRenderer3D(canvas, track, miniCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(pixelRatio);
  const scene = new THREE.Scene();
  const sky = new THREE.Color("#8ec5ff");
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 700, 2600);
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 2, 6000);
  scene.add(new THREE.HemisphereLight("#ffffff", "#2f5f30", 1.15));
  const sun = new THREE.DirectionalLight("#fff6e0", 1.5);
  sun.position.set(-600, 1200, -400);
  scene.add(sun);

  const b = track.bounds;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(b.maxX - b.minX + 8000, b.maxY - b.minY + 8000),
    new THREE.MeshLambertMaterial({ color: "#2f6d33" }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((b.minX + b.maxX) / 2, 0, (b.minY + b.maxY) / 2);
  scene.add(ground);

  // Track surface and kerbs as ribbons along the centerline.
  function ribbon(half, y, colorAt) {
    const N = track.N;
    const pos = new Float32Array((N + 1) * 6), col = new Float32Array((N + 1) * 6), idx = [];
    for (let k = 0; k <= N; k++) {
      const i = k % N, a = track.angle[i], nx = -Math.sin(a), nz = Math.cos(a), x = track.x[i], z = track.y[i];
      pos.set([x + nx * half, y, z + nz * half, x - nx * half, y, z - nz * half], k * 6);
      const c = colorAt(k);
      col.set([c.r, c.g, c.b, c.r, c.g, c.b], k * 6);
      if (k < N) { const v = k * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
  const red = new THREE.Color("#d3202a"), white = new THREE.Color("#f0f0f0"), asphalt = new THREE.Color("#45454c");
  scene.add(ribbon(HALF_WIDTH + 12, 0.6, (k) => (Math.floor(k / 2) % 2 ? red : white)));
  scene.add(ribbon(HALF_WIDTH, 1.2, () => asphalt));

  // Start/finish line
  const chk = document.createElement("canvas");
  chk.width = 16; chk.height = 128;
  const cx = chk.getContext("2d");
  for (let i = 0; i < 16; i += 8) for (let j = 0; j < 128; j += 8) { cx.fillStyle = ((i + j) / 8) % 2 ? "#111" : "#fff"; cx.fillRect(i, j, 8, 8); }
  const tex = new THREE.CanvasTexture(chk);
  tex.magFilter = THREE.NearestFilter;
  const lineGroup = new THREE.Group();
  const line = new THREE.Mesh(new THREE.PlaneGeometry(24, HALF_WIDTH * 2), new THREE.MeshBasicMaterial({ map: tex }));
  line.rotation.x = -Math.PI / 2;
  lineGroup.add(line);
  lineGroup.position.set(track.x[0], 1.8, track.y[0]);
  lineGroup.rotation.y = -track.angle[0];
  scene.add(lineGroup);

  // Ardennes forest
  const trees = makeTrees(track);
  const forest = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: "#1f5527" }), trees.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  trees.forEach(([x, z, r], i) => { s.set(r, r * 3, r); p.set(x, r * 1.5, z); m.compose(p, q, s); forest.setMatrixAt(i, m); });
  scene.add(forest);

  // Cars (built on first draw, matched to race.cars by index)
  let cars = null;

  // 2D minimap overlay
  const mctx = miniCanvas.getContext("2d");
  const path = new Path2D();
  path.moveTo(track.x[0], track.y[0]);
  for (let i = 1; i < track.N; i++) path.lineTo(track.x[i], track.y[i]);
  path.closePath();
  function drawMinimap(race) {
    const w = miniCanvas.clientWidth, h = miniCanvas.clientHeight;
    if (miniCanvas.width !== w * pixelRatio) { miniCanvas.width = w * pixelRatio; miniCanvas.height = h * pixelRatio; }
    mctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    mctx.clearRect(0, 0, w, h);
    const pad = 12, scale = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2) / (b.maxY - b.minY));
    mctx.save();
    mctx.translate((w - (b.maxX - b.minX) * scale) / 2, (h - (b.maxY - b.minY) * scale) / 2);
    mctx.scale(scale, scale);
    mctx.translate(-b.minX, -b.minY);
    mctx.strokeStyle = "rgba(255,255,255,0.8)";
    mctx.lineWidth = 3 / scale;
    mctx.stroke(path);
    for (const c of race.cars) {
      mctx.fillStyle = c.color;
      mctx.beginPath();
      mctx.arc(c.x, c.y, (c.isPlayer ? 6 : 4) / scale, 0, Math.PI * 2);
      mctx.fill();
      if (c.isPlayer) { mctx.strokeStyle = "#fff"; mctx.lineWidth = 2 / scale; mctx.stroke(); }
    }
    mctx.restore();
  }

  const camTarget = new THREE.Vector3(), look = new THREE.Vector3();
  let camAngle = null;
  let size = [0, 0];

  function draw(race, dt) {
    if (!cars) {
      cars = race.cars.map((c) => { const g = makeCar(c.color); scene.add(g); return g; });
    }
    race.cars.forEach((c, i) => { cars[i].position.set(c.x, 0, c.y); cars[i].rotation.y = -c.angle; });

    const pl = race.player;
    if (camAngle == null) camAngle = pl.angle;
    camAngle += Math.atan2(Math.sin(pl.angle - camAngle), Math.cos(pl.angle - camAngle)) * Math.min(1, dt * 4);
    camTarget.set(pl.x - Math.cos(camAngle) * 125, 60, pl.y - Math.sin(camAngle) * 125);
    if (camera.position.lengthSq() === 0) camera.position.copy(camTarget);
    camera.position.lerp(camTarget, Math.min(1, dt * 8));
    look.set(pl.x + Math.cos(camAngle) * 110, 8, pl.y + Math.sin(camAngle) * 110);
    camera.lookAt(look);

    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== size[0] || h !== size[1]) {
      size = [w, h];
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    drawMinimap(race);
  }

  return { draw };
}
