// STARFALL: Outpost Zero — original sci-fi first-person wave shooter (three.js r187)
import * as THREE from 'three';

// =============================== UTIL ===============================
const $ = id => document.getElementById(id);
const rand = Math.random;
const rr = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const wr = mulberry32(4242);
const V = () => new THREE.Vector3();

// =============================== SETTINGS ===============================
const settings = Object.assign({ sens: 1, fov: 80, vol: 0.7, diff: 1 }, (() => { try { return JSON.parse(localStorage.getItem('starfall_settings') || '{}'); } catch (e) { return {}; } })());
function saveSettings(){ try { localStorage.setItem('starfall_settings', JSON.stringify(settings)); } catch (e) {} }
let best = 0; try { best = +localStorage.getItem('starfall_best') || 0; } catch (e) {}
const DIFF = [{ name: 'RECRUIT', dmg: 0.55, hp: 0.8 }, { name: 'VETERAN', dmg: 1, hp: 1 }, { name: 'NIGHTMARE', dmg: 1.6, hp: 1.25 }];

// =============================== RENDERER ===============================
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2b1840, 0.011);
const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.05, 900);
camera.rotation.order = 'YXZ';
scene.add(camera);

const wScene = new THREE.Scene();
const wCam = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 10);
wScene.add(new THREE.AmbientLight(0x8a7ab0, 1.4));
const wDir = new THREE.DirectionalLight(0xffe0c0, 2.2); wDir.position.set(1, 2, 1); wScene.add(wDir);
const wFlashLight = new THREE.PointLight(0x9fe9ff, 0, 3, 2); wFlashLight.position.set(0.2, -0.1, -0.8); wScene.add(wFlashLight);

window.addEventListener('resize', () => {
  const a = window.innerWidth / window.innerHeight;
  camera.aspect = a; camera.updateProjectionMatrix(); wCam.aspect = a; wCam.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =============================== TEXTURES ===============================
function canvasTex(w, h, draw, repeat){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.anisotropy = 4; return t;
}
const groundTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5a4a5e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 70 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v + 10},${v - 5},${v + 15},0.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(30,20,35,0.5)'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rr(-30, 30); y += rr(-30, 30); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 18; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 20; g.fillStyle = 'rgba(25,15,30,0.35)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(150,130,160,0.25)'; g.lineWidth = 2; g.stroke(); }
}, 28);
const panelTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3a3f4c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#272a33'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.strokeRect(w / 2 - 2, 2, 4, h - 4);
  g.fillStyle = '#4a505e'; for (let i = 0; i < 8; i++) { g.fillRect(12, 14 + i * 30, w / 2 - 26, 3); }
  g.fillStyle = '#ffb347'; g.fillRect(w / 2 + 14, h - 30, w / 2 - 28, 10);
  g.fillStyle = '#20232a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w / 2 + 26 + i * 26, 26, 5, 0, 7); g.fill(); }
});
const crateTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4b5361'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d18a2c'; for (let i = -4; i < 12; i++) { g.save(); g.translate(0, h - 36); g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 32, 36); g.lineTo(i * 32 + 16, 36); g.fill(); g.restore(); }
  g.fillStyle = '#20242c'; g.fillRect(0, h - 40, w, 4);
  g.strokeStyle = '#2a2f38'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#c9d6e8'; g.font = 'bold 28px monospace'; g.fillText('KR-' + (100 + Math.random() * 899 | 0), 24, 60);
});
const glowTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
glowTex.colorSpace = THREE.NoColorSpace;

// =============================== WORLD ===============================
const ARENA = 56;
const boxes = []; // colliders {minX,minY,minZ,maxX,maxY,maxZ}
const mats = {
  metal: new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.6, metalness: 0.5 }),
  crate: new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.7, metalness: 0.3 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x4d3b52, roughness: 0.95, flatShading: true }),
  wall: new THREE.MeshStandardMaterial({ color: 0x2a2d3a, roughness: 0.8, metalness: 0.4 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x0a3040, emissive: 0x5ce1ff, emissiveIntensity: 2.2 }),
  orange: new THREE.MeshStandardMaterial({ color: 0x3a2000, emissive: 0xffa030, emissiveIntensity: 2 }),
  crystal: new THREE.MeshStandardMaterial({ color: 0x2bd9c0, emissive: 0x1aa89a, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 }),
  rift: new THREE.MeshStandardMaterial({ color: 0x1a0020, emissive: 0xd23bff, emissiveIntensity: 2.6 }),
};
function addCollider(minX, minY, minZ, maxX, maxY, maxZ){ boxes.push({ minX, minY, minZ, maxX, maxY, maxZ }); }
function addBox(x, z, w, d, h, mat, y0 = 0, collide = true){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y0 + h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  if (collide) addCollider(x - w / 2, y0, z - d / 2, x + w / 2, y0 + h, z + d / 2);
  return m;
}
function clearOf(x, z, r){
  if (Math.hypot(x, z) < 15 + r) return false;
  if (Math.hypot(x, z - 40) < 7 + r) return false;
  for (const g of GATES) if (Math.hypot(x - g.x, z - g.z) < 9 + r) return false;
  for (const b of boxes) { if (x + r > b.minX - 1.2 && x - r < b.maxX + 1.2 && z + r > b.minZ - 1.2 && z - r < b.maxZ + 1.2) return false; }
  return Math.abs(x) < ARENA - 3 - r && Math.abs(z) < ARENA - 3 - r;
}
const GATES = [{ x: -44, z: -44 }, { x: 44, z: -44 }, { x: -46, z: 8 }, { x: 46, z: 8 }, { x: 0, z: -48 }];
const gateFx = [];
const animated = []; // {obj, fn}

function buildWorld(){
  // sky
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x07031a) }, mid: { value: new THREE.Color(0x3a1a52) }, hor: { value: new THREE.Color(0xc0527a) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(hor, mid, smoothstep(-0.05, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h)); gl_FragColor = vec4(c,1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), skyMat); sky.renderOrder = -10; scene.add(sky);
  const sp = new Float32Array(2400 * 3);
  for (let i = 0; i < 2400; i++) { const u = rand() * Math.PI * 2, v = rr(0.08, 1); const r = 700; const c = Math.sqrt(1 - v * v); sp[i * 3] = Math.cos(u) * c * r; sp[i * 3 + 1] = v * r; sp[i * 3 + 2] = Math.sin(u) * c * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xffffff, fog: false, transparent: true, opacity: 0.85, depthWrite: false })));
  // gas giant + moonlet
  const planetTex = canvasTex(512, 256, (g, w, h) => {
    for (let y = 0; y < h; y++) { const t = y / h; const b = Math.sin(t * 38 + Math.sin(t * 9) * 3) * 0.5 + 0.5; g.fillStyle = `rgb(${120 + b * 90 | 0},${70 + b * 50 | 0},${110 + b * 60 | 0})`; g.fillRect(0, y, w, 1); }
    g.fillStyle = 'rgba(255,200,150,0.35)'; g.beginPath(); g.ellipse(330, 150, 50, 20, 0, 0, 7); g.fill();
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(110, 48, 32), new THREE.MeshBasicMaterial({ map: planetTex, fog: false }));
  planet.position.set(-260, 210, -480); planet.rotation.z = 0.35; scene.add(planet);
  const ring = new THREE.Mesh(new THREE.RingGeometry(150, 230, 96), new THREE.MeshBasicMaterial({ color: 0xd9a6c8, side: THREE.DoubleSide, fog: false, transparent: true, opacity: 0.35, depthWrite: false }));
  ring.position.copy(planet.position); ring.rotation.set(1.25, 0.3, 0.35); scene.add(ring);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, fog: false }));
  moon.position.set(320, 260, -300); scene.add(moon);

  // lights
  scene.add(new THREE.HemisphereLight(0xa48ae0, 0x24142c, 1.3));
  const sun = new THREE.DirectionalLight(0xffd0b0, 2.6);
  sun.position.set(70, 110, 50); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 300 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0.05 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  groundTex.repeat.set(48, 48);
  // distant mesas
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + rr(-0.1, 0.1), d = rr(110, 170);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rr(8, 18), rr(14, 26), rr(14, 46), 7), mats.rock);
    m.position.set(Math.cos(a) * d, m.geometry.parameters.height / 2, Math.sin(a) * d); m.rotation.y = rr(0, 3); scene.add(m);
  }
  // perimeter walls with light strips
  const WALL = ARENA + 2;
  for (const [x, z, w, d] of [[0, -WALL, 2 * WALL + 4, 4], [0, WALL, 2 * WALL + 4, 4], [-WALL, 0, 4, 2 * WALL + 4], [WALL, 0, 4, 2 * WALL + 4]]) {
    addBox(x, z, w, d, 7, mats.wall);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w > d ? w : 0.3, 0.25, w > d ? 0.3 : d), mats.cyan);
    strip.position.set(x - Math.sign(x) * 2.05, 5.6, z - Math.sign(z) * 2.05); scene.add(strip);
  }
  // relay tower (center)
  addBox(0, 0, 7, 7, 3, mats.metal);
  addBox(0, 0, 4, 4, 14, mats.metal, 3);
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), mats.cyan); beacon.position.set(0, 19.5, 0); scene.add(beacon);
  animated.push({ obj: beacon, fn: (o, t) => { o.rotation.y = t * 0.8; o.position.y = 19.5 + Math.sin(t * 1.5) * 0.4; } });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 12, 0.2), mats.cyan); st.position.set(Math.cos(a) * 2.05, 9, Math.sin(a) * 2.05); scene.add(st); }
  // cover ring around tower
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; const x = Math.cos(a) * 11, z = Math.sin(a) * 11; const along = Math.abs(Math.cos(a)) > 0.5; addBox(x, z, along ? 1.2 : 6, along ? 6 : 1.2, 1.3, mats.metal); }
  addBox(-6, 11, 6, 1.2, 1.3, mats.metal); addBox(6, -11, 6, 1.2, 1.3, mats.metal);
  // pillars ring
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; addBox(Math.cos(a) * 26, Math.sin(a) * 26, 2.2, 2.2, 7.5, mats.metal); const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), mats.orange); cap.position.set(Math.cos(a) * 26, 7.6, Math.sin(a) * 26); scene.add(cap); }
  // rift gates (enemy spawns)
  for (const g of GATES) {
    const grp = new THREE.Group(); grp.position.set(g.x, 0, g.z); grp.rotation.y = Math.atan2(-g.x, -g.z);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 10, 40), mats.rift); ringM.position.y = 3.6; grp.add(ringM);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: 0xb23bff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    disc.position.y = 3.6; grp.add(disc);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2, 1.2), mats.rock); leg.position.set(s * 2.9, 0.6, 0); leg.rotation.z = s * 0.3; grp.add(leg); }
    scene.add(grp); gateFx.push({ disc, ringM, pulse: 0 });
    animated.push({ obj: ringM, fn: (o, t) => { o.rotation.z = t * 0.6; } });
  }
  // crate clusters
  let placed = 0;
  for (let tries = 0; tries < 600 && placed < 34; tries++) {
    const x = (wr() * 2 - 1) * (ARENA - 6), z = (wr() * 2 - 1) * (ARENA - 6);
    const s = 1.5 + wr() * 1.1;
    if (!clearOf(x, z, s + 1.5)) continue;
    addBox(x, z, s, s, s, mats.crate);
    if (wr() < 0.45) addBox(x + (wr() < 0.5 ? s : -s) * 1.02, z + rr(-0.3, 0.3), s, s, s * (0.7 + wr() * 0.3), mats.crate);
    if (wr() < 0.25) addBox(x, z, s * 0.8, s * 0.8, s * 0.8, mats.crate, s);
    placed++;
  }
  // long cover walls
  let walls = 0;
  for (let tries = 0; tries < 400 && walls < 10; tries++) {
    const x = (wr() * 2 - 1) * (ARENA - 10), z = (wr() * 2 - 1) * (ARENA - 10); const horiz = wr() < 0.5;
    if (!clearOf(x, z, 5)) continue;
    addBox(x, z, horiz ? 8 : 1.2, horiz ? 1.2 : 8, 1.25, mats.metal); walls++;
  }
  // crystal formations (solid)
  let crystals = 0;
  for (let tries = 0; tries < 400 && crystals < 12; tries++) {
    const x = (wr() * 2 - 1) * (ARENA - 6), z = (wr() * 2 - 1) * (ARENA - 6);
    if (!clearOf(x, z, 2.5)) continue;
    const grp = new THREE.Group(); grp.position.set(x, 0, z);
    const n = 3 + (wr() * 4 | 0);
    for (let k = 0; k < n; k++) { const h = 1.5 + wr() * 4; const c = new THREE.Mesh(new THREE.ConeGeometry(0.35 + wr() * 0.4, h, 5), mats.crystal); c.position.set(rr(-0.9, 0.9), h / 2 - 0.2, rr(-0.9, 0.9)); c.rotation.set(rr(-0.35, 0.35), rr(0, 3), rr(-0.35, 0.35)); c.castShadow = true; grp.add(c); }
    scene.add(grp); addCollider(x - 1.3, 0, z - 1.3, x + 1.3, 4, z + 1.3); crystals++;
  }
  // scattered rocks (decor only, small)
  for (let k = 0; k < 60; k++) {
    const x = rr(-ARENA, ARENA), z = rr(-ARENA, ARENA); if (!clearOf(x, z, 0.5)) continue;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.15, 0.4)), mats.rock); r.position.set(x, 0.1, z); r.castShadow = true; scene.add(r);
  }
}
buildWorld();

