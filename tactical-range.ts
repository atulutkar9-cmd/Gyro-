declare const THREE: any;
type Box = { x0: number; x1: number; z0: number; z1: number; top: number };
const $ = (id: string) => document.getElementById(id) as HTMLElement;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // static scene: bake once
renderer.shadowMap.needsUpdate = true;
const canvas: HTMLCanvasElement = renderer.domElement;
document.body.prepend(canvas);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9d4f0);
scene.fog = new THREE.Fog(0xa9d4f0, 18, 60);
const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 100);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight(0xdcefff, 0x8a8375, 0.75));
const sun = new THREE.DirectionalLight(0xfff1d6, 1.4);
sun.position.set(10, 18, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
sun.shadow.bias = -0.001;
scene.add(sun);

const grid = document.createElement('canvas');
grid.width = grid.height = 128;
const g = grid.getContext('2d')!;
g.fillStyle = '#aaa8a1'; g.fillRect(0, 0, 128, 128);
g.strokeStyle = '#8d8b85'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
const tex = new THREE.CanvasTexture(grid);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
tex.repeat.set(15, 15);
tex.encoding = THREE.sRGBEncoding;
tex.anisotropy = 4;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ map: tex }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const solids: Box[] = [];
function addBox(x: number, z: number, w: number, h: number, d: number, color: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, h / 2, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: h });
}
// Map: attackers at +z, defenders at -z, B left (-x), A right (+x). All heights start at y = 0.
const mats = new Map<number, any>();
const mat = (color: number) => mats.get(color) || mats.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true })).get(color);
function block(x0: number, x1: number, z0: number, z1: number, h: number, color: number) {
  addBox((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, color);
}
const SAND = 0xf2d9a6, SLATE = 0x51708f, STONE = 0xd9dcdf, CRATE = 0xd96c28, TRIM = 0x263442, H = 4;
for (const [a, b] of [[-15, -15], [15, 15]]) {
  const z = a < 0 ? -1 : 1;
  const zs = [z * 15, z * 15.5].sort((p, q) => p - q);
  block(-15.5, -3.5, zs[0], zs[1], H, SLATE);
  block(-3.5, 3.5, zs[0], zs[1], H, STONE);
  block(3.5, 15.5, zs[0], zs[1], H, SAND);
}
block(-15.5, -15, -15, 15, H, SLATE);
block(15, 15.5, -15, 15, H, SAND);
for (const k of [-1, 1]) {
  const span = (a: number, b: number) => [k * a, k * b].sort((p, q) => p - q);
  // Mid walls with a doorway at z -1.5..1.5, plus stepped 45-degree peek corners.
  const [z0, z1] = span(1.5, 8.25);
  block(-3.5, -3, z0, z1, H, STONE);
  block(3, 3.5, z0, z1, H, STONE);
  for (let n = 0; n < 4; n++) {
    const w = 1 - n * 0.25, [a, b] = span(1.5 + n * 0.25, 1.75 + n * 0.25);
    block(-3, -3 + w, a, b, H, TRIM);
    block(3 - w, 3, a, b, H, TRIM);
  }
  // Site entrances: wide into A, narrow into B.
  const [s0, s1] = span(7.75, 8.25);
  block(3.5, 6, s0, s1, H, SAND);
  block(11, 15, s0, s1, H, SAND);
  block(-15, -10, s0, s1, H, SLATE);
  block(-7, -3.5, s0, s1, H, SLATE);
}
block(-15, -12.5, -7.75, 7.75, H, SLATE);  // narrows the B room
block(-9.1, -7.9, -1.1, 0.1, H, STONE);    // B peek pillar
block(-12.5, -11, 2.7, 3.3, H, TRIM);      // archway piers
block(-6, -3.5, 2.7, 3.3, H, TRIM);
block(6.2, 7.8, -2.8, -1.2, 1.1, CRATE);
block(10.2, 11.8, 1.2, 2.8, 1.1, CRATE);

// Overhead pieces have no collision and sit above the highest jump from the floor.
function overhead(w: number, h: number, d: number, x: number, y: number, z: number, material: any) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); scene.add(m);
}
overhead(5, 0.75, 0.6, -8.5, 3.625, 3, mat(TRIM));
overhead(9, 0.15, 15.5, -8, 4.08, 0, new THREE.MeshBasicMaterial({ color: 0x6f8ba6 }));

// Floor paint: flat, unlit, no shadow casting.
function paint(geo: any, material: any, x: number, z: number, y = 0.006, spin = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(-Math.PI / 2, 0, spin);
  m.castShadow = false; scene.add(m);
}
function zone(letter: string, x: number, z: number, size: number, color: string) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const p = c.getContext('2d')!;
  p.fillStyle = color + '55'; p.fillRect(0, 0, 256, 256);
  p.strokeStyle = color; p.lineWidth = 16; p.strokeRect(8, 8, 240, 240);
  p.fillStyle = color; p.font = 'bold 150px system-ui'; p.textAlign = 'center'; p.textBaseline = 'middle';
  p.fillText(letter, 128, 136);
  const map = new THREE.CanvasTexture(c); map.encoding = THREE.sRGBEncoding;
  paint(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), x, z);
}
zone('A', 10, -4, 4, '#ff4655');
zone('B', -8.5, -4.5, 3.5, '#00e5ff');

const shape = new THREE.Shape();
[[0, 0.7], [0.55, 0.05], [0.2, 0.05], [0.2, -0.7], [-0.2, -0.7], [-0.2, 0.05], [-0.55, 0.05]]
  .forEach(([x, y], n) => n ? shape.lineTo(x, y) : shape.moveTo(x, y));
const arrow = new THREE.ShapeGeometry(shape);
const toA = new THREE.MeshBasicMaterial({ color: 0xff4655, toneMapped: false });
const toB = new THREE.MeshBasicMaterial({ color: 0x00b8d4, toneMapped: false });
for (const z of [11, 0, -11]) {
  paint(arrow, toA, 1.6, z, 0.01, -Math.PI / 2);
  paint(arrow, toB, -1.6, z, 0.01, Math.PI / 2);
}

const R = 0.35, SPEED = 4.6;
const GRAVITY = 18, JUMP = 7; // apex about 1.36, clears the 1.1 boxes
let vy = 0, eye = 1.65, crouched = false, grounded = true;
const pos = { x: 0, y: 0, z: 12 }, vel = { x: 0, z: 0 };
let yaw = 0, pitch = 0, gap = 5;
const LIMIT = THREE.MathUtils.degToRad(85);
function look(dx: number, dy: number, sens: number) {
  yaw -= dx * sens;
  pitch = Math.max(-LIMIT, Math.min(LIMIT, pitch - dy * sens));
}

function overlaps(b: Box) {
  return pos.x + R > b.x0 && pos.x - R < b.x1 && pos.z + R > b.z0 && pos.z - R < b.z1;
}

// Move one axis at a time so the player slides along surfaces.
function moveAxis(axis: 'x' | 'z', d: number) {
  pos[axis] += d;
  for (const b of solids) {
    if (pos.y >= b.top || !overlaps(b)) continue; // feet above the top: pass over
    const lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
    pos[axis] = d > 0 ? lo - R : hi + R;
  }
}

function setCrouch(on: boolean) {
  crouched = on;
  $('crouch').classList.toggle('on', on);
  $('crouch').setAttribute('aria-pressed', String(on));
}
function jump() {
  if (!grounded || hp <= 0) return;
  setCrouch(false);
  vy = JUMP;
  grounded = false;
}
// Buttons sit above the canvas, so their pointers never reach the stick or aim handlers.
function button(id: string, action: () => void) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('press'); action(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => el.classList.remove('press'));
}
button('jump', jump);
button('crouch', () => setCrouch(!crouched));