// =============================== NAV GRID (flow field) ===============================
const CELL = 2, G = Math.ceil(2 * ARENA / CELL);
const blocked = new Uint8Array(G * G);
for (let gz = 0; gz < G; gz++) for (let gx = 0; gx < G; gx++) {
  const x0 = -ARENA + gx * CELL, z0 = -ARENA + gz * CELL, pad = 0.45;
  for (const b of boxes) { if (b.minY > 1.5) continue; if (x0 + CELL > b.minX - pad && x0 < b.maxX + pad && z0 + CELL > b.minZ - pad && z0 < b.maxZ + pad) { blocked[gz * G + gx] = 1; break; } }
}
const flow = new Float32Array(G * G).fill(Infinity);
const cellOf = (x, z) => [clamp(Math.floor((x + ARENA) / CELL), 0, G - 1), clamp(Math.floor((z + ARENA) / CELL), 0, G - 1)];
const cellCenter = (gx, gz) => [-ARENA + (gx + 0.5) * CELL, -ARENA + (gz + 0.5) * CELL];
const heap = { a: [], push(i, d){ const a = this.a; a.push([d, i]); let k = a.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (a[p][0] <= a[k][0]) break; [a[p], a[k]] = [a[k], a[p]]; k = p; } }, pop(){ const a = this.a; const top = a[0]; const last = a.pop(); if (a.length) { a[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; k = m; } } return top; } };
let flowFrom = -1, flowTimer = 0;
function computeFlow(){
  flow.fill(Infinity); heap.a.length = 0;
  let [px, pz] = cellOf(P.pos.x, P.pos.z);
  const seeds = [];
  for (let r = 0; r < 4 && !seeds.length; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = px + dx, z = pz + dz; if (x < 0 || z < 0 || x >= G || z >= G) continue; if (!blocked[z * G + x]) seeds.push(z * G + x); }
  for (const s of seeds) { flow[s] = 0; heap.push(s, 0); }
  while (heap.a.length) {
    const [d, i] = heap.pop(); if (d > flow[i]) continue;
    const x = i % G, z = (i / G) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= G || nz >= G) continue;
      const ni = nz * G + nx; if (blocked[ni]) continue;
      if (dx && dz && (blocked[z * G + nx] || blocked[nz * G + x])) continue;
      const nd = d + (dx && dz ? 1.414 : 1); if (nd < flow[ni]) { flow[ni] = nd; heap.push(ni, nd); }
    }
  }
  flowFrom = pz * G + px;
}

// =============================== RAY HELPERS ===============================
function rayBox(ox, oy, oz, dx, dy, dz, b, maxT){
  let tmin = 0, tmax = maxT, t1, t2;
  if (Math.abs(dx) < 1e-9) { if (ox < b.minX || ox > b.maxX) return Infinity; } else { t1 = (b.minX - ox) / dx; t2 = (b.maxX - ox) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
  if (Math.abs(dy) < 1e-9) { if (oy < b.minY || oy > b.maxY) return Infinity; } else { t1 = (b.minY - oy) / dy; t2 = (b.maxY - oy) / dy; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
  if (Math.abs(dz) < 1e-9) { if (oz < b.minZ || oz > b.maxZ) return Infinity; } else { t1 = (b.minZ - oz) / dz; t2 = (b.maxZ - oz) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
  return tmin;
}
function rayWorld(o, d, maxT){
  let t = maxT;
  if (d.y < -1e-6) { const tg = -o.y / d.y; if (tg < t) t = tg; }
  for (const b of boxes) { const tb = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, b, t); if (tb < t) t = tb; }
  return t;
}
const _d = V();
function segClear(a, b){
  _d.subVectors(b, a); const len = _d.length(); if (len < 1e-4) return true; _d.divideScalar(len);
  for (const bx of boxes) { if (rayBox(a.x, a.y, a.z, _d.x, _d.y, _d.z, bx, len) < len - 0.05) return false; }
  return true;
}
function raySphere(o, d, c, r){
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z; const cc = ox * ox + oy * oy + oz * oz - r * r; const disc = b * b - cc;
  if (disc < 0) return Infinity; const s = Math.sqrt(disc); let t = -b - s; if (t < 0) t = -b + s; return t >= 0 ? t : Infinity;
}

// =============================== AUDIO ===============================
let AC = null, master = null, noiseBuf = null, droneGain = null, rechargeOsc = null, rechargeGain = null;
function initAudio(){
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = settings.vol; master.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ambient drone
    droneGain = AC.createGain(); droneGain.gain.value = 0; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(droneGain); droneGain.connect(master);
    for (const f of [55, 55.4, 82.5, 110.3]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = AC.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(lp); o.start(); }
    rechargeOsc = AC.createOscillator(); rechargeOsc.type = 'sine'; rechargeGain = AC.createGain(); rechargeGain.gain.value = 0; rechargeOsc.connect(rechargeGain); rechargeGain.connect(master); rechargeOsc.start();
  } catch (e) { AC = null; }
}
function noise(dur, vol, freq, type = 'lowpass', q = 1, delay = 0){
  if (!AC) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(f0, f1, dur, vol, type = 'square', delay = 0){
  if (!AC) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  rifle(){ noise(0.09, 0.35, 3200); tone(420, 90, 0.08, 0.12, 'sawtooth'); },
  scatter(){ noise(0.35, 0.7, 1400); tone(160, 40, 0.25, 0.3, 'square'); },
  rail(){ tone(2400, 180, 0.45, 0.25, 'sawtooth'); noise(0.3, 0.35, 5000, 'highpass'); tone(90, 40, 0.4, 0.3, 'sine'); },
  empty(){ tone(900, 700, 0.04, 0.12, 'square'); },
  reload(){ tone(300, 200, 0.06, 0.12, 'square'); tone(500, 700, 0.06, 0.12, 'square', 0.35); tone(220, 260, 0.08, 0.15, 'square', 0.7); },
  hit(){ tone(1400, 1100, 0.05, 0.12, 'triangle'); },
  kill(){ tone(700, 1400, 0.12, 0.16, 'triangle'); },
  head(){ tone(2000, 2600, 0.08, 0.15, 'triangle'); },
  bolt(){ tone(900, 300, 0.2, 0.08, 'sawtooth'); },
  orb(){ tone(200, 70, 0.5, 0.2, 'sawtooth'); },
  boom(){ noise(1.2, 0.9, 600); tone(110, 30, 0.9, 0.5, 'sine'); },
  pop(){ noise(0.15, 0.2, 2000, 'bandpass', 3); },
  shieldBreak(){ tone(800, 120, 0.5, 0.2, 'sawtooth'); noise(0.3, 0.2, 3000, 'highpass'); },
  hurt(){ noise(0.12, 0.25, 500); },
  melee(){ noise(0.12, 0.4, 900); tone(140, 60, 0.12, 0.25, 'square'); },
  throw(){ noise(0.15, 0.15, 1200, 'bandpass', 2); },
  pickup(){ tone(660, 990, 0.1, 0.12, 'triangle'); tone(990, 1320, 0.12, 0.12, 'triangle', 0.08); },
  step(){ noise(0.06, 0.05, 300); },
  screech(){ tone(rr(600, 900), rr(1400, 1900), 0.25, 0.05, 'sawtooth'); },
  wave(){ [330, 440, 554, 660].forEach((f, i) => tone(f, f, 0.5, 0.12, 'triangle', i * 0.12)); },
  clear(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.45, 0.14, 'triangle', i * 0.1)); },
  dead(){ [300, 240, 180, 120].forEach((f, i) => tone(f, f * 0.95, 0.6, 0.15, 'sawtooth', i * 0.18)); },
  swap(){ tone(260, 380, 0.07, 0.1, 'square'); },
  spawn(){ tone(120, 600, 0.6, 0.06, 'sine'); },
};

// =============================== INPUT ===============================
const keys = {}, pressed = {};
const mouse = { down: false, right: false, pressedL: false };
let locked = false;
window.addEventListener('keydown', e => {
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed[e.code] = true; keys[e.code] = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('mousedown', e => {
  if (state !== 'playing') return;
  if (e.button === 0) { mouse.down = true; mouse.pressedL = true; }
  if (e.button === 2) mouse.right = true;
});
window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; if (e.button === 2) mouse.right = false; });
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('wheel', e => { if (state === 'playing') switchWeapon((P.weapon + (e.deltaY > 0 ? 1 : 2)) % 3); }, { passive: true });
document.addEventListener('mousemove', e => {
  if (state !== 'playing' || !locked) return;
  const s = 0.0022 * settings.sens * zoomSensScale();
  P.yaw -= e.movementX * s; P.pitch -= e.movementY * s;
  P.pitch = clamp(P.pitch, -1.55, 1.55);
  P.swayX += e.movementX * 0.00025; P.swayY += e.movementY * 0.00025;
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && state === 'playing') pauseGame();
});
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; mouse.right = false; });
function requestLock(){ try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }

// =============================== PLAYER & WEAPONS ===============================
const WEAPONS = [
  { name: 'VK-9 PULSE RIFLE', auto: true, rate: 10, dmg: 15, head: 2.5, mag: 36, reserve: 252, maxRes: 360, reload: 1.9, spread0: 0.004, spreadPer: 0.0035, spreadMax: 0.035, kick: 0.010, kickYaw: 0.004, pellets: 1, range: 150, fall0: 30, fall1: 70, fallMin: 0.6, adsFov: 52, tracer: 0x66e0ff, snd: 'rifle' },
  { name: 'HX SCATTER CANNON', auto: false, rate: 1.3, dmg: 11, head: 1.5, mag: 8, reserve: 40, maxRes: 64, reload: 2.4, spread0: 0.075, spreadPer: 0, spreadMax: 0.075, kick: 0.055, kickYaw: 0.01, pellets: 10, range: 50, fall0: 8, fall1: 26, fallMin: 0.3, adsFov: 64, tracer: 0xffa040, snd: 'scatter' },
  { name: 'LANCE-7 RAIL RIFLE', auto: false, rate: 0.9, dmg: 130, head: 2.2, mag: 5, reserve: 20, maxRes: 30, reload: 2.7, spread0: 0, spreadPer: 0, spreadMax: 0, kick: 0.065, kickYaw: 0, pellets: 1, range: 300, fall0: 300, fall1: 400, fallMin: 1, adsFov: 22, pierce: true, tracer: 0xff4df0, snd: 'rail' },
];
const P = {
  pos: new THREE.Vector3(0, 0, 40), vel: V(), yaw: 0, pitch: 0, onGround: true,
  shield: 100, health: 100, shieldDelay: 0, alive: true,
  weapon: 0, ammo: WEAPONS.map(w => ({ mag: w.mag, res: w.reserve })), grenades: 2,
  switchT: 0, reloadT: 0, nextShot: 0, shotIndex: 0, lastShot: -9, meleeT: 0, nadeT: 0,
  recoil: 0, recoilYaw: 0, swayX: 0, swayY: 0, bobT: 0, stepT: 0, kick: 0, trauma: 0, adsT: 0,
  score: 0, kills: 0, heads: 0, fired: 0, hits: 0,
};
const zoomSensScale = () => Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(settings.fov) / 2);
function eyePos(out){ return out.set(P.pos.x, P.pos.y + 1.62, P.pos.z); }
function syncAim(){ eyePos(camera.position); camera.rotation.set(P.pitch + P.recoil, P.yaw + P.recoilYaw, 0); camera.updateMatrixWorld(); }

// viewmodels
const gunMat = new THREE.MeshStandardMaterial({ color: 0x2c313b, roughness: 0.45, metalness: 0.75 });
const gunMat2 = new THREE.MeshStandardMaterial({ color: 0x4f5766, roughness: 0.5, metalness: 0.6 });
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.9 });
const armMat = new THREE.MeshStandardMaterial({ color: 0x3c4a3a, roughness: 0.8, metalness: 0.2 });
function part(geo, mat, x, y, z, parent){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
function glowMatOf(c){ return new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 2.5 }); }
function buildGun(i){
  const g = new THREE.Group();
  if (i === 0) {
    part(new THREE.BoxGeometry(0.085, 0.11, 0.56), gunMat, 0, 0, -0.08, g);
    part(new THREE.BoxGeometry(0.07, 0.05, 0.3), gunMat2, 0, 0.075, -0.05, g);
    const b = part(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 10), gunMat2, 0, 0.01, -0.46, g); b.rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(0.09, 0.02, 0.32), glowMatOf(0x5ce1ff), 0, -0.02, -0.12, g);
    const mg = part(new THREE.BoxGeometry(0.06, 0.16, 0.08), gunMat2, 0, -0.12, -0.08, g); mg.rotation.x = 0.25;
    part(new THREE.BoxGeometry(0.05, 0.13, 0.06), gunMat, 0, -0.1, 0.12, g).rotation.x = -0.3;
    part(new THREE.BoxGeometry(0.03, 0.03, 0.03), glowMatOf(0xff4df0), 0, 0.11, 0.05, g);
    g.userData.muzzle = new THREE.Vector3(0, 0.01, -0.6);
  } else if (i === 1) {
    part(new THREE.BoxGeometry(0.13, 0.14, 0.52), gunMat, 0, 0, -0.06, g);
    for (const s of [-1, 1]) { const b = part(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 12), gunMat2, s * 0.034, 0.03, -0.44, g); b.rotation.x = Math.PI / 2; }
    part(new THREE.BoxGeometry(0.15, 0.05, 0.2), glowMatOf(0xffa030), 0, -0.07, -0.25, g);
    part(new THREE.BoxGeometry(0.06, 0.14, 0.07), gunMat, 0, -0.12, 0.1, g).rotation.x = -0.3;
    part(new THREE.BoxGeometry(0.1, 0.06, 0.16), gunMat2, 0, 0.09, 0, g);
    g.userData.muzzle = new THREE.Vector3(0, 0.03, -0.63);
  } else {
    part(new THREE.BoxGeometry(0.08, 0.1, 0.7), gunMat, 0, 0, -0.12, g);
    const b = part(new THREE.BoxGeometry(0.035, 0.035, 0.5), gunMat2, 0, 0.0, -0.6, g);
    for (let k = 0; k < 4; k++) { const r = part(new THREE.TorusGeometry(0.045, 0.012, 6, 16), glowMatOf(0xff4df0), 0, 0, -0.42 - k * 0.09, g); r.userData.coil = k; }
    part(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10), gunMat2, 0, 0.09, -0.1, g).rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(0.05, 0.14, 0.06), gunMat, 0, -0.11, 0.1, g).rotation.x = -0.3;
    void b; g.userData.muzzle = new THREE.Vector3(0, 0, -0.87);
  }
  // hands / sleeves
  part(new THREE.BoxGeometry(0.07, 0.08, 0.1), gloveMat, 0.0, -0.1, 0.1, g);
  const sl = part(new THREE.BoxGeometry(0.1, 0.1, 0.45), armMat, 0.04, -0.14, 0.38, g); sl.rotation.x = 0.2;
  part(new THREE.BoxGeometry(0.08, 0.07, 0.11), gloveMat, -0.02, -0.06, -0.3, g);
  const sl2 = part(new THREE.BoxGeometry(0.1, 0.1, 0.5), armMat, -0.12, -0.16, -0.05, g); sl2.rotation.set(0.15, -0.7, 0);
  g.scale.setScalar(0.62); g.visible = false; wScene.add(g); return g;
}
const guns = [buildGun(0), buildGun(1), buildGun(2)];
const flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xaef4ff, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
flashSprite.scale.set(0.26, 0.26, 1); flashSprite.visible = false; wScene.add(flashSprite);
const GUN_HIP = new THREE.Vector3(0.16, -0.155, -0.36), GUN_ADS = new THREE.Vector3(0, -0.078, -0.27);

// =============================== FX ===============================
const MAXP = 2500;
const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pBase = new Float32Array(MAXP * 3), pVel = new Float32Array(MAXP * 3), pLife = new Float32Array(MAXP), pMax = new Float32Array(MAXP), pGrav = new Float32Array(MAXP);
for (let i = 0; i < MAXP; i++) pPos[i * 3 + 1] = -999;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.22, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
particles.frustumCulled = false; scene.add(particles);
let pNext = 0;
const _c = new THREE.Color();
function emit(pos, n, color, speed, life, grav = 9, spread = 1, dir = null){
  _c.set(color);
  for (let k = 0; k < n; k++) {
    const i = pNext; pNext = (pNext + 1) % MAXP;
    pPos[i * 3] = pos.x; pPos[i * 3 + 1] = pos.y; pPos[i * 3 + 2] = pos.z;
    let vx = rr(-1, 1), vy = rr(-1, 1), vz = rr(-1, 1); const l = Math.hypot(vx, vy, vz) || 1; const s = speed * rr(0.3, 1);
    vx = vx / l * spread; vy = vy / l * spread; vz = vz / l * spread;
    if (dir) { vx += dir.x; vy += dir.y; vz += dir.z; }
    pVel[i * 3] = vx * s; pVel[i * 3 + 1] = vy * s; pVel[i * 3 + 2] = vz * s;
    pBase[i * 3] = _c.r; pBase[i * 3 + 1] = _c.g; pBase[i * 3 + 2] = _c.b;
    pLife[i] = pMax[i] = life * rr(0.6, 1.2); pGrav[i] = grav;
  }
}
function updateParticles(dt){
  for (let i = 0; i < MAXP; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    pVel[i * 3 + 1] -= pGrav[i] * dt;
    const drag = Math.max(0, 1 - 1.5 * dt); pVel[i * 3] *= drag; pVel[i * 3 + 2] *= drag;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pVel[i * 3 + 1] *= -0.3; }
    const f = pLife[i] / pMax[i];
    pCol[i * 3] = pBase[i * 3] * f; pCol[i * 3 + 1] = pBase[i * 3 + 1] * f; pCol[i * 3 + 2] = pBase[i * 3 + 2] * f;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
// tracers
const tracerGeo = new THREE.BoxGeometry(1, 1, 1); tracerGeo.translate(0, 0, -0.5);
const tracers = [];
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.userData.t = 0; scene.add(m); tracers.push(m); }
let tracerNext = 0;
function tracer(a, b, color, width = 0.03, life = 0.07){
  const m = tracers[tracerNext]; tracerNext = (tracerNext + 1) % tracers.length;
  const len = a.distanceTo(b); if (len < 0.1) return;
  m.position.copy(a); m.lookAt(b); m.scale.set(width, width, len);
  m.material.color.set(color); m.material.opacity = 1; m.visible = true; m.userData.t = life; m.userData.max = life;
}
function updateTracers(dt){ for (const m of tracers) { if (!m.visible) continue; m.userData.t -= dt; if (m.userData.t <= 0) { m.visible = false; continue; } m.material.opacity = m.userData.t / m.userData.max; } }
// lights for flashes (fixed count = no shader recompiles)
const muzzleLight = new THREE.PointLight(0x9fe9ff, 0, 14, 2); scene.add(muzzleLight);
const boomLights = [new THREE.PointLight(0xff9a40, 0, 26, 2), new THREE.PointLight(0xff9a40, 0, 26, 2)];
for (const l of boomLights) { l.position.set(0, -50, 0); scene.add(l); }
let boomNext = 0;
function flashLight(pos, intensity, color){ const l = boomLights[boomNext]; boomNext = (boomNext + 1) % boomLights.length; l.position.copy(pos); l.position.y += 1; l.intensity = intensity; l.color.set(color); }