const stick = $('stick'), knob = $('knob');
const STICK = 55;
let moveId: number | null = null, lookId: number | null = null;
let ox = 0, oy = 0, jx = 0, jy = 0, lx = 0, ly = 0;
const keys = new Set<string>();

canvas.addEventListener('pointerdown', (e: PointerEvent) => {
  e.preventDefault();
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement !== canvas) {
      try { (canvas.requestPointerLock() as any)?.catch?.(() => {}); } catch {}
    }
  } else if (e.clientX < innerWidth / 2) {
    if (moveId !== null) return;
    moveId = e.pointerId; ox = e.clientX; oy = e.clientY;
    stick.style.cssText = `display:block;left:${ox}px;top:${oy}px`;
    knob.style.transform = '';
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (lookId !== null) return;
  lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e: PointerEvent) => {
  if (document.pointerLockElement === canvas) return;
  if (e.pointerId === moveId) {
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const k = Math.min(1, STICK / (Math.hypot(dx, dy) || 1));
    dx *= k; dy *= k;
    jx = dx / STICK; jy = dy / STICK;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    look(e.clientX - lx, e.clientY - ly, 0.005);
    lx = e.clientX; ly = e.clientY;
  }
});
function release(e: PointerEvent) {
  if (e.pointerId === moveId) { moveId = null; jx = jy = 0; stick.style.display = 'none'; }
  if (e.pointerId === lookId) lookId = null;
}
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, release as EventListener);
document.addEventListener('pointermove', e => {
  if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, 0.0022);
});
addEventListener('keydown', e => {
  keys.add(e.code);
  if (['Space', 'KeyV', 'ControlLeft', 'ControlRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Space') jump();
  if (e.code === 'KeyV' || e.code.startsWith('Control')) setCrouch(!crouched);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('contextmenu', e => e.preventDefault());

const walls = scene.children.filter((o: any) => o.isMesh && o.castShadow);
const hittable = scene.children.filter((o: any) => o.isMesh);

// The rifle has its own scene, drawn on top, so it never clips into walls.
const gunScene = new THREE.Scene(), gunCam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
gunScene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.2));
const key = new THREE.DirectionalLight(0xfff1d6, 0.9); key.position.set(-1, 2, 1); gunScene.add(key);
const gun = new THREE.Group(); gunScene.add(gun);
// Soft studio gradient so metal has something to reflect.
const env = document.createElement('canvas'); env.width = 64; env.height = 32;
const ec = env.getContext('2d')!, grad = ec.createLinearGradient(0, 0, 0, 32);
grad.addColorStop(0, '#dcefff'); grad.addColorStop(0.5, '#8d98a3'); grad.addColorStop(1, '#2d2a26');
ec.fillStyle = grad; ec.fillRect(0, 0, 64, 32); ec.fillStyle = '#fff'; ec.fillRect(8, 5, 10, 6); ec.fillRect(42, 8, 6, 4);
const envTex = new THREE.CanvasTexture(env); envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.encoding = THREE.sRGBEncoding;
gunScene.environment = envTex;
const rim = new THREE.DirectionalLight(0xbfe8ff, 1.1); rim.position.set(1.5, 0.6, -1.2); gunScene.add(rim);

const MS = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const metal = MS(0x454c57, 0.75, 0.32), poly = MS(0x1d2126, 0.08, 0.78), black = MS(0x0c0d0f, 0.3, 0.65);
const trim = MS(0x2fb8a8, 0.85, 0.38), glove = MS(0x2a2f36, 0.05, 0.85), skin = MS(0xb98261, 0, 0.8);
function add(g: any, geo: any, m: any, x = 0, y = 0, z = 0, rx = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = false; g.add(o); return o;
}
// Side profile in [z, y] points, extruded across the gun's width with bevelled edges.
function prof(pts: number[][], w: number, holes: number[][] = []) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
  for (const [z, y, len, h] of holes) { // rounded vent slots
    const p = new THREE.Path(), r = h / 2;
    p.absarc(z, y, r, Math.PI / 2, Math.PI * 1.5, false); p.absarc(z + len, y, r, -Math.PI / 2, Math.PI / 2, false);
    s.holes.push(p);
  }
  const b = Math.min(0.006, w / 4), depth = w - 2 * b;
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 8 });
  geo.rotateY(-Math.PI / 2); geo.translate(depth / 2, 0, 0); return geo;
}
const cyl = (r: number, len: number, r2 = r) => new THREE.CylinderGeometry(r, r2, len, 16).rotateX(Math.PI / 2);
const tube = (pts: number[][], r: number) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z))), 20, r, 8);
function rail(g: any, z: number, n: number, y: number) {
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.008, 0.008), metal, n), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) teeth.setMatrixAt(i, m.makeTranslation(0, y, z - i * 0.016));
  g.add(teeth);
}
function hand(g: any, x: number, y: number, z: number, rx: number) {
  add(g, cyl(0.032, 0.07, 0.027), glove, x, y, z, rx);
  add(g, cyl(0.027, 0.13, 0.038), skin, x + 0.015, y - 0.045, z + 0.085, 0.5);
}
function reflex(g: any, z: number, y: number) {
  add(g, prof([[-0.035, 0], [0.035, 0], [0.028, 0.016], [-0.028, 0.016]], 0.036), metal, 0, y, z);
  add(g, new THREE.TorusGeometry(0.022, 0.0045, 8, 24), black, 0, y + 0.036, z - 0.01);
  add(g, new THREE.CircleGeometry(0.021, 24), new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.14, depthWrite: false }), 0, y + 0.036, z - 0.01);
  add(g, new THREE.CircleGeometry(0.0022, 10), new THREE.MeshBasicMaterial({ color: 0xff3048, toneMapped: false }), 0, y + 0.036, z - 0.008);
}
type Model = { g: any; bolt: any; mag: any; muzzle: number };
function rifle(silenced: boolean): Model {
  const g = new THREE.Group(), mg = new THREE.Group(); gun.add(g); g.add(mg);
  add(g, prof([[-0.14, 0], [-0.12, 0.04], [0.1, 0.042], [0.15, 0.022], [0.15, -0.012], [-0.14, -0.012]], 0.058), metal); // upper
  add(g, prof([[-0.11, -0.012], [0.14, -0.012], [0.12, -0.048], [0.015, -0.046], [0.005, -0.07], [-0.095, -0.07], [-0.11, -0.04]], 0.052), metal); // lower + flared magwell
  add(g, prof([[-0.33, -0.022], [-0.14, -0.03], [-0.14, 0.038], [-0.31, 0.034], [-0.34, 0.012]], 0.056,
    [[-0.305, 0.006, 0.03, 0.016], [-0.245, 0.006, 0.03, 0.016], [-0.185, 0.006, 0.022, 0.016]]), metal); // vented handguard
  add(g, prof([[-0.31, -0.038], [-0.17, -0.044], [-0.15, -0.026], [-0.32, -0.022]], 0.046), poly);
  add(g, cyl(0.011, 0.3), metal, 0, 0.006, -0.34);
  add(g, tube([[-0.14, -0.012], [-0.34, -0.012], [-0.4, -0.004]], 0.0045), metal);
  if (silenced) {
    add(g, cyl(0.025, 0.19), black, 0, 0.006, -0.52);
    for (const z of [-0.44, -0.6]) add(g, cyl(0.027, 0.012), metal, 0, 0.006, z);
  } else {
    add(g, cyl(0.016, 0.05, 0.019), metal, 0, 0.006, -0.51);
    add(g, cyl(0.02, 0.022, 0.015), black, 0, 0.006, -0.545, -0.22); // angled brake
  }
  rail(g, 0.08, 24, 0.047);
  for (const x of [-0.03, 0.03]) add(g, new THREE.BoxGeometry(0.003, 0.007, 0.21), trim, x, 0.016, -0.015);
  const bolt = add(g, cyl(0.007, 0.05), trim, 0.033, 0.03, 0.01);
  const s = new THREE.Shape();
  s.moveTo(-0.08, -0.05); s.lineTo(-0.012, -0.05); s.quadraticCurveTo(-0.022, -0.14, -0.075, -0.205);
  s.lineTo(-0.135, -0.175); s.quadraticCurveTo(-0.09, -0.12, -0.08, -0.05);
  const curved = new THREE.ExtrudeGeometry(s, { depth: 0.028, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  curved.rotateY(-Math.PI / 2); curved.translate(0.014, 0, 0); add(mg, curved, metal);
  for (let i = 0; i < 3; i++) add(mg, tube([[-0.088 - i * 0.012, -0.09 - i * 0.028], [-0.035 - i * 0.017, -0.095 - i * 0.032]], 0.0035), black).scale.x = 6;
  add(g, prof([[0.075, -0.045], [0.12, -0.045], [0.165, -0.15], [0.115, -0.16], [0.09, -0.1]], 0.036), poly);
  add(g, tube([[0.005, -0.048], [0.02, -0.088], [0.06, -0.092], [0.09, -0.07]], 0.0035), metal);
  add(g, tube([[0.05, -0.046], [0.046, -0.062], [0.052, -0.074]], 0.0035), trim);
  add(g, tube([[0.15, 0.018], [0.29, 0.016]], 0.01), metal);
  add(g, tube([[0.14, -0.035], [0.2, -0.045], [0.29, -0.075]], 0.008), metal);
  add(g, prof([[0.27, 0.035], [0.315, 0.03], [0.315, -0.095], [0.28, -0.09]], 0.042), poly);
  reflex(g, 0.02, 0.05);
  hand(g, 0.004, -0.095, 0.125, -0.35); hand(g, -0.012, -0.062, -0.24, 0);
  return { g, bolt, mag: mg, muzzle: silenced ? -0.63 : -0.57 };
}
function sidearm(): Model {
  const g = new THREE.Group(), bolt = new THREE.Group(), mg = new THREE.Group(); gun.add(g); g.add(bolt, mg);
  add(bolt, prof([[-0.2, -0.002], [-0.19, 0.038], [0.07, 0.04], [0.085, 0.025], [0.085, -0.002]], 0.042), metal);
  for (let i = 0; i < 4; i++) add(bolt, new THREE.BoxGeometry(0.046, 0.026, 0.004), black, 0, 0.018, 0.04 + i * 0.009);
  for (const x of [-0.022, 0.022]) add(bolt, new THREE.BoxGeometry(0.002, 0.006, 0.15), trim, x, 0.014, -0.08);
  add(bolt, new THREE.BoxGeometry(0.008, 0.014, 0.012), black, 0, 0.045, -0.175);
  add(g, cyl(0.01, 0.05), black, 0, 0.018, -0.205);
  add(g, prof([[-0.18, -0.004], [0.08, -0.004], [0.075, -0.032], [-0.17, -0.03]], 0.038), poly);
  add(g, prof([[0.02, -0.03], [0.07, -0.03], [0.11, -0.145], [0.055, -0.155]], 0.036), poly);
  add(g, tube([[-0.05, -0.03], [-0.035, -0.068], [0.008, -0.07], [0.032, -0.055]], 0.0035), metal);
  add(g, tube([[-0.006, -0.03], [-0.012, -0.045], [-0.005, -0.055]], 0.003), trim);
  add(mg, new THREE.BoxGeometry(0.03, 0.012, 0.06), metal, 0, -0.158, 0.085, -0.25);
  hand(g, 0.004, -0.09, 0.07, -0.35);
  return { g, bolt, mag: mg, muzzle: -0.24 };
}
const MODELS: any = { vandal: rifle(false), phantom: rifle(true), sidearm: sidearm() };
let model: Model = MODELS.vandal, vk = 0;

const star = document.createElement('canvas'); star.width = star.height = 128;
const sc = star.getContext('2d')!, glowG = sc.createRadialGradient(64, 64, 0, 64, 64, 64);
glowG.addColorStop(0, '#fff'); glowG.addColorStop(0.3, '#ffd45a'); glowG.addColorStop(1, '#ff6a0000');
sc.fillStyle = glowG; sc.beginPath();
for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 17 : i % 4 ? 46 : 64; sc.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
sc.fill();
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(star), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
flash.visible = false; gun.add(flash);
function setModel(id: string) {
  const sheriff = id === 'sheriff';
  model = MODELS[id] || MODELS.sidearm;
  for (const k in MODELS) MODELS[k].g.visible = MODELS[k] === model;
  const pistol = model === MODELS.sidearm, size = sheriff ? 1.15 : 1;
  model.g.scale.setScalar(size); model.g.position.set(0, 0, pistol ? -0.06 : 0);
  trim.color.set(GUNS[id].tint);
  flash.position.set(0, pistol ? 0.018 : 0.006, model.muzzle * size + model.g.position.z);
  flash.scale.setScalar(id === 'phantom' ? 0.07 : 0.17);
}
renderer.autoClear = false;


// Fixed pools: no allocation spikes while spraying.
type Fx = { m: any; life: number; v: any };
function pool(n: number, geo: any, color: number) {
  const mat = new THREE.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2 });
  const items: Fx[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m);
    items.push({ m, life: 0, v: new THREE.Vector3() });
  }
  let next = 0;
  return { items, take: () => items[next++ % n] };
}
const tracers = pool(8, new THREE.BoxGeometry(0.012, 0.012, 1), 0xffe14a);
const decals = pool(40, new THREE.CircleGeometry(0.045, 8), 0x222222);
const sparks = pool(48, new THREE.BoxGeometry(0.025, 0.025, 0.025), 0xffc23d);