// =============================== ENEMIES ===============================
const EDEF = {
  skitter: { hp: 40, barrier: 0, speed: 7.2, radius: 0.5, eye: 0.6, score: 100, name: 'SKITTER',
    hit: [{ y: 0.5, f: -0.05, r: 0.55 }, { y: 0.62, f: 0.55, r: 0.3, head: true }] },
  lancer: { hp: 90, barrier: 60, speed: 4.4, radius: 0.55, eye: 2.0, score: 200, name: 'LANCER',
    hit: [{ y: 1.3, f: 0, r: 0.5 }, { y: 0.55, f: 0, r: 0.35 }, { y: 2.05, f: 0.1, r: 0.25, head: true }] },
  hulk: { hp: 420, barrier: 0, speed: 2.7, radius: 1.0, eye: 2.6, score: 500, name: 'BEHEMOTH',
    hit: [{ y: 1.6, f: 0, r: 1.0 }, { y: 0.7, f: 0, r: 0.65 }, { y: 2.7, f: 0.35, r: 0.4, head: true }] },
};
function eMat(color, emissive = 0x000000, ei = 0){ return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, roughness: 0.45, metalness: 0.35 }); }
function shadowAll(g){ g.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); }
function buildSkitter(){
  const g = new THREE.Group(); const skin = eMat(0x2a1730, 0xff2266, 0); const glow = eMat(0x200000, 0xff8a1a, 3);
  const body = part(new THREE.SphereGeometry(0.5, 14, 10), skin, 0, 0.5, -0.05, g); body.scale.set(1, 0.65, 1.35);
  const head = part(new THREE.SphereGeometry(0.3, 12, 8), skin, 0, 0.6, 0.55, g); head.scale.set(1.1, 0.8, 1);
  for (const [x, y] of [[-0.12, 0.68], [0.12, 0.68], [0, 0.56]]) part(new THREE.SphereGeometry(0.07, 8, 6), glow, x, y, 0.8, g);
  const spine = part(new THREE.ConeGeometry(0.12, 0.5, 6), skin, 0, 0.85, -0.2, g); spine.rotation.x = -0.6;
  const legs = [];
  for (let k = 0; k < 6; k++) {
    const side = k < 3 ? -1 : 1, idx = k % 3; const pivot = new THREE.Group(); pivot.position.set(side * 0.35, 0.5, -0.35 + idx * 0.35); g.add(pivot);
    const leg = part(new THREE.BoxGeometry(0.65, 0.07, 0.07), skin, side * 0.3, 0.1, 0, pivot); leg.rotation.z = side * -0.5;
    const tip = part(new THREE.BoxGeometry(0.07, 0.55, 0.07), skin, side * 0.6, -0.2, 0, pivot); void tip;
    legs.push({ pivot, side, phase: idx * 2.1 + (side > 0 ? Math.PI : 0) });
  }
  for (const s of [-1, 1]) { const m = part(new THREE.ConeGeometry(0.05, 0.3, 5), skin, s * 0.14, 0.48, 0.85, g); m.rotation.x = Math.PI / 2.2; }
  shadowAll(g); return { group: g, skin, legs, glow };
}
function buildLancer(){
  const g = new THREE.Group(); const skin = eMat(0x2f4a55, 0x55ffd0, 0); const armor = eMat(0x6b5a8a); const glow = eMat(0x001018, 0x6af7ff, 3.2);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.22, 1.05, 0); g.add(hip);
    const thigh = part(new THREE.BoxGeometry(0.17, 0.55, 0.2), armor, 0, -0.25, 0.08, hip); thigh.rotation.x = -0.35;
    const shin = part(new THREE.BoxGeometry(0.13, 0.6, 0.13), skin, 0, -0.7, -0.05, hip); shin.rotation.x = 0.35;
    part(new THREE.BoxGeometry(0.2, 0.06, 0.32), armor, 0, -1.0, 0.06, hip);
    legs.push({ pivot: hip, side: s, phase: s > 0 ? Math.PI : 0 });
  }
  const torso = part(new THREE.CylinderGeometry(0.36, 0.24, 0.9, 8), armor, 0, 1.5, 0, g); torso.scale.z = 0.7;
  part(new THREE.CylinderGeometry(0.1, 0.12, 0.25, 6), skin, 0, 2.0, 0.02, g);
  const head = part(new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), skin, 0, 2.15, 0.12, g); head.rotation.x = 1.25;
  part(new THREE.BoxGeometry(0.26, 0.05, 0.12), glow, 0, 2.17, 0.27, g);
  const crest = part(new THREE.ConeGeometry(0.08, 0.6, 4), armor, 0, 2.35, -0.15, g); crest.rotation.x = -1.0;
  for (const s of [-1, 1]) { const fin = part(new THREE.BoxGeometry(0.05, 0.45, 0.35), armor, s * 0.42, 1.85, -0.05, g); fin.rotation.z = s * 0.5; }
  const arm = new THREE.Group(); arm.position.set(0.38, 1.75, 0.05); g.add(arm);
  part(new THREE.BoxGeometry(0.12, 0.5, 0.12), skin, 0, -0.22, 0.05, arm);
  const caster = part(new THREE.BoxGeometry(0.14, 0.14, 0.6), armor, 0, -0.42, 0.3, arm); void caster;
  part(new THREE.SphereGeometry(0.08, 8, 6), glow, 0, -0.42, 0.62, arm);
  const arm2 = part(new THREE.BoxGeometry(0.11, 0.6, 0.11), skin, -0.4, 1.45, 0.05, g); arm2.rotation.z = 0.15;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 18, 12), new THREE.MeshBasicMaterial({ color: 0x6ae8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  shell.position.y = 1.25; shell.scale.set(0.8, 1.15, 0.8); g.add(shell);
  shadowAll(g); shell.castShadow = false; return { group: g, skin, legs, glow, shell, arm };
}
function buildHulk(){
  const g = new THREE.Group(); const skin = eMat(0x3b2a22, 0xff5522, 0); const plate = eMat(0x5a4f45); const glow = eMat(0x102000, 0x9dff2e, 3);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.55, 1.1, 0); g.add(hip);
    part(new THREE.BoxGeometry(0.45, 0.7, 0.5), plate, 0, -0.3, 0, hip);
    part(new THREE.BoxGeometry(0.4, 0.55, 0.45), skin, 0, -0.85, 0.05, hip);
    part(new THREE.BoxGeometry(0.55, 0.15, 0.7), plate, 0, -1.08, 0.1, hip);
    legs.push({ pivot: hip, side: s, phase: s > 0 ? Math.PI : 0 });
  }
  const torso = part(new THREE.BoxGeometry(1.7, 1.3, 1.1), plate, 0, 1.85, -0.05, g); torso.rotation.x = 0.2;
  part(new THREE.BoxGeometry(1.3, 0.9, 0.9), skin, 0, 1.3, 0, g);
  part(new THREE.SphereGeometry(0.22, 10, 8), glow, 0, 1.75, 0.55, g);
  part(new THREE.BoxGeometry(0.55, 0.4, 0.5), skin, 0, 2.65, 0.35, g);
  part(new THREE.BoxGeometry(0.45, 0.08, 0.1), glow, 0, 2.7, 0.62, g);
  for (const s of [-1, 1]) { const sp = part(new THREE.ConeGeometry(0.18, 0.7, 5), plate, s * 0.6, 2.75, -0.2, g); sp.rotation.z = -s * 0.4; }
  const cannon = new THREE.Group(); cannon.position.set(1.05, 2.0, 0.1); g.add(cannon);
  part(new THREE.BoxGeometry(0.5, 0.5, 1.3), plate, 0, -0.3, 0.35, cannon);
  part(new THREE.CylinderGeometry(0.18, 0.22, 0.2, 10), glow, 0, -0.3, 1.05, cannon).rotation.x = Math.PI / 2;
  const fist = part(new THREE.BoxGeometry(0.55, 1.2, 0.55), skin, -1.05, 1.45, 0.15, g); fist.rotation.z = 0.15;
  shadowAll(g); return { group: g, skin, legs, glow, cannon };
}
const enemies = [];
function spawnEnemy(type, x, z){
  const def = EDEF[type]; const d = DIFF[settings.diff];
  const model = type === 'skitter' ? buildSkitter() : type === 'lancer' ? buildLancer() : buildHulk();
  model.group.position.set(x, 0, z); scene.add(model.group);
  const e = {
    type, def, model, pos: new THREE.Vector3(x, 0, z), vel: V(), vy: 0, y: 0, yaw: Math.atan2(P.pos.x - x, P.pos.z - z),
    hp: def.hp * d.hp, maxhp: def.hp * d.hp, barrier: def.barrier * d.hp, maxBarrier: def.barrier * d.hp, barrierDelay: 0,
    los: false, losT: 0, seenT: 0, fireT: rr(0.8, 1.8), burst: 0, burstT: 0, strafe: rand() < 0.5 ? -1 : 1, strafeT: rr(1, 3),
    meleeT: 0.5, leapT: rr(1, 3), anim: rand() * 10, flash: 0, dying: 0, spawnT: 0.8, dead: false, shellT: 0,
  };
  enemies.push(e); return e;
}
const _hc = V();
function hitCenter(e, h){ const s = Math.sin(e.yaw), c = Math.cos(e.yaw); return _hc.set(e.pos.x + s * h.f, e.y + h.y, e.pos.z + c * h.f); }

// enemy projectiles
const bolts = [];
const boltGeo = new THREE.SphereGeometry(0.13, 8, 6), orbGeo = new THREE.SphereGeometry(0.32, 12, 8);
function fireBolt(from, target, kind){
  const big = kind === 'orb';
  const mesh = new THREE.Mesh(big ? orbGeo : boltGeo, new THREE.MeshBasicMaterial({ color: big ? 0xb6ff4a : 0x7af4ff, fog: false }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: big ? 0x9dff2e : 0x3fd8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.setScalar(big ? 2.2 : 1.1); mesh.add(glow); mesh.position.copy(from); scene.add(mesh);
  const speed = big ? 17 : 30;
  const dir = V().subVectors(target, from).normalize();
  bolts.push({ mesh, vel: dir.multiplyScalar(speed), dmg: big ? 32 : 8, splash: big ? 3.2 : 0, life: 5, big });
  big ? SFX.orb() : SFX.bolt();
}
// player grenades
const nades = [];
const nadeGeo = new THREE.SphereGeometry(0.12, 10, 8);
const nadeMat = new THREE.MeshStandardMaterial({ color: 0x333a44, emissive: 0xff3b4f, emissiveIntensity: 1.5, metalness: 0.6, roughness: 0.4 });
// pickups
const pickups = [];
const pickGeo = new THREE.OctahedronGeometry(0.32);
const pickMats = { health: glowMatOf(0x3dff7a), ammo: glowMatOf(0xffc845), nade: glowMatOf(0xff3b4f) };
function dropPickup(type, pos){
  const m = new THREE.Mesh(pickGeo, pickMats[type]); m.position.set(pos.x, 0.6, pos.z); scene.add(m);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: pickMats[type].emissive, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  glow.scale.setScalar(1.4); m.add(glow);
  pickups.push({ mesh: m, type, life: 30 });
}

// =============================== GAME STATE ===============================
let state = 'title', simT = 0, wave = 0, waveState = 'break', waveTimer = 0, spawnQueue = [], spawnT = 0, endless = false;
const MAX_WAVE = 10;
function waveComposition(n){
  const q = [];
  const sk = 4 + n * 2, la = Math.floor(1 + n * 0.8), hu = n >= 3 ? Math.floor((n - 1) / 2) : 0;
  for (let i = 0; i < sk; i++) q.push('skitter'); for (let i = 0; i < la; i++) q.push('lancer'); for (let i = 0; i < hu; i++) q.push('hulk');
  for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  return q;
}
function startWave(){
  wave++; spawnQueue = waveComposition(wave); waveState = 'combat'; spawnT = 1;
  showMsg('WAVE ' + wave, wave === MAX_WAVE ? 'FINAL WAVE — HOLD THE RELAY' : (wave >= 4 && wave % 2 === 0 ? 'BEHEMOTHS INBOUND' : 'HOSTILES INBOUND'), 2.5, '#ffb347');
  SFX.wave();
}
function trySpawn(dt){
  spawnT -= dt; if (spawnT > 0 || !spawnQueue.length) return;
  const alive = enemies.filter(e => !e.dying).length; if (alive >= 14) return;
  const opts = GATES.filter(g => Math.hypot(g.x - P.pos.x, g.z - P.pos.z) > 22);
  const gate = (opts.length ? opts : GATES)[Math.floor(rand() * (opts.length || GATES.length))];
  const type = spawnQueue.shift();
  spawnEnemy(type, gate.x + rr(-1.5, 1.5), gate.z + rr(-1.5, 1.5));
  const gi = GATES.indexOf(gate); if (gateFx[gi]) gateFx[gi].pulse = 1;
  emit(new THREE.Vector3(gate.x, 2.5, gate.z), 30, 0xd23bff, 6, 0.8, 2);
  SFX.spawn();
  spawnT = Math.max(0.35, 0.9 - wave * 0.04);
}

// =============================== HUD ===============================
const hud = { shieldFill: $('shieldFill'), hpFill: $('hpFill'), shieldBar: $('shieldBar'), waveTxt: $('waveTxt'), enemTxt: $('enemTxt'), scoreTxt: $('scoreTxt'), ammoTxt: $('ammoTxt'), wName: $('wName'), nades: $('nades'), hit: $('hit'), msg: $('msg'), feed: $('feed'), prompt: $('prompt'), cross: $('cross'), vignette: $('vignette'), shieldFx: $('shieldFx'), scope: $('scope'), radar: $('radar') };
const dmgEls = [...document.querySelectorAll('.dmg')]; let dmgNext = 0; const dmgT = [0, 0, 0, 0];
const radarCtx = hud.radar.getContext('2d');
let msgT = 0, hitT = 0, vigT = 0, shFxT = 0;
const lastHud = {};
function setText(el, key, v){ if (lastHud[key] !== v) { lastHud[key] = v; el.innerHTML = v; } }
function showMsg(t, sub, dur, col){ hud.msg.innerHTML = t + (sub ? '<small>' + sub + '</small>' : ''); hud.msg.style.color = col || '#fff'; hud.msg.style.opacity = 1; msgT = dur || 2; }
function feed(t, col){ const d = document.createElement('div'); d.textContent = t; d.style.color = col || '#fff'; hud.feed.appendChild(d); while (hud.feed.children.length > 5) hud.feed.removeChild(hud.feed.firstChild); setTimeout(() => d.remove(), 2600); }
function hitMarker(kill){ hud.hit.className = kill ? 'kill' : ''; hud.hit.style.opacity = 1; hitT = kill ? 0.3 : 0.12; }
function dmgIndicator(src){
  const dx = src.x - P.pos.x, dz = src.z - P.pos.z;
  const f = dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw), r = dx * Math.cos(P.yaw) + dz * -Math.sin(P.yaw);
  const el = dmgEls[dmgNext]; dmgT[dmgNext] = 1; dmgNext = (dmgNext + 1) % dmgEls.length;
  el.style.transform = `rotate(${Math.atan2(r, f)}rad)`; el.style.opacity = 1;
}
function updateHUD(dt){
  hud.shieldFill.style.width = clamp(P.shield, 0, 100) + '%';
  hud.hpFill.style.width = clamp(P.health, 0, 100) + '%';
  hud.shieldBar.classList.toggle('low', P.shield < 25);
  const alive = enemies.filter(e => !e.dying).length;
  setText(hud.waveTxt, 'wave', waveState === 'break' ? (wave === 0 ? 'STAND BY' : 'WAVE ' + wave + ' CLEAR') : 'WAVE ' + wave + (endless ? '' : ' / ' + MAX_WAVE));
  setText(hud.enemTxt, 'enem', waveState === 'break' ? 'NEXT WAVE IN ' + Math.ceil(waveTimer) : 'HOSTILES: ' + (alive + spawnQueue.length));
  setText(hud.scoreTxt, 'score', P.score.toLocaleString());
  const a = P.ammo[P.weapon]; const w = WEAPONS[P.weapon];
  setText(hud.ammoTxt, 'ammo', (P.reloadT > 0 ? '<span style="opacity:.5">' + a.mag + '</span>' : (a.mag === 0 ? '<span style="color:#ff3b4f">0</span>' : a.mag)) + '<small> / ' + a.res + '</small>');
  setText(hud.wName, 'wname', w.name);
  setText(hud.nades, 'nades', 'GRENADES ' + '◆'.repeat(P.grenades) + '<span style="opacity:.3">' + '◆'.repeat(Math.max(0, 4 - P.grenades)) + '</span>');
  let prompt = '';
  if (P.reloadT > 0) prompt = 'RELOADING';
  else if (a.mag === 0 && a.res === 0) prompt = 'OUT OF AMMO — SWITCH WEAPON';
  else if (a.mag <= Math.ceil(w.mag * 0.2)) prompt = 'RELOAD [R]';
  setText(hud.prompt, 'prompt', prompt);
  // crosshair spread
  const sp = currentSpread();
  const gap = 6 + sp * 900 * (camera.fov / settings.fov);
  const cr = hud.cross.children;
  cr[1].style.left = (-gap - 10) + 'px'; cr[2].style.left = gap + 'px'; cr[3].style.top = (-gap - 10) + 'px'; cr[4].style.top = gap + 'px';
  hud.cross.style.opacity = (P.weapon === 2 && P.adsT > 0.6) ? 0 : (P.weapon === 1 ? 0.9 : 1);
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) hud.msg.style.opacity = 0; }
  if (hitT > 0) { hitT -= dt; if (hitT <= 0) hud.hit.style.opacity = 0; }
  for (let i = 0; i < 4; i++) { if (dmgT[i] > 0) { dmgT[i] -= dt * 0.8; dmgEls[i].style.opacity = Math.max(0, dmgT[i]); } }
  vigT = Math.max(0, vigT - dt * 1.2); shFxT = Math.max(0, shFxT - dt * 2);
  hud.vignette.style.opacity = Math.max(vigT, P.health < 40 && P.shield <= 0 ? (1 - P.health / 40) * 0.7 : 0);
  hud.shieldFx.style.opacity = shFxT;
  hud.scope.style.opacity = P.weapon === 2 && P.adsT > 0.6 ? 1 : 0;
  // radar
  const R = 170, c = radarCtx; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, R, R);
  c.fillStyle = 'rgba(5,15,30,0.6)'; c.beginPath(); c.arc(R / 2, R / 2, R / 2 - 2, 0, 7); c.fill();
  c.strokeStyle = 'rgba(92,225,255,0.5)'; c.lineWidth = 1.5; c.stroke();
  c.strokeStyle = 'rgba(92,225,255,0.18)'; c.beginPath(); c.arc(R / 2, R / 2, R / 4, 0, 7); c.moveTo(R / 2, 4); c.lineTo(R / 2, R - 4); c.moveTo(4, R / 2); c.lineTo(R - 4, R / 2); c.stroke();
  const sweep = (simT * 2) % (Math.PI * 2);
  c.fillStyle = 'rgba(92,225,255,0.08)'; c.beginPath(); c.moveTo(R / 2, R / 2); c.arc(R / 2, R / 2, R / 2 - 3, sweep - 0.5, sweep); c.fill();
  const scale = (R / 2 - 6) / 32;
  const plot = (x, z, col, size) => {
    const dx = x - P.pos.x, dz = z - P.pos.z;
    const f = dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw), r = dx * Math.cos(P.yaw) + dz * -Math.sin(P.yaw);
    let px = r * scale, py = -f * scale; const l = Math.hypot(px, py), m = R / 2 - 7; if (l > m) { px *= m / l; py *= m / l; size *= 0.7; }
    c.fillStyle = col; c.beginPath(); c.arc(R / 2 + px, R / 2 + py, size, 0, 7); c.fill();
  };
  for (const e of enemies) if (!e.dying) plot(e.pos.x, e.pos.z, e.type === 'hulk' ? '#ff8a3d' : '#ff3b4f', e.type === 'hulk' ? 5 : 3.5);
  for (const p of pickups) plot(p.mesh.position.x, p.mesh.position.z, '#ffd54f', 2.2);
  c.fillStyle = '#5ce1ff'; c.beginPath(); c.moveTo(R / 2, R / 2 - 7); c.lineTo(R / 2 - 5, R / 2 + 5); c.lineTo(R / 2 + 5, R / 2 + 5); c.fill();
}

// =============================== COMBAT ===============================
function currentSpread(){
  const w = WEAPONS[P.weapon];
  let s = Math.min(w.spreadMax, w.spread0 + P.shotIndex * w.spreadPer);
  const moving = Math.hypot(P.vel.x, P.vel.z) > 1;
  if (moving) s += P.weapon === 2 ? 0.02 : 0.008;
  if (!P.onGround) s += 0.02;
  s *= 1 - P.adsT * 0.55;
  if (P.weapon === 2 && P.adsT > 0.9) s = 0;
  return s;
}
const _o = V(), _dir = V(), _right = V(), _up = V(), _end = V(), _muz = V();
function damagePlayer(amount, src){
  if (!P.alive || state !== 'playing') return;
  amount *= DIFF[settings.diff].dmg;
  P.shieldDelay = 4.5;
  if (src) dmgIndicator(src);
  if (P.shield > 0) {
    const had = P.shield; P.shield -= amount; shFxT = Math.max(shFxT, 0.45);
    if (P.shield <= 0) { amount = -P.shield; P.shield = 0; if (had > 0) { SFX.shieldBreak(); shFxT = 1; } } else amount = 0;
  }
  if (amount > 0) { P.health -= amount; vigT = Math.min(1, vigT + amount / 30); SFX.hurt(); }
  P.trauma = Math.min(1, P.trauma + 0.25);
  if (P.health <= 0) { P.health = 0; playerDie(); }
}
function damageEnemy(e, dmg, head, at){
  if (e.dying) return false;
  e.flash = 0.08; e.seenT = Math.max(e.seenT, 1); e.los = true;
  if (e.barrier > 0) {
    e.barrier -= dmg; e.barrierDelay = 3.5; e.shellT = 0.25;
    if (e.barrier <= 0) { dmg = -e.barrier; e.barrier = 0; emit(at, 30, 0x6ae8ff, 7, 0.5, 2); SFX.pop(); } else { emit(at, 6, 0x6ae8ff, 4, 0.25, 0); return false; }
  }
  e.hp -= dmg;
  emit(at, head ? 14 : 7, e.type === 'hulk' ? 0x9dff2e : e.type === 'lancer' ? 0x55ffd0 : 0xff2a7a, 5, 0.45, 9);
  if (e.hp <= 0) { killEnemy(e, head); return true; }
  return false;
}
function killEnemy(e, head){
  e.dying = 1.6; P.kills++;
  let pts = e.def.score; if (head) { pts += 50; P.heads++; }
  P.score += pts;
  feed((head ? '✦ HEADSHOT ' : '') + e.def.name + '  +' + pts, head ? '#ffb347' : '#e8f6ff');
  head ? SFX.head() : SFX.kill();
  const c = e.pos.clone(); c.y = 1;
  emit(c, e.type === 'hulk' ? 80 : 35, e.type === 'hulk' ? 0x9dff2e : e.type === 'lancer' ? 0x55ffd0 : 0xff2a7a, 7, 0.9, 9);
  const r = rand();
  const lowAmmo = P.ammo.some((a, i) => a.res < WEAPONS[i].mag);
  if (r < (e.type === 'hulk' ? 0.8 : 0.16)) dropPickup('health', e.pos);
  else if (r < (e.type === 'hulk' ? 1 : lowAmmo ? 0.5 : 0.36)) dropPickup('ammo', e.pos);
  else if (r < 0.43) dropPickup('nade', e.pos);
}
function fireWeapon(){
  const w = WEAPONS[P.weapon], a = P.ammo[P.weapon];
  a.mag--; P.fired++;
  syncAim(); eyePos(_o);
  const sp = currentSpread();
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion); _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  // world-space muzzle point for tracers
  _muz.set(P.adsT > 0.5 ? 0 : 0.22, P.adsT > 0.5 ? -0.12 : -0.2, -0.9).applyMatrix4(camera.matrixWorld);
  let anyHit = false, anyKill = false, anyHead = false;
  for (let p = 0; p < w.pellets; p++) {
    camera.getWorldDirection(_dir);
    const rr2 = sp * Math.sqrt(rand()), th = rand() * Math.PI * 2;
    _dir.addScaledVector(_right, Math.cos(th) * rr2).addScaledVector(_up, Math.sin(th) * rr2).normalize();
    const tWorld = rayWorld(_o, _dir, w.range);
    const hits = [];
    for (const e of enemies) {
      if (e.dying) continue;
      let best = Infinity, head = false;
      for (const h of e.def.hit) { const t = raySphere(_o, _dir, hitCenter(e, h), h.r * (e.type === 'skitter' ? 1.1 : 1)); if (t < best) { best = t; head = !!h.head; } }
      if (best < tWorld) hits.push({ e, t: best, head });
    }
    hits.sort((x, y) => x.t - y.t);
    const targets = w.pierce ? hits : hits.slice(0, 1);
    for (const h of targets) {
      const fall = h.t <= w.fall0 ? 1 : h.t >= w.fall1 ? w.fallMin : 1 - (1 - w.fallMin) * (h.t - w.fall0) / (w.fall1 - w.fall0);
      const dmg = w.dmg * fall * (h.head ? w.head : 1);
      _end.copy(_o).addScaledVector(_dir, h.t);
      const killed = damageEnemy(h.e, dmg, h.head, _end);
      anyHit = true; anyKill = anyKill || killed; anyHead = anyHead || h.head;
    }
    const endT = (!w.pierce && targets.length) ? targets[0].t : tWorld;
    _end.copy(_o).addScaledVector(_dir, endT);
    if ((w.pierce || !targets.length) && tWorld < w.range) emit(_end, w.pellets > 1 ? 3 : 8, 0xffd27a, 4, 0.3, 9);
    tracer(_muz, _end, w.tracer, P.weapon === 2 ? 0.06 : 0.025, P.weapon === 2 ? 0.35 : 0.06);
  }
  if (anyHit) { P.hits++; hitMarker(anyKill); if (!anyKill) SFX.hit(); }
  void anyHead;
  P.recoil += w.kick * (1 - P.adsT * 0.4); P.recoilYaw += rr(-1, 1) * w.kickYaw;
  P.kick = Math.min(1, P.kick + (P.weapon === 0 ? 0.35 : 1));
  P.shotIndex++; P.lastShot = simT;
  muzzleLight.intensity = P.weapon === 1 ? 60 : 35; muzzleLight.color.set(w.tracer); muzzleLight.position.copy(_muz);
  wFlashLight.intensity = 4; wFlashLight.color.set(w.tracer);
  flashSprite.material.color.set(w.tracer); flashSprite.visible = true; flashSprite.material.rotation = rand() * 6; flashSprite.userData.t = 0.05;
  P.trauma = Math.min(1, P.trauma + (P.weapon === 0 ? 0.04 : 0.22));
  SFX[w.snd]();
}
function startReload(){
  const w = WEAPONS[P.weapon], a = P.ammo[P.weapon];
  if (P.reloadT > 0 || P.switchT > 0 || a.mag >= w.mag || a.res <= 0) return;
  P.reloadT = w.reload; SFX.reload();
}
function finishReload(){ const w = WEAPONS[P.weapon], a = P.ammo[P.weapon]; const need = Math.min(w.mag - a.mag, a.res); a.mag += need; a.res -= need; }
function switchWeapon(i){
  if (i === P.weapon || !P.alive || i < 0 || i > 2) return;
  P.weapon = i; P.reloadT = 0; P.switchT = 0.45; P.shotIndex = 0; SFX.swap();
}
function handleFiring(){
  const w = WEAPONS[P.weapon], a = P.ammo[P.weapon];
  if (simT - P.lastShot > 0.35) P.shotIndex = 0;
  if (a.mag === 0 && a.res > 0 && P.reloadT <= 0 && P.switchT <= 0 && simT - P.lastShot > 0.25) startReload();
  if (P.reloadT > 0 || P.switchT > 0 || P.meleeT > 0.25) return;
  const sprinting = keys.ShiftLeft && keys.KeyW && P.adsT < 0.1;
  if (sprinting) return;
  const interval = 1 / w.rate;
  if (w.auto) {
    if (mouse.down) {
      if (a.mag <= 0) { if (mouse.pressedL) { SFX.empty(); startReload(); } return; }
      if (P.nextShot < simT - interval) P.nextShot = simT;
      while (P.nextShot <= simT && a.mag > 0) { fireWeapon(); P.nextShot += interval; }
    }
  } else if (mouse.pressedL) {
    if (a.mag <= 0) { SFX.empty(); startReload(); return; }
    if (simT >= P.nextShot) { fireWeapon(); P.nextShot = simT + interval; }
  }
}
function throwGrenade(){
  if (P.grenades <= 0 || P.nadeT > 0 || !P.alive) return;
  P.grenades--; P.nadeT = 0.8;
  const m = new THREE.Mesh(nadeGeo, nadeMat); m.castShadow = true;
  syncAim(); eyePos(_o); camera.getWorldDirection(_dir);
  m.position.copy(_o).addScaledVector(_dir, 0.6); scene.add(m);
  const vel = _dir.clone().multiplyScalar(17); vel.y += 4; vel.x += P.vel.x * 0.5; vel.z += P.vel.z * 0.5;
  nades.push({ mesh: m, vel, fuse: 2.0 });
  SFX.throw();
}
function explode(pos, radius, dmg, fromPlayer){
  SFX.boom(); flashLight(pos, 220, 0xff9a40);
  emit(pos, 70, 0xffa040, 12, 0.8, 4); emit(pos, 40, 0xff3b1f, 7, 1.1, 2); emit(pos, 30, 0xffffff, 16, 0.25, 0);
  const dp = Math.hypot(P.pos.x - pos.x, P.pos.y + 1 - pos.y, P.pos.z - pos.z);
  P.trauma = Math.min(1, P.trauma + clamp(1 - dp / 30, 0, 0.8));
  let killed = false;
  for (const e of enemies) {
    if (e.dying) continue;
    const d = Math.hypot(e.pos.x - pos.x, e.y + 1 - pos.y, e.pos.z - pos.z);
    if (d < radius + e.def.radius) { const k = damageEnemy(e, dmg * clamp(1 - d / (radius + e.def.radius), 0.25, 1), false, e.pos.clone().setY(1)); killed = killed || k; if (fromPlayer) { e.vel.x += (e.pos.x - pos.x) * 2; e.vel.z += (e.pos.z - pos.z) * 2; } }
  }
  if (fromPlayer && killed) hitMarker(true);
  if (dp < radius) { const base = 0.6 * dmg * clamp(1 - dp / radius, 0.2, 1); damagePlayer(fromPlayer ? base / DIFF[settings.diff].dmg : base, pos); }
}
function melee(){
  if (P.meleeT > 0 || !P.alive) return;
  P.meleeT = 0.6; SFX.melee();
  syncAim(); eyePos(_o); camera.getWorldDirection(_dir);
  let best = null, bd = 2.6;
  for (const e of enemies) {
    if (e.dying) continue;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) - e.def.radius;
    if (d > bd) continue; const dot = (dx * _dir.x + dz * _dir.z) / (Math.hypot(dx, dz) || 1); if (dot < 0.5) continue;
    best = e; bd = d;
  }
  if (best) { const k = damageEnemy(best, best.type === 'skitter' ? 60 : 55, false, best.pos.clone().setY(1)); hitMarker(k); best.vel.x += _dir.x * 8; best.vel.z += _dir.z * 8; P.trauma = Math.min(1, P.trauma + 0.3); }
}
function playerDie(){
  P.alive = false; SFX.dead();
  showMsg('K.I.A.', 'The relay has fallen', 3, '#ff3b4f');
  setTimeout(() => { if (state === 'playing') gameOver(false); }, 2600);
}