let audio: AudioContext | null = null, noise: AudioBuffer;
function unlock() {
  if (!audio) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    audio = new AC() as AudioContext;
    noise = audio.createBuffer(1, audio.sampleRate * 0.2, audio.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, true);
function burst(freq: number, len: number, vol: number, delay = 0, type: BiquadFilterType = 'lowpass') {
  if (!audio) return;
  const at = audio.currentTime + delay;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), a = audio.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(0.001, at + len);
  s.connect(f).connect(a).connect(audio.destination);
  s.start(at); s.stop(at + len);
}
function thump() {
  if (!audio) return;
  const at = audio.currentTime, o = audio.createOscillator(), a = audio.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(170, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.11);
  a.gain.setValueAtTime(0.45, at); a.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
  o.connect(a).connect(audio.destination); o.start(at); o.stop(at + 0.12);
}

let MAG = 25; const RELOAD = 1.6;
let ammo = MAG, reserve = 75, reloading = 0, cooldown = 0, heat = 0, punch = 0, flashT = 0, aim = 0, bob = 0, clock = 0;
let fireId: number | null = null, mouseFire = false, ads = false, auto = false;
function hud() { $('ammo').textContent = ult ? `Knives ${knives}` : reloading ? 'Reloading' : `${ammo} / ${reserve}`; }
function reload() {
  if (ult || reloading || ammo === MAG || !reserve) return;
  reloading = RELOAD; hud();
  burst(2500, 0.04, 0.5, 0.15, 'highpass'); burst(3200, 0.05, 0.6, 1.1, 'highpass'); burst(1800, 0.06, 0.5, 1.35, 'bandpass');
}
function toggleAds() { ads = !ads; $('ads').classList.toggle('on', ads); }
button('ads', toggleAds);
button('reload', reload);
button('auto', () => { auto = !auto; $('auto').textContent = 'Auto-Fire: ' + (auto ? 'ON' : 'OFF'); $('auto').classList.toggle('on', auto); });
const fire = $('fire');
fire.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (fireId !== null) return;
  fireId = e.pointerId; fire.setPointerCapture(e.pointerId); fire.classList.add('press');
});
function stopFire(e: PointerEvent) { if (e.pointerId === fireId) { fireId = null; fire.classList.remove('press'); } }
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(n, stopFire as EventListener);
function mouse(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  const locked = document.pointerLockElement === canvas;
  mouseFire = locked && !!(e.buttons & 1);
  if (locked && e.button === 2 && e.buttons & 2) toggleAds();
}
for (const n of ['pointerdown', 'pointerup', 'pointermove']) document.addEventListener(n, mouse as EventListener);
addEventListener('keydown', e => { if (e.code === 'KeyR') reload(); });
addEventListener('blur', () => { mouseFire = false; fireId = null; fire.classList.remove('press'); });