// =============================== UPDATE ===============================
function collidePlayer(axis, amount){
  if (amount === 0) return;
  P.pos[axis] += amount;
  const r = 0.4, h = 1.8;
  for (const b of boxes) {
    if (P.pos.x + r <= b.minX || P.pos.x - r >= b.maxX || P.pos.z + r <= b.minZ || P.pos.z - r >= b.maxZ || P.pos.y + h <= b.minY || P.pos.y >= b.maxY) continue;
    if (axis === 'y') {
      if (amount < 0) { P.pos.y = b.maxY; P.vel.y = 0; P.onGround = true; } else { P.pos.y = b.minY - h; P.vel.y = 0; }
    } else {
      if (b.maxY - P.pos.y <= 0.55 && P.vel.y <= 0.1) { P.pos.y = b.maxY + 0.001; continue; }
      if (axis === 'x') P.pos.x = amount > 0 ? b.minX - r - 0.001 : b.maxX + r + 0.001;
      else P.pos.z = amount > 0 ? b.minZ - r - 0.001 : b.maxZ + r + 0.001;
      P.vel[axis] = 0;
    }
  }
}
function updatePlayer(dt){
  P.switchT = Math.max(0, P.switchT - dt); P.meleeT = Math.max(0, P.meleeT - dt); P.nadeT = Math.max(0, P.nadeT - dt);
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { P.reloadT = 0; finishReload(); } }
  if (!P.alive) { P.pos.y = Math.max(0, P.pos.y - dt); return; }
  if (pressed.Digit1) switchWeapon(0); if (pressed.Digit2) switchWeapon(1); if (pressed.Digit3) switchWeapon(2);
  if (pressed.KeyQ) switchWeapon((P.weapon + 1) % 3);
  if (pressed.KeyR) startReload();
  if (pressed.KeyG) throwGrenade();
  if (pressed.KeyF || pressed.KeyV) melee();
  const ads = mouse.right && P.reloadT <= 0 && P.switchT <= 0;
  P.adsT = clamp(P.adsT + (ads ? dt * 6 : -dt * 6), 0, 1);
  const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), str = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let wx = -sy * fwd + cy * str, wz = -cy * fwd - sy * str; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  const sprint = keys.ShiftLeft && fwd > 0 && P.adsT < 0.1;
  const speed = (sprint ? 9.4 : 6.3) * (1 - P.adsT * 0.4);
  const accel = P.onGround ? 14 : 3;
  const k = 1 - Math.exp(-accel * dt);
  P.vel.x += (wx * speed - P.vel.x) * k; P.vel.z += (wz * speed - P.vel.z) * k;
  if (pressed.Space && P.onGround) { P.vel.y = 7.4; P.onGround = false; }
  P.vel.y -= 21 * dt;
  collidePlayer('x', P.vel.x * dt); collidePlayer('z', P.vel.z * dt);
  P.onGround = false; collidePlayer('y', P.vel.y * dt);
  if (P.pos.y <= 0) { P.pos.y = 0; if (P.vel.y < 0) P.vel.y = 0; P.onGround = true; }
  P.pos.x = clamp(P.pos.x, -ARENA + 0.5, ARENA + 0.5 - 1); P.pos.z = clamp(P.pos.z, -ARENA + 0.5, ARENA - 0.5);
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround && hs > 1) { P.bobT += dt * hs * 1.25; P.stepT -= dt; if (P.stepT <= 0) { SFX.step(); P.stepT = sprint ? 0.3 : 0.42; } }
  // shields
  if (P.shieldDelay > 0) P.shieldDelay -= dt;
  else if (P.shield < 100) {
    P.shield = Math.min(100, P.shield + 38 * dt);
    if (AC && rechargeGain) { rechargeOsc.frequency.setTargetAtTime(300 + P.shield * 9, AC.currentTime, 0.05); rechargeGain.gain.setTargetAtTime(P.shield < 100 ? 0.035 : 0, AC.currentTime, 0.05); }
  }
  if (AC && rechargeGain && (P.shieldDelay > 0 || P.shield >= 100)) rechargeGain.gain.setTargetAtTime(0, AC.currentTime, 0.05);
  handleFiring();
  // recoil recovery
  const firing = simT - P.lastShot < 0.12;
  P.recoil *= Math.exp(-(firing ? 3 : 9) * dt); P.recoilYaw *= Math.exp(-9 * dt);
  P.kick *= Math.exp(-14 * dt);
  P.swayX *= Math.exp(-8 * dt); P.swayY *= Math.exp(-8 * dt);
  P.trauma = Math.max(0, P.trauma - dt * 1.4);
  // pickups
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i]; pk.life -= dt; pk.mesh.rotation.y += dt * 2; pk.mesh.position.y = 0.6 + Math.sin(simT * 3 + i) * 0.15;
    const d = Math.hypot(pk.mesh.position.x - P.pos.x, pk.mesh.position.z - P.pos.z);
    let take = false;
    if (d < 1.6 && Math.abs(P.pos.y - 0) < 2.5) {
      if (pk.type === 'health' && P.health < 100) { P.health = Math.min(100, P.health + 40); take = true; feed('+40 HEALTH', '#3dff7a'); }
      else if (pk.type === 'ammo') { let any = false; P.ammo.forEach((a, j) => { const add = Math.round(WEAPONS[j].mag * (j === 0 ? 1.5 : 1)); if (a.res < WEAPONS[j].maxRes) { a.res = Math.min(WEAPONS[j].maxRes, a.res + add); any = true; } }); if (any) { take = true; feed('+AMMO', '#ffc845'); } }
      else if (pk.type === 'nade' && P.grenades < 4) { P.grenades++; take = true; feed('+1 GRENADE', '#ff3b4f'); }
    }
    if (take) SFX.pickup();
    if (take || pk.life <= 0) { scene.remove(pk.mesh); pk.mesh.children[0].material.dispose(); pickups.splice(i, 1); }
  }
}
const _ep = V(), _pp = V();
function enemyMove(e, dx, dz, speed, dt){
  const accel = e.type === 'hulk' ? 4 : 8; const k = 1 - Math.exp(-accel * dt);
  e.vel.x += (dx * speed - e.vel.x) * k; e.vel.z += (dz * speed - e.vel.z) * k;
}
function flowDir(e){
  const [gx, gz] = cellOf(e.pos.x, e.pos.z);
  let best = flow[gz * G + gx], bx = -1, bz = -1;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dz) continue; const nx = gx + dx, nz = gz + dz; if (nx < 0 || nz < 0 || nx >= G || nz >= G) continue;
    const ni = nz * G + nx; if (blocked[ni]) continue; if (dx && dz && (blocked[gz * G + nx] || blocked[nz * G + gx])) continue;
    if (flow[ni] < best) { best = flow[ni]; bx = nx; bz = nz; }
  }
  if (bx < 0) { const x = P.pos.x - e.pos.x, z = P.pos.z - e.pos.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; }
  const [cx, cz] = cellCenter(bx, bz); const x = cx - e.pos.x, z = cz - e.pos.z, l = Math.hypot(x, z) || 1; return [x / l, z / l];
}
function updateEnemy(e, dt){
  const def = e.def;
  if (e.dying) {
    e.dying -= dt; const t = 1 - e.dying / 1.6;
    e.model.group.rotation.z = Math.min(1, t * 3) * 1.4 * (e.type === 'skitter' ? 2 : 1);
    e.model.group.position.y = -t * (e.type === 'hulk' ? 1.5 : 0.8);
    if (e.dying < 0.6) e.model.group.scale.setScalar(Math.max(0.01, e.dying / 0.6));
    if (e.dying <= 0) { e.dead = true; scene.remove(e.model.group); e.model.group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    return;
  }
  if (e.spawnT > 0) { e.spawnT -= dt; e.model.group.scale.setScalar(clamp(1 - e.spawnT / 0.8, 0.05, 1)); }
  e.anim += dt;
  // perception
  e.losT -= dt;
  if (e.losT <= 0) { e.losT = rr(0.15, 0.25); _ep.set(e.pos.x, e.y + def.eye, e.pos.z); eyePos(_pp); e.los = P.alive && segClear(_ep, _pp); }
  if (e.los) e.seenT += dt; else e.seenT = Math.max(0, e.seenT - dt * 0.5);
  const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, d = Math.hypot(tx, tz) || 0.001, ux = tx / d, uz = tz / d;
  let mx = 0, mz = 0, spd = def.speed, face = null;
  if (e.type === 'skitter') {
    if (d < 1.5 + 0.4 && Math.abs(P.pos.y - e.y) < 1.6) { mx = 0; mz = 0; face = [ux, uz]; e.meleeT -= dt; if (e.meleeT <= 0 && P.alive) { damagePlayer(11, e.pos); e.meleeT = 0.85; e.lunge = 0.2; } }
    else if (e.los && d < 12) { mx = ux; mz = uz; face = [ux, uz]; e.leapT -= dt; if (e.leapT <= 0 && d > 3.5 && d < 8 && e.y <= 0.01) { e.vy = 5.5; e.vel.x = ux * 13; e.vel.z = uz * 13; e.leapT = rr(2.5, 4); SFX.screech(); } }
    else { [mx, mz] = flowDir(e); }
    // zig-zag approach
    if (e.los && d > 4) { const z = Math.sin(e.anim * 5 + e.strafe) * 0.5; mx += -uz * z; mz += ux * z; }
  } else if (e.type === 'lancer') {
    if (e.los && d < 28) {
      face = [ux, uz];
      e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rr(1.2, 2.8); }
      if (d < 9) { mx = -ux; mz = -uz; spd *= 0.8; } else { mx = -uz * e.strafe; mz = ux * e.strafe; spd *= 0.7; if (d > 20) { mx += ux; mz += uz; } }
      if (e.seenT > 0.55 && P.alive) {
        if (e.burst > 0) { e.burstT -= dt; if (e.burstT <= 0) { e.burst--; e.burstT = 0.16; lancerShoot(e); } }
        else { e.fireT -= dt; if (e.fireT <= 0) { e.burst = 3; e.burstT = 0; e.fireT = rr(1.6, 2.6); } }
      }
    } else { [mx, mz] = flowDir(e); }
    if (e.barrierDelay > 0) e.barrierDelay -= dt; else if (e.barrier < e.maxBarrier) e.barrier = Math.min(e.maxBarrier, e.barrier + 25 * dt);
  } else {
    if (e.los && d < 32) {
      face = [ux, uz];
      if (d > 7) { mx = ux; mz = uz; } else { mx = 0; mz = 0; }
      if (d < 3 && Math.abs(P.pos.y - e.y) < 2) { e.meleeT -= dt; if (e.meleeT <= 0) { damagePlayer(30, e.pos); e.meleeT = 1.6; P.vel.x += ux * 9; P.vel.z += uz * 9; P.vel.y = 4; SFX.melee(); } }
      if (e.seenT > 0.9 && P.alive) { e.fireT -= dt; if (e.fireT <= 0) { e.fireT = rr(2.2, 3.2); hulkShoot(e); } }
    } else { [mx, mz] = flowDir(e); }
  }
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  // separation
  for (const o of enemies) {
    if (o === e || o.dying) continue; const sx = e.pos.x - o.pos.x, sz = e.pos.z - o.pos.z, sd = Math.hypot(sx, sz), md = def.radius + o.def.radius + 0.3;
    if (sd < md && sd > 0.001) { mx += sx / sd * (md - sd) * 1.5; mz += sz / sd * (md - sd) * 1.5; }
  }
  if (e.y > 0.01 || e.vy > 0) { e.vy -= 20 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; } }
  else enemyMove(e, mx, mz, spd, dt);
  e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
  // collide with world (XZ circles vs boxes)
  const r = def.radius;
  for (const b of boxes) {
    if (b.minY > e.y + 1.2) continue;
    const qx = clamp(e.pos.x, b.minX, b.maxX), qz = clamp(e.pos.z, b.minZ, b.maxZ); const dx = e.pos.x - qx, dz = e.pos.z - qz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const dd = Math.sqrt(d2); e.pos.x += dx / dd * (r - dd); e.pos.z += dz / dd * (r - dd); }
      else { const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2; if (Math.abs(e.pos.x - cx) / (b.maxX - b.minX) > Math.abs(e.pos.z - cz) / (b.maxZ - b.minZ)) e.pos.x = e.pos.x > cx ? b.maxX + r : b.minX - r; else e.pos.z = e.pos.z > cz ? b.maxZ + r : b.minZ - r; }
    }
  }
  // push player
  const px = P.pos.x - e.pos.x, pz = P.pos.z - e.pos.z, pd = Math.hypot(px, pz), pmd = r + 0.4;
  if (pd < pmd && pd > 0.001 && P.pos.y < e.y + 2) { e.pos.x -= px / pd * (pmd - pd); e.pos.z -= pz / pd * (pmd - pd); }
  e.pos.x = clamp(e.pos.x, -ARENA + 1, ARENA - 1); e.pos.z = clamp(e.pos.z, -ARENA + 1, ARENA - 1);
  // facing
  if (!face) { const vl = Math.hypot(e.vel.x, e.vel.z); if (vl > 0.3) face = [e.vel.x / vl, e.vel.z / vl]; }
  if (face) { const want = Math.atan2(face[0], face[1]); let df = want - e.yaw; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; e.yaw += df * Math.min(1, dt * (e.type === 'hulk' ? 4 : 10)); }
  // visuals
  const g = e.model.group; g.position.set(e.pos.x, e.y, e.pos.z); g.rotation.y = e.yaw;
  const sp = Math.hypot(e.vel.x, e.vel.z); const freq = e.type === 'skitter' ? 16 : e.type === 'lancer' ? 7 : 4;
  for (const L of e.model.legs) { const s = Math.sin(e.anim * freq + L.phase) * Math.min(1, sp / 2); if (e.type === 'skitter') L.pivot.rotation.y = s * 0.5; else L.pivot.rotation.x = s * 0.6; }
  e.flash = Math.max(0, e.flash - dt);
  e.model.skin.emissiveIntensity = e.flash > 0 ? 1.6 : 0;
  if (e.model.shell) { e.shellT = Math.max(0, e.shellT - dt); e.model.shell.material.opacity = e.shellT * 1.6 * (e.barrier > 0 ? 1 : 0); }
  if (e.lunge > 0) { e.lunge -= dt; g.position.x += ux * e.lunge * 2; g.position.z += uz * e.lunge * 2; }
}
const _from = V(), _tgt = V();
function lancerShoot(e){
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  _from.set(e.pos.x + s * 0.7 + c * 0.38, e.y + 1.35, e.pos.z + c * 0.7 - s * 0.38);
  eyePos(_tgt); _tgt.y -= 0.35;
  const tFlight = _from.distanceTo(_tgt) / 30;
  _tgt.x += P.vel.x * tFlight * 0.6; _tgt.z += P.vel.z * tFlight * 0.6;
  const miss = e.seenT < 1.6 ? 1.6 : 0.55; // early shots deliberately sloppy
  _tgt.x += rr(-1, 1) * miss; _tgt.y += rr(-0.5, 0.6) * miss; _tgt.z += rr(-1, 1) * miss;
  fireBolt(_from.clone(), _tgt.clone(), 'bolt');
}
function hulkShoot(e){
  const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  _from.set(e.pos.x + s * 1.4 + c * 1.05, e.y + 1.7, e.pos.z + c * 1.4 - s * 1.05);
  eyePos(_tgt); _tgt.y -= 0.8;
  const tFlight = _from.distanceTo(_tgt) / 17; _tgt.x += P.vel.x * tFlight * 0.4; _tgt.z += P.vel.z * tFlight * 0.4;
  fireBolt(_from.clone(), _tgt.clone(), 'orb');
}
function updateBolts(dt){
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.life -= dt;
    const p = b.mesh.position; const steps = 3; let hit = false;
    for (let s = 0; s < steps && !hit; s++) {
      p.addScaledVector(b.vel, dt / steps);
      if (P.alive) {
        // distance from point to player capsule segment
        const cy = clamp(p.y, P.pos.y + 0.3, P.pos.y + 1.55);
        if (Math.hypot(p.x - P.pos.x, p.y - cy, p.z - P.pos.z) < 0.42 + (b.big ? 0.25 : 0.1)) { hit = true; if (b.splash) explodeOrb(p.clone()); else { damagePlayer(b.dmg, p); emit(p, 8, 0x7af4ff, 4, 0.3, 0); } break; }
      }
      if (p.y <= 0.05) { hit = true; }
      else for (const bx of boxes) { if (p.x > bx.minX && p.x < bx.maxX && p.y > bx.minY && p.y < bx.maxY && p.z > bx.minZ && p.z < bx.maxZ) { hit = true; break; } }
      if (hit) { if (b.splash) explodeOrb(p.clone()); else emit(p, 10, 0x7af4ff, 4, 0.3, 4); }
    }
    if (hit || b.life <= 0) { scene.remove(b.mesh); b.mesh.material.dispose(); b.mesh.children[0].material.dispose(); bolts.splice(i, 1); }
  }
}
function explodeOrb(pos){
  emit(pos, 40, 0x9dff2e, 8, 0.7, 4); flashLight(pos, 120, 0x9dff2e); SFX.boom();
  const dp = Math.hypot(P.pos.x - pos.x, P.pos.y + 1 - pos.y, P.pos.z - pos.z);
  if (dp < 3.2) damagePlayer(32 * clamp(1 - dp / 3.2 * 0.6, 0.4, 1), pos);
  P.trauma = Math.min(1, P.trauma + clamp(1 - dp / 20, 0, 0.5));
}
function updateNades(dt){
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i]; n.fuse -= dt; const p = n.mesh.position;
    n.vel.y -= 20 * dt;
    for (const axis of ['x', 'y', 'z']) {
      p[axis] += n.vel[axis] * dt;
      if (axis === 'y' && p.y < 0.12) { p.y = 0.12; n.vel.y = Math.abs(n.vel.y) * 0.4; n.vel.x *= 0.7; n.vel.z *= 0.7; }
      for (const b of boxes) {
        if (p.x > b.minX - 0.12 && p.x < b.maxX + 0.12 && p.y > b.minY - 0.12 && p.y < b.maxY + 0.12 && p.z > b.minZ - 0.12 && p.z < b.maxZ + 0.12) {
          p[axis] -= n.vel[axis] * dt; n.vel[axis] *= -0.45;
        }
      }
    }
    n.mesh.rotation.x += dt * 10;
    if (n.fuse < 0.6 && Math.floor(n.fuse * 20) % 2 === 0) nadeMat.emissiveIntensity = 4; else nadeMat.emissiveIntensity = 1.5;
    if (n.fuse <= 0) { explode(p.clone(), 6.5, 160, true); scene.remove(n.mesh); nades.splice(i, 1); }
  }
}
function updateWaves(dt){
  if (waveState === 'break') {
    waveTimer -= dt;
    if (waveTimer <= 0) startWave();
    return;
  }
  trySpawn(dt);
  if (!spawnQueue.length && !enemies.some(e => !e.dying)) {
    P.score += wave * 250;
    if (wave >= MAX_WAVE && !endless) { SFX.clear(); showMsg('RELAY SECURED', 'Evac is landing — you survived', 4, '#5ce1ff'); setTimeout(() => { if (state === 'playing') gameOver(true); }, 3500); waveState = 'done'; return; }
    waveState = 'break'; waveTimer = 9;
    P.grenades = Math.min(4, P.grenades + 1);
    P.ammo.forEach((a, j) => { a.res = Math.min(WEAPONS[j].maxRes, a.res + WEAPONS[j].mag); });
    showMsg('WAVE ' + wave + ' CLEARED', '+' + (wave * 250) + ' · supply drop: ammo & grenade', 3, '#5ce1ff'); SFX.clear();
  }
}
function updateGun(dt){
  const t = simT;
  guns.forEach((g, i) => { g.visible = i === P.weapon && P.alive && !(P.weapon === 2 && P.adsT > 0.85); });
  const g = guns[P.weapon];
  const hs = Math.hypot(P.vel.x, P.vel.z);
  const bobAmt = P.onGround ? Math.min(1, hs / 6) * (1 - P.adsT * 0.85) : 0;
  const pos = V().lerpVectors(GUN_HIP, GUN_ADS, P.adsT);
  pos.x += Math.sin(P.bobT) * 0.012 * bobAmt - P.swayX * 0.6;
  pos.y += -Math.abs(Math.cos(P.bobT)) * 0.012 * bobAmt + P.swayY * 0.6 + Math.sin(t * 1.6) * 0.002;
  pos.z += P.kick * 0.07;
  const sprint = keys.ShiftLeft && keys.KeyW && P.adsT < 0.1 && P.onGround && hs > 2;
  g.rotation.set(P.kick * 0.12 + (sprint ? -0.35 : 0), sprint ? 0.6 : 0, sprint ? 0.25 : 0);
  if (P.reloadT > 0) { const w = WEAPONS[P.weapon]; const f = 1 - P.reloadT / w.reload; const dip = Math.sin(f * Math.PI); g.rotation.x -= dip * 0.6; g.rotation.z += dip * 0.5; pos.y -= dip * 0.08; }
  if (P.switchT > 0) pos.y -= P.switchT * 0.6;
  if (P.meleeT > 0) { const f = P.meleeT / 0.6; const sw = Math.sin((1 - f) * Math.PI); pos.z -= sw * 0.2; pos.x -= sw * 0.12; g.rotation.y += sw * 0.5; }
  g.position.copy(pos);
  // rail coil glow by charge state
  if (P.weapon === 2) g.children.forEach(c => { if (c.userData.coil !== undefined) { const ready = simT >= P.nextShot; c.material.emissiveIntensity = ready ? 2.5 + Math.sin(t * 6 + c.userData.coil) * 0.8 : 0.4; } });
  if (flashSprite.visible) { flashSprite.userData.t -= dt; if (flashSprite.userData.t <= 0) flashSprite.visible = false; g.updateMatrixWorld(); flashSprite.position.copy(g.userData.muzzle); g.localToWorld(flashSprite.position); }
  wFlashLight.intensity *= Math.exp(-30 * dt);
  muzzleLight.intensity *= Math.exp(-30 * dt);
  for (const l of boomLights) l.intensity *= Math.exp(-6 * dt);
}
let lastFrame = performance.now(), animTime = 0;
function update(dt){
  simT += dt;
  if (flowTimer <= 0) { const [gx, gz] = cellOf(P.pos.x, P.pos.z); if (gz * G + gx !== flowFrom || flowTimer < -1) { computeFlow(); flowTimer = 0.25; } else flowTimer = 0.25; } else flowTimer -= dt;
  updatePlayer(dt);
  updateWaves(dt);
  for (const e of enemies) updateEnemy(e, dt);
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
  updateBolts(dt); updateNades(dt);
  for (const gf of gateFx) { gf.pulse = Math.max(0, gf.pulse - dt * 1.5); gf.disc.material.opacity = 0.3 + gf.pulse * 0.6 + Math.sin(simT * 3) * 0.05; gf.ringM.material.emissiveIntensity = 2.6 + gf.pulse * 4; }
  for (const k in pressed) delete pressed[k];
  mouse.pressedL = false;
}
function applyCamera(dt){
  eyePos(camera.position);
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround && hs > 1) camera.position.y += Math.sin(P.bobT * 2) * 0.035 * Math.min(1, hs / 6) * (1 - P.adsT * 0.8);
  const tr = P.trauma * P.trauma;
  camera.rotation.y = P.yaw + P.recoilYaw + (rand() * 2 - 1) * 0.02 * tr;
  camera.rotation.x = P.pitch + P.recoil + (rand() * 2 - 1) * 0.02 * tr;
  camera.rotation.z = (rand() * 2 - 1) * 0.015 * tr - P.swayX * 0.3;
  const w = WEAPONS[P.weapon];
  const targetFov = THREE.MathUtils.lerp(settings.fov, w.adsFov, P.adsT);
  if (Math.abs(camera.fov - targetFov) > 0.01) { camera.fov = targetFov; camera.updateProjectionMatrix(); }
  void dt;
}
function frame(now){
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)); lastFrame = now; animTime += dt;
  if (state === 'playing') {
    // substep for stable collisions on slow frames
    const n = dt > 0.025 ? 2 : 1; for (let i = 0; i < n; i++) update(dt / n);
    applyCamera(dt); updateGun(dt); updateHUD(dt);
  } else if (state === 'title' || state === 'over') {
    // slow orbit cinematic
    const a = animTime * 0.05; camera.position.set(Math.sin(a) * 30, 9, Math.cos(a) * 30); camera.lookAt(0, 6, 0);
    if (camera.fov !== 70) { camera.fov = 70; camera.updateProjectionMatrix(); }
  }
  if (state !== 'paused') { updateParticles(dt); updateTracers(dt); for (const a of animated) a.fn(a.obj, animTime); }
  if (AC && droneGain) droneGain.gain.setTargetAtTime(state === 'playing' ? 0.05 : 0.025, AC.currentTime, 0.5);
  renderer.clear();
  renderer.render(scene, camera);
  if (state === 'playing' || state === 'paused') { renderer.clearDepth(); renderer.render(wScene, wCam); }
}
renderer.setAnimationLoop(frame);