const ray = new THREE.Raycaster();
const centre = new THREE.Vector2();
function cast(spread: number) {
  const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
  camera.updateMatrixWorld();
  ray.setFromCamera(centre, camera);
  ray.ray.direction.add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(camera.quaternion)).normalize();
  return ray.intersectObjects(hittable, false).find((h: any) => !h.object.userData.bot?.dead);
}
function shoot(spread: number) {
  const hit = cast(spread);
  ammo--; cooldown = W.rate; flashT = 0.045;
  flash.material.rotation = Math.random() * 6; vk = 1;
  if (W === GUNS.phantom) burst(1100, 0.08, 0.35); else { burst(3800, 0.13, 0.7); thump(); }
  hud();
  heat = Math.min(1, heat + 0.14);
  punch = Math.min(0.07, punch + (crouched ? 0.006 : 0.01));
  const end = hit ? hit.point : ray.ray.at(40, new THREE.Vector3());
  const tr = tracers.take();
  tr.m.position.set(0.16 * (1 - aim * 0.75), -0.12, -0.8).applyMatrix4(camera.matrixWorld);
  tr.v.copy(end).sub(tr.m.position);
  tr.life = 0.08; tr.m.visible = true;
  tr.m.scale.z = Math.min(2.5, tr.v.length() * 0.4);
  tr.v.divideScalar(tr.life); tr.m.lookAt(end);
  if (!hit) return;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const bot: Bot | undefined = hit.object.userData.bot;
  if (bot) damage(bot, hit.object.userData.head);
  else {
    const d = decals.take();
    d.m.position.copy(end).addScaledVector(n, 0.004);
    d.m.lookAt(end.clone().add(n)); d.m.visible = true;
  }
  for (let i = 0; i < 6; i++) {
    const s = sparks.take();
    s.m.position.copy(end); s.m.visible = true; s.life = 0.22;
    s.v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(3).addScaledVector(n, 2);
  }
}

// Abilities
const CD = [6, 10, 8], cds = [0, 0, 0];
let charge = 0, knives = 0, ult = false, dashT = 0, kick = 0, dashX = 0, dashZ = 0, smokeT = 0;
const orb = (r: number, color: number, o = 1) => new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14),
  new THREE.MeshBasicMaterial({ color, transparent: o < 1, opacity: o, toneMapped: false }));