// =============================== FLOW / MENUS ===============================
function resetGame(){
  for (const e of enemies) scene.remove(e.model.group); enemies.length = 0;
  for (const b of bolts) scene.remove(b.mesh); bolts.length = 0;
  for (const n of nades) scene.remove(n.mesh); nades.length = 0;
  for (const p of pickups) scene.remove(p.mesh); pickups.length = 0;
  Object.assign(P, { yaw: 0, pitch: 0, shield: 100, health: 100, shieldDelay: 0, alive: true, weapon: 0, grenades: 2, switchT: 0.5, reloadT: 0, nextShot: 0, shotIndex: 0, lastShot: -9, meleeT: 0, nadeT: 0, recoil: 0, recoilYaw: 0, kick: 0, trauma: 0, adsT: 0, score: 0, kills: 0, heads: 0, fired: 0, hits: 0, onGround: true });
  P.pos.set(0, 0, 40); P.vel.set(0, 0, 0);
  P.ammo = WEAPONS.map(w => ({ mag: w.mag, res: w.reserve }));
  simT = 0; wave = 0; waveState = 'break'; waveTimer = 5; spawnQueue = []; endless = false; flowFrom = -1; flowTimer = 0;
  hud.feed.innerHTML = '';
}
function startGame(){
  initAudio(); resetGame();
  ['title', 'over', 'pause'].forEach(id => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden');
  state = 'playing'; lastFrame = performance.now();
  requestLock();
  showMsg('HOLD THE RELAY', 'First wave incoming · ' + DIFF[settings.diff].name, 3, '#5ce1ff');
}
function pauseGame(){
  if (state !== 'playing') return;
  state = 'paused'; mouse.down = false; mouse.right = false;
  $('sens').value = settings.sens; $('fov').value = settings.fov; $('vol').value = settings.vol;
  $('pause').classList.remove('hidden');
}
function resumeGame(){
  $('pause').classList.add('hidden'); state = 'playing'; lastFrame = performance.now(); requestLock();
}
function gameOver(won){
  state = 'over'; if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.add('hidden'); $('pause').classList.add('hidden');
  if (P.score > best) { best = P.score; try { localStorage.setItem('starfall_best', String(best)); } catch (e) {} }
  $('overTitle').textContent = won ? 'RELAY SECURED' : 'K.I.A.';
  $('overTitle').style.color = won ? '#5ce1ff' : '#ff3b4f';
  $('overSub').textContent = won ? 'Ten waves held on ' + DIFF[settings.diff].name + '. The evac ship is down.' : 'You fell on wave ' + wave + '.';
  const acc = P.fired ? Math.round(P.hits / P.fired * 100) : 0;
  $('stats').innerHTML = `<span>Score</span><span>${P.score.toLocaleString()}</span><span>Best</span><span>${best.toLocaleString()}</span><span>Waves</span><span>${wave}</span><span>Kills</span><span>${P.kills}</span><span>Headshots</span><span>${P.heads}</span><span>Accuracy</span><span>${acc}%</span>`;
  $('endless').classList.toggle('hidden', !won);
  $('over').classList.remove('hidden');
  $('best').textContent = best.toLocaleString();
}
$('best').textContent = best.toLocaleString();
document.querySelectorAll('#diff button').forEach(b => {
  b.classList.toggle('on', +b.dataset.d === settings.diff);
  b.addEventListener('click', () => { settings.diff = +b.dataset.d; saveSettings(); document.querySelectorAll('#diff button').forEach(x => x.classList.toggle('on', x === b)); });
});
$('play').addEventListener('click', startGame);
$('again').addEventListener('click', startGame);
$('menu').addEventListener('click', () => { $('over').classList.add('hidden'); $('title').classList.remove('hidden'); state = 'title'; });
$('endless').addEventListener('click', () => {
  $('over').classList.add('hidden'); $('hud').classList.remove('hidden');
  endless = true; P.alive = true; waveState = 'break'; waveTimer = 5; state = 'playing'; lastFrame = performance.now(); requestLock();
  showMsg('ENDLESS MODE', 'They keep coming. So do you.', 3, '#ff4df0');
});
$('resume').addEventListener('click', resumeGame);
$('quit').addEventListener('click', () => { $('pause').classList.add('hidden'); gameOver(false); });
$('sens').addEventListener('input', e => { settings.sens = +e.target.value; saveSettings(); });
$('fov').addEventListener('input', e => { settings.fov = +e.target.value; saveSettings(); });
$('vol').addEventListener('input', e => { settings.vol = +e.target.value; if (master) master.gain.value = settings.vol; saveSettings(); });

// test/debug handle
window.__starfall = { get state(){ return state; }, P, enemies, WEAPONS, update, spawnEnemy, startGame, pauseGame, resumeGame, keys, mouse, pressed, boxes, flow, blocked, G,
  get wave(){ return wave; }, get waveState(){ return waveState; }, setWave(n){ wave = n - 1; waveState = 'break'; waveTimer = 0.01; }, renderer };