const smoke = orb(2.3, 0x6d579c, 0.95); smoke.material.side = THREE.DoubleSide; smoke.material.depthWrite = false;
smoke.visible = false; scene.add(smoke);
const shots = [orb(0.14, 0xb06bff), orb(0.14, 0xffd23f)].map(m => {
  m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), t: 0 };
});
const blades = pool(6, new THREE.BoxGeometry(0.05, 0.05, 1), 0x35f0ff);
const knifeGeo = new THREE.OctahedronGeometry(1), knifeMat = new THREE.MeshBasicMaterial({ color: 0x35f0ff, toneMapped: false });
const ring = [-15, 25, 90, 155, 195].map(a => {
  const m = new THREE.Mesh(knifeGeo, knifeMat); m.scale.set(0.012, 0.075, 0.006);
  m.userData.a = a * Math.PI / 180; m.visible = false; gunScene.add(m); return m;
});
function smoked(a: any, b: any) {
  return smokeT > 0 && new THREE.Line3(a, b).closestPointToPoint(smoke.position, true, new THREE.Vector3())
    .distanceTo(smoke.position) < 2.3 * smoke.scale.x;
}
function setUlt(on: boolean) {
  ult = on; knives = on ? 5 : 0; gun.visible = !on; reloading = 0; hud();
}
function toss(i: number) {
  const p = shots[i];
  camera.getWorldDirection(p.v);
  p.m.position.copy(camera.position);
  p.v.multiplyScalar(i ? 9 : 11); p.v.y += 2.5;
  p.t = i ? 0.7 : 2; p.m.visible = true;
  burst(900, 0.12, 0.2, 0, 'bandpass');
}
function ability(i: number) {
  if (phase !== 'live' || hp <= 0) return;
  if (i === 3) {
    if (!ult && charge >= 3) { charge = 0; setUlt(true); tone(660, 0.4, 0.2); tone(990, 0.5, 0.15); }
    return;
  }
  if (cds[i] > 0) return;
  cds[i] = CD[i];
  if (i) return toss(i - 1);
  let x = jx + (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  let z = jy + (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  if (Math.hypot(x, z) < 0.08) { x = 0; z = -1; }
  const l = Math.hypot(x, z), sin = Math.sin(yaw), cos = Math.cos(yaw);
  dashX = (x * cos + z * sin) / l; dashZ = (z * cos - x * sin) / l;
  dashT = 0.16; kick = 1;
  burst(700, 0.18, 0.5, 0, 'bandpass'); burst(2200, 0.18, 0.35, 0.07, 'bandpass');
}
[0, 1, 2, 3].forEach(i => button('ab' + i, () => ability(i)));
addEventListener('keydown', e => {
  const i = ['KeyQ', 'KeyE', 'KeyC', 'KeyX'].indexOf(e.code);
  if (i >= 0 && !e.repeat) ability(i);
});
function updatePowers(dt: number) {
  if (dashT > 0) {
    const d = Math.min(dt, dashT) * 21 / 3;
    for (let n = 0; n < 3; n++) { moveAxis('x', dashX * d); moveAxis('z', dashZ * d); }
    dashT -= dt;
  }
  kick *= Math.exp(-7 * dt);
  shots.forEach((p, i) => {
    if (!p.m.visible) return;
    p.v.y -= 9 * dt; p.t -= dt;
    const q = p.m.position.clone().addScaledVector(p.v, dt);
    const hitWall = q.y < 0.14 || solids.some(b => q.x > b.x0 && q.x < b.x1 && q.z > b.z0 && q.z < b.z1 && q.y < b.top);
    if (!hitWall) p.m.position.copy(q);
    else if (i) p.v.set(0, 0, 0); // flash rests against the surface until its fuse ends
    if (p.t > 0 && (i || !hitWall)) return;
    p.m.visible = false;
    if (!i) {
      smoke.position.copy(p.m.position); smoke.position.y = Math.max(1, smoke.position.y);
      smokeT = 8; tone(130, 0.3, 0.5); burst(600, 0.2, 0.6);
      return;
    }
    replay('blind'); tone(2600, 0.9, 0.2); tone(3900, 0.6, 0.1);
    for (const bot of bots) {
      const from = new THREE.Vector3(bot.g.position.x, 1.65, bot.g.position.z);
      const dir = p.m.position.clone().sub(from), dist = dir.length();
      dir.normalize(); sight.set(from, dir); sight.far = dist;
      const facing = dir.x * Math.sin(bot.g.rotation.y) + dir.z * Math.cos(bot.g.rotation.y) > 0.2;
      if (!bot.dead && facing && dist < 14 && !smoked(from, p.m.position) && !sight.intersectObjects(walls, false).length) bot.stun = 2.5;
    }
  });
  smokeT -= dt; smoke.visible = smokeT > 0;
  smoke.scale.setScalar(Math.max(0.05, Math.min(1, (8 - smokeT) * 4, smokeT * 2)));
  ring.forEach((m, n) => {
    m.visible = ult && n < knives;
    m.position.set(Math.cos(m.userData.a) * 0.21 * camera.aspect, Math.sin(m.userData.a) * 0.19 + Math.sin(clock * 3 + n) * 0.008, -0.6);
    m.rotation.z = m.userData.a - Math.PI / 2;
  });
  for (let i = 0; i < 4; i++) {
    const el = $('ab' + i);
    if (i < 3) cds[i] = Math.max(0, cds[i] - dt);
    const left = i < 3 ? cds[i] / CD[i] : ult ? 0 : 1 - charge / 3;
    el.style.setProperty('--cd', Math.round(left * 360) + 'deg');
    const label = i < 3 ? (cds[i] ? String(Math.ceil(cds[i])) : '●') : ult ? String(knives) : charge + '/3';
    if (el.lastElementChild!.textContent !== label) el.lastElementChild!.textContent = label;
  }
}
function throwKnife() {
  const hit = cast(0);
  cooldown = 0.4; knives--;
  burst(5000, 0.09, 0.4, 0, 'highpass'); tone(1400, 0.12, 0.12);
  const end = hit ? hit.point : ray.ray.at(40, new THREE.Vector3());
  const b = blades.take();
  b.m.position.set(0.15, -0.1, -0.6).applyMatrix4(camera.matrixWorld);
  b.v.copy(end).sub(b.m.position).divideScalar(0.1); b.life = 0.1; b.m.visible = true;
  b.m.scale.z = 0.6; b.m.lookAt(end);
  const bot: Bot | undefined = hit?.object.userData.bot;
  if (bot) damage(bot, hit.object.userData.head);
  if (knives <= 0) setUlt(false); else hud();
}
function resetPowers() {
  cds.fill(0); smokeT = dashT = kick = 0;
  for (const p of shots) p.m.visible = false;
  setUlt(false);
}

type Bot = { g: any; a: number[]; b: number[]; hp: number; dead: boolean; to: number; wait: number; react: number; cd: number; fall: number; stun: number; icon: any };
let hp = 100;
const enemyTracers = pool(10, new THREE.BoxGeometry(0.03, 0.03, 1), 0xff2222);
const suit = mat(0x232c38), plateMat = mat(0x39475a);
const glow = new THREE.MeshBasicMaterial({ color: 0xff5a1f, toneMapped: false });
const hidden = new THREE.MeshBasicMaterial({ visible: false });
// Patrol routes are straight lines that stay clear of walls and crates.
const bots: Bot[] = [[[7, -3.7], [9.5, -3.7]], [[13, 0], [11, -6]], [[-11, -2], [-11, -6]], [[-7, -3], [-5, -6]], [[-2, -6], [2, -9.5]]]
  .map(([a, b]) => {
    const g = new THREE.Group(); g.rotation.order = 'YXZ'; scene.add(g);
    const bot: Bot = { g, a, b, hp: 100, dead: false, to: 1, wait: 0, react: 0, cd: 0, fall: 0, stun: 0, icon: null };
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const p = c.getContext('2d')!; p.font = '56px system-ui'; p.textAlign = 'center'; p.fillStyle = '#ffe14a'; p.fillText('✸', 32, 52);
    bot.icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), toneMapped: false }));
    bot.icon.position.y = 2.15; bot.icon.scale.setScalar(0.5); bot.icon.visible = false; g.add(bot.icon);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: any) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); g.add(mesh); return mesh;
    };
    for (const k of [-1, 1]) {
      box(0.19, 0.8, 0.22, k * 0.14, 0.4, 0, suit);
      box(0.14, 0.62, 0.18, k * 0.38, 1.12, 0.04, suit);
      box(0.24, 0.13, 0.3, k * 0.36, 1.45, 0, glow);
    }
    box(0.56, 0.68, 0.32, 0, 1.14, 0, plateMat);
    box(0.32, 0.32, 0.32, 0, 1.68, 0, suit);
    box(0.26, 0.08, 0.04, 0, 1.71, 0.17, glow);
    box(0.08, 0.11, 0.55, 0.22, 1.15, 0.3, suit); // gun
    for (const head of [true, false]) {
      const h = head ? box(0.36, 0.36, 0.36, 0, 1.68, 0, hidden) : box(0.9, 1.5, 0.36, 0, 0.75, 0, hidden);
      h.userData = { bot, head }; hittable.push(h);
    }
    return bot;
  });

function tone(freq: number, len: number, vol: number) {
  if (!audio) return;
  const at = audio.currentTime, o = audio.createOscillator(), a = audio.createGain();
  o.frequency.value = freq; a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(a).connect(audio.destination); o.start(at); o.stop(at + len);
}
function replay(id: string) { const el = $(id); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
function damage(bot: Bot, head: boolean) {
  bot.hp -= ult ? 1000 : head ? W.head : W.body;
  $('mark').style.color = head ? '#ffd23f' : '#fff'; replay('mark');
  if (head) { tone(2100, 0.3, 0.3); tone(3350, 0.22, 0.2); } else tone(520, 0.07, 0.25);
  if (bot.hp > 0) return;
  bot.dead = true; bot.fall = 0; kills++; if (head) heads++; credits += 200; bot.icon.visible = false;
  if (ult) knives = 5; else charge = Math.min(3, charge + 1);
  $('feed').textContent = `YOU [${ult ? 'Blade Storm' : W.name}${head ? ', headshot' : ''}] BOT-${bots.indexOf(bot) + 1}`; replay('feed');
  if (hp > 0 && bots.every(b => b.dead)) endRound(true, 'Enemies eliminated');
}
function health() { $('hpfill').style.width = hp + '%'; $('hpnum').textContent = String(hp); }

const sight = new THREE.Raycaster();
function updateBots(dt: number, playerSpeed: number) {
  if (matchMedia('(orientation:portrait) and (pointer:coarse)').matches) return;
  bots.forEach(bot => {
    const g = bot.g;
    if (bot.dead) {
      bot.fall += dt;
      g.rotation.x = -Math.min(1, bot.fall * 3) * Math.PI / 2;
      g.visible = bot.fall < 0.9;
      return;
    }
    bot.icon.visible = bot.stun > 0;
    if (bot.stun > 0) { bot.stun -= dt; bot.react = 0; bot.icon.material.rotation += dt * 4; return; }
    const from = new THREE.Vector3(g.position.x, 1.65, g.position.z);
    const dir = new THREE.Vector3(pos.x, pos.y + eye - 0.1, pos.z).sub(from);
    const dist = dir.length();
    sight.set(from, dir.normalize()); sight.far = dist;
    const sees = phase === 'live' && hp > 0 && dist < 16 && !smoked(from, camera.position) && !sight.intersectObjects(walls, false).length;
    let face = g.rotation.y;
    bot.cd -= dt;
    if (sees) {
      face = Math.atan2(dir.x, dir.z);
      bot.react += dt;
      if (bot.react >= 0.45 && bot.cd <= 0) {
        bot.cd = 0.6 + Math.random() * 0.35;
        const hits = Math.random() < (playerSpeed > 1 ? 0.35 : 0.6);
        const start = from.clone().addScaledVector(dir, 0.6); start.y = 1.2;
        const end = new THREE.Vector3(pos.x, pos.y + eye - 0.3, pos.z);
        if (!hits) end.x += Math.random() < 0.5 ? -0.8 : 0.8;
        const tr = enemyTracers.take();
        tr.m.position.copy(start); tr.v.copy(end).sub(start); tr.life = 0.12; tr.m.visible = true;
        tr.m.scale.z = 1.5; tr.v.divideScalar(tr.life); tr.m.lookAt(end);
        burst(1400, 0.12, 0.25);
        if (hits) {
          const soak = Math.min(shield, 12); shield -= soak; shieldHud();
          hp = Math.max(0, hp - (12 - soak)); health(); replay('hurt');
          if (!hp) endRound(false, 'You were eliminated');
        }
      }
    } else {
      bot.react = 0;
      const [x, z] = bot.to ? bot.b : bot.a;
      const dx = x - g.position.x, dz = z - g.position.z, d = Math.hypot(dx, dz);
      if (bot.wait > 0) bot.wait -= dt;
      else if (d < 0.05) { bot.to = 1 - bot.to; bot.wait = 1.2 + Math.random(); }
      else {
        const step = Math.min(d, 1.1 * dt);
        g.position.x += dx / d * step; g.position.z += dz / d * step;
        face = Math.atan2(dx, dz);
      }
    }
    const turn = Math.atan2(Math.sin(face - g.rotation.y), Math.cos(face - g.rotation.y));
    g.rotation.y += turn * (1 - Math.exp(-10 * dt));
  });
}
function newRound() {
  hp = 100; health();
  Object.assign(pos, { x: 0, y: 0, z: 12 }); vel.x = vel.z = vy = yaw = pitch = heat = punch = reloading = 0;
  ammo = MAG; reserve = W.res; hud(); setCrouch(false);
  for (const b of bots) {
    b.hp = 100; b.dead = false; b.react = b.wait = b.fall = b.stun = 0; b.icon.visible = false; b.to = 1;
    b.g.position.set(b.a[0], 0, b.a[1]); b.g.rotation.set(0, 0, 0); b.g.visible = true;
  }
  for (const d of decals.items) d.m.visible = false;
  resetPowers();
  $('end').style.display = 'none';
}
// Spike match: first to 5 rounds.
const GUNS: any = {
  vandal: { name: 'Vandal', cost: 2900, mag: 25, res: 75, rate: 0.1, head: 160, body: 40, spread: 1, len: 1, tint: 0x2fb8a8 },
  phantom: { name: 'Phantom', cost: 2900, mag: 30, res: 90, rate: 0.09, head: 140, body: 39, spread: 0.55, len: 1, tint: 0x8a6cff },
  sheriff: { name: 'Sheriff', cost: 800, mag: 6, res: 24, rate: 0.4, head: 159, body: 55, spread: 0.8, len: 0.6, tint: 0xd9b25f },
  classic: { name: 'Classic', cost: 0, mag: 12, res: 36, rate: 0.18, head: 78, body: 26, spread: 0.9, len: 0.5, tint: 0x9aa4ae },
};
const ARMOR: any = { 25: 400, 50: 1000 };
const ZONES = [[10, -4, 2], [-8.5, -4.5, 1.75]]; // x, z, half size
let W = GUNS.classic, gunId = 'classic', armor = 0, shield = 0, credits = 3900;
let phase = 'buy', us = 0, them = 0, timer = 90, buyT = 5, endT = 0, spikeT = 0, beepT = 0;
let planted = false, hold = 0, plantId: number | null = null, kills = 0, heads = 0, mapT = 0;
let base = { credits, gunId, armor };

const spike = new THREE.Group(); spike.visible = false; scene.add(spike);
const red = new THREE.MeshBasicMaterial({ color: 0xff2b3d, toneMapped: false, side: THREE.DoubleSide });
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.55, 8), mat(0x232c38)); body.position.y = 0.275;
const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), red); core.position.y = 0.68;
const pulse = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), red); pulse.rotation.x = -Math.PI / 2; pulse.position.y = 0.04;
spike.add(body, core, pulse);

function shieldHud() { $('shfill').style.width = shield * 2 + '%'; }
function equip() {
  W = GUNS[gunId]; MAG = W.mag; ammo = W.mag; reserve = W.res; shield = armor;
  setModel(gunId);
  shieldHud(); hud();
}
function scoreHud() {
  $('score').textContent = `${us} - ${them}`;
  $('cr').textContent = `${credits} CR`;
  for (const id in GUNS) $('buy-' + id).classList.toggle('on', id === gunId);
  for (const a in ARMOR) $('buy-' + a).classList.toggle('on', armor === +a);
}
function pick(gid: string, ar: number) {
  const cost = (gid !== base.gunId ? GUNS[gid].cost : 0) + (ar !== base.armor ? ARMOR[ar] || 0 : 0);
  if (phase !== 'buy' || cost > base.credits) return;
  gunId = gid; armor = ar; credits = base.credits - cost;
  tone(1200, 0.06, 0.2); equip(); scoreHud();
}
for (const id in GUNS) button('buy-' + id, () => pick(id, armor));
for (const a in ARMOR) button('buy-' + a, () => pick(gunId, armor === +a ? base.armor : +a));

function startBuy() {
  phase = 'buy'; buyT = 5; timer = 90; planted = false; hold = 0; plantId = null; spike.visible = false;
  newRound(); base = { credits, gunId, armor };
  equip(); scoreHud(); $('buy').style.display = 'flex';
}
function endRound(won: boolean, why: string) {
  if (phase !== 'live') return;
  phase = 'end'; endT = 2.5; plantId = null; mouseFire = false; keys.clear();
  if (won) us++; else them++;
  credits = Math.min(9000, credits + (won ? 3000 : 1900));
  if (hp <= 0) { gunId = 'classic'; armor = 0; } else armor = shield >= 50 ? 50 : shield >= 25 ? 25 : 0;
  (won ? [523, 659, 784] : [392, 311, 233]).forEach((f, i) => setTimeout(() => tone(f, 0.3, 0.25), i * 160));
  $('title').textContent = `${won ? 'ROUND WON' : 'ROUND LOST'}: ${why}`;
  $('again').style.display = 'none'; $('end').style.display = 'grid';
  if (document.pointerLockElement) document.exitPointerLock();
  scoreHud();
}
function resetMatch() {
  us = them = kills = heads = charge = 0; credits = 3900; gunId = 'classic'; armor = 0;
  startBuy();
}
button('again', resetMatch);

const plantBtn = $('plant');
plantBtn.addEventListener('pointerdown', e => { e.preventDefault(); plantId = e.pointerId; plantBtn.setPointerCapture(e.pointerId); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'])
  plantBtn.addEventListener(n, ((e: PointerEvent) => { if (e.pointerId === plantId) plantId = null; }) as EventListener);

const radar = $('map') as HTMLCanvasElement, rc = radar.getContext('2d')!;
function drawMap() {
  const P = (v: number) => (v + 15.5) * radar.width / 31;
  const dot = (x: number, z: number, r: number, color: string) => { rc.fillStyle = color; rc.beginPath(); rc.arc(P(x), P(z), r, 0, 7); rc.fill(); };
  rc.clearRect(0, 0, radar.width, radar.height);
  rc.fillStyle = '#dfe8ee';
  for (const b of solids) rc.fillRect(P(b.x0), P(b.z0), P(b.x1) - P(b.x0), P(b.z1) - P(b.z0));
  rc.font = 'bold 26px system-ui'; rc.textAlign = 'center';
  rc.fillStyle = '#ff4655'; rc.fillText('A', P(10), P(-3)); rc.fillStyle = '#00e5ff'; rc.fillText('B', P(-8.5), P(-3.5));
  // Spotted = near, in front of you, and not hidden by a wall or smoke.
  const me = new THREE.Vector3(pos.x, pos.y + eye, pos.z);
  for (const b of bots) {
    if (b.dead) continue;
    const to = new THREE.Vector3(b.g.position.x, 1.5, b.g.position.z), dir = to.clone().sub(me), d = dir.length();
    dir.normalize(); sight.set(me, dir); sight.far = d;
    if (d < 22 && -dir.x * Math.sin(yaw) - dir.z * Math.cos(yaw) > 0.4 && !smoked(me, to) && !sight.intersectObjects(walls, false).length)
      dot(to.x, to.z, 6, '#ff3b30');
  }
  if (planted) dot(spike.position.x, spike.position.z, 7 + 4 * Math.abs(Math.sin(clock * 5)), '#ff2b3daa');
  rc.save(); rc.translate(P(pos.x), P(pos.z)); rc.rotate(-yaw);
  rc.fillStyle = '#35ff7a'; rc.beginPath(); rc.moveTo(0, -11); rc.lineTo(7, 8); rc.lineTo(-7, 8); rc.fill(); rc.restore();
}

function updateMatch(dt: number) {
  if (matchMedia('(orientation:portrait) and (pointer:coarse)').matches) return;
  if (phase === 'buy') {
    buyT -= dt; $('count').textContent = `Round starts in ${Math.max(1, Math.ceil(buyT))}`;
    if (buyT <= 0) { phase = 'live'; $('buy').style.display = 'none'; tone(880, 0.2, 0.2); }
  } else if (phase === 'end' && (endT -= dt) <= 0) {
    if (us < 5 && them < 5) startBuy();
    else {
      phase = 'over';
      $('title').innerHTML = `${us >= 5 ? 'VICTORY' : 'DEFEAT'} ${us} - ${them}<br><small>Kills ${kills} · Headshots ${heads}</small>`;
      $('again').style.display = 'block';
    }
  }
  const zone = ZONES.find(([x, z, h]) => Math.abs(pos.x - x) < h && Math.abs(pos.z - z) < h);
  const can = phase === 'live' && !planted && grounded && !!zone;
  plantBtn.style.display = can ? 'block' : 'none';
  hold = can && (plantId !== null || keys.has('KeyF')) ? hold + dt : 0;
  plantBtn.style.setProperty('--p', Math.min(360, hold * 120) + 'deg');
  if (hold >= 3) {
    planted = true; hold = 0; spikeT = 30; beepT = 0;
    spike.position.set(pos.x, pos.y, pos.z); spike.visible = true; tone(440, 0.6, 0.35);
  }
  if (phase === 'live') {
    if (planted) {
      spikeT -= dt; beepT -= dt;
      if (beepT <= 0) { beepT = Math.max(0.12, spikeT / 30); tone(1500, 0.07, 0.25); }
      if (spikeT <= 0) { burst(300, 0.2, 1); tone(60, 0.8, 0.8); endRound(true, 'Spike detonated'); }
    } else if ((timer -= dt) <= 0) endRound(false, 'Time ran out');
  }
  const p = (clock * (planted ? 1 + (30 - spikeT) / 12 : 1)) % 1;
  pulse.scale.setScalar(0.3 + p * 1.4);
  const sec = Math.max(0, Math.ceil(timer));
  $('timer').textContent = planted ? '◆ SPIKE' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  $('timer').classList.toggle('red', planted);
  bots.forEach((b, i) => $('dots').children[i].classList.toggle('dead', b.dead));
  if ((mapT -= dt) <= 0) { mapT = 0.1; drawMap(); }
}
resetMatch();

// Gyro (tilt-to-aim)
const gy = { mode: 'always', hip: 2, ads: 1, inv: false, swap: 0, alt: false };
try { Object.assign(gy, JSON.parse(localStorage.getItem('gyro2') || '{}')); } catch {}
let gyroOpen = false, gotMotion = false, listening = false;
let rawYaw = 0, rawPitch = 0, softYaw = 0, softPitch = 0, motionAt = 0;

function onMotion(e: DeviceMotionEvent) {
  const r = e.rotationRate;
  if (!r || r.alpha === null || r.beta === null || r.gamma === null) return;
  gotMotion = true; motionAt = performance.now();
  // Current spec: alpha = device x, beta = y. Some browsers use the older order (beta = x, gamma = y).
  const wx = gy.alt ? r.beta : r.alpha, wy = gy.alt ? r.gamma : r.beta;
  const angle = screen.orientation?.angle ?? (window as any).orientation ?? 0;
  // Turn device axes into screen axes for each way of holding the phone.
  if (angle === 90) { rawYaw = wx; rawPitch = -wy; }
  else if (angle === 270 || angle === -90) { rawYaw = -wx; rawPitch = wy; }
  else { rawYaw = wy; rawPitch = wx; }
}
function stopMotion() { rawYaw = rawPitch = softYaw = softPitch = 0; }

// Called every frame: rate (deg/s) times frame time, added on top of touch aim.
function applyGyro(dt: number) {
  const active = gy.mode === 'always' || (gy.mode === 'scope' && ads);
  if (!active || phase !== 'live' || hp <= 0 || performance.now() - motionAt > 100) { softYaw = softPitch = 0; return; }
  const dead = (v: number) => Math.abs(v) < 0.15 ? 0 : v;
  const x = dead(rawYaw), y = dead(rawPitch);
  // Light low-pass when slow; flicks pass straight through.
  const a = Math.min(1, 1 - Math.exp(-60 * dt) + Math.hypot(x, y) / 60);
  softYaw += (x - softYaw) * a; softPitch += (y - softPitch) * a;
  const k = (ads ? gy.ads : gy.hip) * Math.PI / 180 * dt;
  const sx = gy.swap & 1 ? -1 : 1, sy = (gy.swap & 2 ? -1 : 1) * (gy.inv ? -1 : 1);
  look(-softYaw * k * sx, -softPitch * k * sy, 1);
}

function note(text: string) { $('gnote').textContent = text; }
// Must run from a tap: iOS only grants motion access then.
async function startGyro() {
  const D = (window as any).DeviceMotionEvent;
  if (!D) return note('This browser has no motion sensor support.');
  try {
    if (D.requestPermission && (await D.requestPermission()) !== 'granted') return note('Motion access was denied.');
  } catch { return note('Motion access is blocked here.'); }
  if (!listening) { addEventListener('devicemotion', onMotion); listening = true; }
  note('Waiting for motion data…');
  setTimeout(() => note(gotMotion ? 'Gyro ready.' : 'No motion data. This viewer may block the sensor: try the HTML file in your phone’s browser.'), 1500);
}
function showGyro() {
  for (const m of ['off', 'scope', 'always']) $('g-' + m).classList.toggle('on', gy.mode === m);
  for (const k of ['hip', 'ads'] as const) {
    ($('s-' + k) as HTMLInputElement).value = String(gy[k]); $('v-' + k).textContent = gy[k].toFixed(1);
  }
  $('g-inv').classList.toggle('on', gy.inv);
  $('g-inv').textContent = 'Invert Y: ' + (gy.inv ? 'ON' : 'OFF');
  $('g-swap').textContent = 'Swap sign: ' + ['none', 'X', 'Y', 'X + Y'][gy.swap];
  $('g-alt').textContent = 'Axes: ' + (gy.alt ? 'alternate' : 'standard');
}
function saveGyro() { showGyro(); try { localStorage.setItem('gyro2', JSON.stringify(gy)); } catch {} }
button('gyrobtn', () => { gyroOpen = true; mouseFire = false; keys.clear(); $('gyro').style.display = 'flex'; });
$('g-close').addEventListener('click', () => { gyroOpen = false; stopMotion(); $('gyro').style.display = 'none'; });
for (const m of ['off', 'scope', 'always']) $('g-' + m).addEventListener('click', () => { gy.mode = m; saveGyro(); if (m !== 'off') startGyro(); else note(''); });
for (const k of ['hip', 'ads'] as const) $('s-' + k).addEventListener('input', e => { gy[k] = +(e.target as HTMLInputElement).value; saveGyro(); });
// Recenter: level the view and treat the current holding angle as neutral.
$('g-center').addEventListener('click', () => { stopMotion(); pitch = 0; note('Recentered. Your current grip is now level.'); });
$('g-inv').addEventListener('click', () => { gy.inv = !gy.inv; saveGyro(); });
$('g-swap').addEventListener('click', () => { gy.swap = (gy.swap + 1) % 4; saveGyro(); });
$('g-alt').addEventListener('click', () => { gy.alt = !gy.alt; stopMotion(); saveGyro(); });
// iOS prompts from the GYRO tap; other browsers need no prompt, so start straight away.
$('gyrobtn').addEventListener('touchend', () => { if (gy.mode !== 'off') startGyro(); });
if (gy.mode !== 'off' && !(window as any).DeviceMotionEvent?.requestPermission) startGyro();
showGyro();

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  gunCam.aspect = camera.aspect;
  gunCam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const cross = $('cross');
let last = performance.now();
renderer.setAnimationLoop((now: number) => {
  if (gyroOpen) { last = now; return; } // paused while settings are open
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  let mx = jx + (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  let mz = jy + (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  if (len < 0.08 || phase !== 'live') mx = mz = 0; // joystick dead zone

  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const ease = 1 - Math.exp(-14 * dt);
  const max = crouched ? SPEED * 0.5 : SPEED;
  vel.x += ((mx * cos + mz * sin) * max - vel.x) * ease;
  vel.z += ((mz * cos - mx * sin) * max - vel.z) * ease;
  const bx = pos.x, bz = pos.z;
  moveAxis('x', vel.x * dt);
  moveAxis('z', vel.z * dt);

  // Land on the highest surface that was at or below the feet.
  let floorY = 0;
  for (const b of solids) if (overlaps(b) && b.top <= pos.y + 0.001) floorY = Math.max(floorY, b.top);
  vy -= GRAVITY * dt;
  pos.y += vy * dt;
  grounded = pos.y <= floorY;
  if (grounded) { pos.y = floorY; vy = 0; }
  eye += ((crouched ? 1.05 : 1.65) - eye) * (1 - Math.exp(-12 * dt));

  // Crosshair follows real movement: grows smoothly, snaps back faster.
  const speed = dt ? Math.hypot(pos.x - bx, pos.z - bz) / dt : 0;
  const moving = speed > 0.15;
  const target = !grounded ? 17 : (crouched ? 3 : 4) + (moving ? Math.min(speed / SPEED, 1) * 10 : 0);
  const bloomed = target + heat * 9;
  gap += (bloomed - gap) * (1 - Math.exp(-(bloomed > gap ? 14 : 28) * dt));
  cross.style.setProperty('--gap', gap.toFixed(2) + 'px');

  camera.position.set(pos.x, pos.y + eye, pos.z);
  camera.rotation.set(pitch + punch, yaw, 0);
  aim += ((ads ? 1 : 0) - aim) * (1 - Math.exp(-14 * dt));
  camera.fov = 65 - 15 * aim + 12 * kick; camera.updateProjectionMatrix();

  applyGyro(dt);
  updatePowers(dt);
  updateMatch(dt);
  camera.position.set(pos.x, pos.y + eye, pos.z);
  updateBots(dt, speed);
  cooldown -= dt; clock += dt;
  if (reloading && (reloading -= dt) <= 0) {
    const n = Math.min(MAG - ammo, reserve);
    ammo += n; reserve -= n; reloading = 0; hud();
  }
  const aimed = auto ? cast(0) : null;
  const onTarget = !!aimed?.object.userData.bot && !smoked(camera.position, aimed.point);
  const trigger = phase === 'live' && (fireId !== null || mouseFire || onTarget);
  if (trigger && ult && cooldown <= 0) throwKnife();
  else if (trigger && !ult && !reloading && cooldown <= 0) {
    // Zero spread for a settled first shot, standing or crouched.
    const spread = (!grounded ? 0.07 : moving ? 0.035 * Math.min(speed / SPEED, 1) : 0) + heat * 0.03 * W.spread;
    if (ammo) shoot(spread); else reload();
  }
  if (!ammo) reload();
  if (!trigger || reloading) heat = Math.max(0, heat - dt * 3);
  punch *= Math.exp(-9 * dt);

  if (grounded) bob += speed * dt * 2.2;
  const sway = (1 - aim * 0.8) * (grounded ? Math.min(speed / SPEED, 1) : 0);
  const r = reloading ? Math.sin(Math.PI * (1 - reloading / RELOAD)) : 0;
  gun.position.set(
    0.16 - 0.12 * aim + Math.cos(bob) * 0.012 * sway,
    -0.15 + 0.035 * aim + Math.sin(clock * 1.8) * 0.003 - Math.abs(Math.sin(bob)) * 0.014 * sway - r * 0.09,
    -0.46 + punch * 0.5 + vk * 0.035);
  gun.rotation.set(punch * 0.8 + vk * 0.08 - r * 0.4, 0.06 * (1 - aim), r * 0.8 - 0.03 * (1 - aim));
  vk *= Math.exp(-18 * dt);
  model.bolt.position.z = (model === MODELS.sidearm ? 0 : 0.01) + vk * 0.045;
  model.mag.position.y = -r * r * 0.14;
  flashT -= dt; flash.visible = flashT > 0;

  for (const f of [...tracers.items, ...enemyTracers.items, ...blades.items]) if (f.m.visible) { f.m.position.addScaledVector(f.v, dt); f.m.visible = (f.life -= dt) > 0; }
  for (const f of sparks.items) if (f.m.visible) { f.v.y -= 9 * dt; f.m.position.addScaledVector(f.v, dt); f.m.visible = (f.life -= dt) > 0; }

  renderer.clear();
  renderer.render(scene, camera);
  renderer.clearDepth();
  renderer.render(gunScene, gunCam);
});
