// 창원 빅트리, 미니어처로 보는 하루: a tilt-shift miniature film. window.render(t) is a pure function of time.
import * as THREE from 'three';
import { makePost } from './post.js';

const Q = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight, FPS = 24;
window.DUR = 30;

// ---------- helpers ----------
let seed = 20261214;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const ss = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 2, 9000);
const post = makePost(renderer, scene, camera, W, H, { ssaa: +(Q.get('ss') || 2), msaa: 4, ao: false });

// ---------- terrain ----------
const CITY_Y = -30, HILL_R = 150;
const groundH = (x, z) => {
  const r = Math.hypot(x, z);
  return CITY_Y + 30 * (1 - ss((r - 22) / (HILL_R - 22))) + (r > 30 && r < HILL_R ? Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.2 : 0);
};
// the park path: winds round the +x side of the hill up to the entrance at +z
const pathAt = (u) => {
  const r = 14 + 146 * Math.pow(1 - u, 1.0), a = Math.PI / 2 - 1.6 * Math.PI * (1 - u);
  const x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, groundH(x, z), z);
};
const PATH = []; for (let i = 0; i <= 400; i++) PATH.push(pathAt(i / 400));
const nearPath = (x, z, d) => { for (let i = 0; i < PATH.length; i += 4) if (Math.hypot(PATH[i].x - x, PATH[i].z - z) < d) return true; return false; };
{
  const g = new THREE.PlaneGeometry(3600, 3600, 300, 300); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color();
  const cA = new THREE.Color('#4a9a44'), cB = new THREE.Color('#72b45a'), cCity = new THREE.Color('#7b7f86');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    p.setY(i, groundH(x, z));
    c.copy(cA).lerp(cB, 0.5 + 0.5 * Math.sin(x * 0.05 + Math.cos(z * 0.04) * 2)).lerp(cCity, ss((r - 152) / 14));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; scene.add(m);
}
const ribbon = (pts, w, lift, color) => {
  const pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const n = V(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(w / 2), p = pts[i];
    pos.push(p.x + n.x, p.y + lift, p.z + n.z, p.x - n.x, p.y + lift, p.z - n.z);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m); return m;
};
ribbon(PATH, 4.2, 0.35, '#e9dcc0');
// plaza
{ const m = new THREE.Mesh(new THREE.CylinderGeometry(20, 21, 0.7, 64), new THREE.MeshStandardMaterial({ color: '#e4dccb', roughness: 1 })); m.position.y = 0.05; m.receiveShadow = true; scene.add(m); }
// ring road round the hill + boulevard
const RING_R = 172, ROAD_Z = 330;
{
  const pts = []; for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2; pts.push(V(Math.cos(a) * RING_R, CITY_Y, Math.sin(a) * RING_R)); }
  ribbon(pts, 15, 0.25, '#34363b');
  const dash = []; for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2; dash.push(V(Math.cos(a) * RING_R, CITY_Y, Math.sin(a) * RING_R)); }
  ribbon(dash, 0.5, 0.32, '#f4f1e6');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3200, 34), new THREE.MeshStandardMaterial({ color: '#34363b', roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, CITY_Y + 0.25, ROAD_Z); m.receiveShadow = true; scene.add(m);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(3200, 0.7), new THREE.MeshStandardMaterial({ color: '#f4f1e6' }));
  l.rotation.x = -Math.PI / 2; l.position.set(0, CITY_Y + 0.33, ROAD_Z); scene.add(l);
}
// bay
const inSea = (x, z) => x > 420 && z > 90;
const seaMat = new THREE.MeshStandardMaterial({ color: '#1f8fc9', roughness: 0.25, metalness: 0.1 });
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), seaMat); m.rotation.x = -Math.PI / 2; m.position.set(420 + 900, CITY_Y + 0.5, 90 + 900); scene.add(m); }

// ---------- city ----------
const texCanvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const facade = texCanvas(256, 256, (x) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { x.fillStyle = '#26384f'; x.fillRect(i * 42.6 + 9, j * 32 + 7, 25, 17); x.fillStyle = '#5d7fa6'; x.fillRect(i * 42.6 + 9, j * 32 + 7, 25, 5); }
  x.fillStyle = 'rgba(60,50,40,.18)'; x.fillRect(0, 232, 256, 24);
});
const facadeLit = texCanvas(256, 256, (x) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) if (rnd() < 0.5) { x.fillStyle = rnd() < 0.8 ? '#ffd58a' : '#cfe6ff'; x.fillRect(i * 42.6 + 9, j * 32 + 7, 25, 17); }
});
const wallMat = new THREE.MeshStandardMaterial({ map: facade, roughness: 0.85, emissive: '#ffffff', emissiveMap: facadeLit, emissiveIntensity: 0 });
const roofMat = new THREE.MeshStandardMaterial({ color: '#d9d4cc', roughness: 0.95 });
{
  const N = 2400, g = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(g, [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat], N);
  const clutter = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#aeb4bb', roughness: 0.8 }), N);
  const d = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
  const pal = ['#f6efe2', '#efe6d6', '#f3ede4', '#e9e2d4', '#f7f3ea', '#ffd9a0', '#ff9a8a', '#9ed6e8', '#f3c7d4', '#bfe3b5'];
  for (let gx = -1500; gx <= 1500 && n < N; gx += 46) for (let gz = -1500; gz <= 1500 && n < N; gz += 46) {
    const x = gx + rr(-5, 5), z = gz + rr(-5, 5), r = Math.hypot(x, z);
    if (r < RING_R + 28 || r > 1500 || inSea(x - 30, z - 30) || Math.abs(z - ROAD_Z) < 40 || rnd() < 0.1) continue;
    const near = Math.exp(-Math.abs(z - ROAD_Z) / 200);
    const h = rr(9, 22) + (rnd() < 0.18 + near * 0.3 ? rr(14, 34) : 0), w = rr(20, 32), dp = rr(20, 32);
    d.position.set(x, CITY_Y + h / 2, z); d.scale.set(w, h, dp); d.rotation.set(0, 0, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix);
    im.setColorAt(n, c.set(pal[rnd() < 0.72 ? (rnd() * 5) | 0 : 5 + ((rnd() * 5) | 0)]));
    d.position.set(x + rr(-w / 4, w / 4), CITY_Y + h + 0.9, z + rr(-dp / 4, dp / 4)); d.scale.set(rr(3, 7), 1.8, rr(3, 6)); d.updateMatrix(); clutter.setMatrixAt(n, d.matrix);
    n++;
  }
  im.count = clutter.count = n; im.castShadow = im.receiveShadow = true; clutter.castShadow = true; scene.add(im, clutter);
}
// far hills
{
  const mat = new THREE.MeshStandardMaterial({ color: '#3f8f62', roughness: 1, flatShading: true });
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2 + rr(-0.05, 0.05), r = rr(1650, 2100), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inSea(x * 0.6, z * 0.6) && rnd() < 0.75) continue;
    const h = rr(120, 260), m = new THREE.Mesh(new THREE.ConeGeometry(rr(450, 720), h, 9), mat); m.position.set(x, CITY_Y + h / 2 - 5, z); m.rotation.y = rr(0, 3); scene.add(m);
  }
}
// park trees (round crowns: reads as a model railway)
{
  const N = 620, d = new THREE.Object3D(), c = new THREE.Color();
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.95 }), N);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.42, 1, 6), new THREE.MeshStandardMaterial({ color: '#6a4930', roughness: 1 }), N);
  let n = 0;
  for (let i = 0; i < 4000 && n < N; i++) {
    const a = rr(0, Math.PI * 2), r = rr(26, HILL_R + 6), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (nearPath(x, z, 6.5)) continue;
    const y = groundH(x, z), s = rr(2.6, 4.6), th = rr(2.5, 4.5);
    d.rotation.set(0, 0, 0); d.position.set(x, y + th / 2, z); d.scale.set(1, th, 1); d.updateMatrix(); trunk.setMatrixAt(n, d.matrix);
    d.position.set(x, y + th + s * 0.7, z); d.scale.set(s, s * rr(0.85, 1.15), s); d.rotation.set(rr(0, 3), rr(0, 3), 0); d.updateMatrix(); crown.setMatrixAt(n, d.matrix);
    const k = rnd(); crown.setColorAt(n, k < 0.8 ? c.setHSL(rr(0.27, 0.36), rr(0.42, 0.58), rr(0.3, 0.42)) : k < 0.92 ? c.setHSL(rr(0.08, 0.13), 0.7, 0.52) : c.setHSL(0.02, 0.65, 0.5));
    n++;
  }
  crown.count = trunk.count = n; crown.castShadow = crown.receiveShadow = trunk.castShadow = true; scene.add(crown, trunk);
}

// ---------- the Big Tree: a thick 40 m drum, wider at foot and top, round roof deck ----------
const DECK_Y = 40, DECK_R = 13.5, RAIL_R = DECK_R - 0.25;
const tower = new THREE.Group(); scene.add(tower);
const bark = texCanvas(512, 512, (x) => {
  x.fillStyle = '#8a6a4a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const px = rnd() * 512, w = rr(1, 5), h = rr(40, 220), py = rnd() * 512; x.fillStyle = `rgba(${rnd() < 0.5 ? '40,26,14' : '190,160,120'},${rr(0.05, 0.22)})`; x.fillRect(px, py, w, h); x.fillRect(px, py - 512, w, h); }
});
bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.repeat.set(4, 1);
const barkMat = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.9 });
const trunkR = (y) => { const u = y / DECK_Y; return 9 + 2.2 * Math.pow(1 - u, 3) + 3.3 * Math.pow(u, 6); };
{
  const prof = []; for (let i = 0; i <= 48; i++) { const y = i / 48 * DECK_Y; prof.push(new THREE.Vector2(trunkR(y), y)); }
  const g = new THREE.LatheGeometry(prof, 120), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.016 * Math.sin(a * 22 + y * 0.15) + 0.01 * Math.sin(a * 53 - y * 0.4); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, barkMat); m.castShadow = m.receiveShadow = true; tower.add(m);
  const door = new THREE.Mesh(new THREE.BoxGeometry(6, 4.2, 1.4), new THREE.MeshStandardMaterial({ color: '#22303d', roughness: 0.25, metalness: 0.5 })); door.position.set(0, 2.4, 10.9); tower.add(door);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.4, 3.2), new THREE.MeshStandardMaterial({ color: '#f1ece2' })); canopy.position.set(0, 4.9, 12.2); canopy.castShadow = true; tower.add(canopy);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(DECK_R, DECK_R - 1.2, 1.0, 96), new THREE.MeshStandardMaterial({ color: '#d8c6a4', roughness: 0.9 })); slab.position.y = DECK_Y - 0.5; slab.castShadow = slab.receiveShadow = true; tower.add(slab);
  const railMat = new THREE.MeshStandardMaterial({ color: '#f4f4f4', metalness: 0.7, roughness: 0.3 });
  const rail = new THREE.Mesh(new THREE.TorusGeometry(RAIL_R, 0.06, 6, 128), railMat); rail.rotation.x = Math.PI / 2; rail.position.y = DECK_Y + 1.2; rail.castShadow = true; tower.add(rail);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 5), railMat, 56), d = new THREE.Object3D();
  for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2; d.position.set(Math.cos(a) * RAIL_R, DECK_Y + 0.6, Math.sin(a) * RAIL_R); d.updateMatrix(); posts.setMatrixAt(i, d.matrix); }
  tower.add(posts);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(RAIL_R, RAIL_R, 1.05, 96, 1, true), new THREE.MeshBasicMaterial({ color: '#cfeeff', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); glass.position.y = DECK_Y + 0.62; tower.add(glass);
}
// roof: about twenty artificial trees, 2–3 m, sparsely placed
const HERO_A = 0.9;   // where the visitor meets the railing, and where the sun sets
{
  const N = 20, d = new THREE.Object3D(), c = new THREE.Color();
  const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 1, 6), new THREE.MeshStandardMaterial({ color: '#6a4930' }), N);
  const cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N * 2);
  const hues = [[0.30, 0.7, 0.4], [0.33, 0.65, 0.34], [0.93, 0.75, 0.78], [0.25, 0.7, 0.45], [0.08, 0.85, 0.55]];
  for (let i = 0; i < N; i++) {
    const inner = i < 6, ring = inner ? 3.2 : 7.6, n = inner ? 6 : 14;
    let a = ((inner ? i : i - 6) / n) * Math.PI * 2 + rr(-0.1, 0.1) + (inner ? 0.3 : 0);
    if (!inner && Math.abs(Math.atan2(Math.sin(a - HERO_A), Math.cos(a - HERO_A))) < 0.3) a += 0.42;
    const x = Math.cos(a) * (ring + rr(-0.4, 0.4)), z = Math.sin(a) * (ring + rr(-0.4, 0.4)), h = rr(1.3, 1.9), cw = rr(0.7, 1.05);
    d.rotation.set(0, 0, 0); d.position.set(x, DECK_Y + h / 2, z); d.scale.set(1, h, 1); d.updateMatrix(); tr.setMatrixAt(i, d.matrix);
    const hu = hues[(rnd() * hues.length) | 0];
    for (let k = 0; k < 2; k++) {
      d.position.set(x + (k ? rr(-0.4, 0.4) : 0), DECK_Y + h + cw * (k ? 0.75 : 0.35), z + (k ? rr(-0.4, 0.4) : 0));
      d.scale.set(cw * (k ? 0.7 : 1), cw * (k ? 0.6 : 0.8), cw * (k ? 0.7 : 1)); d.rotation.set(rr(0, 3), rr(0, 3), 0); d.updateMatrix();
      cr.setMatrixAt(i * 2 + k, d.matrix); cr.setColorAt(i * 2 + k, c.setHSL(hu[0], hu[1], hu[2] + rr(-0.04, 0.04)));
    }
  }
  tr.castShadow = cr.castShadow = true; tower.add(tr, cr);
}

// ---------- actors ----------
const NP = 60, NR = 14, NC = 110;
const dummy = new THREE.Object3D(), tmpC = new THREE.Color();
const people = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 1.25, 4, 10), new THREE.MeshStandardMaterial({ roughness: 0.55 }), NP + NR);
people.castShadow = true; people.frustumCulled = false; scene.add(people);
const PCOL = ['#2f6fff', '#ffd23a', '#1fc7a8', '#ff8a2a', '#ffffff', '#a056ff', '#35c24a', '#ff6fa8'];
for (let i = 0; i < NP + NR; i++) people.setColorAt(i, tmpC.set(PCOL[i % PCOL.length]));
const PP = Array.from({ length: NP }, (_, i) => ({ u0: rnd(), dir: rnd() < 0.5 ? 1 : -1, v: rr(1.0, 1.5), side: rr(-1.2, 1.2) }));
const RP = Array.from({ length: NR }, (_, i) => ({ a: rr(1.9, 5.4), r: rr(9.5, 12.3), w: rr(0.02, 0.06) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 10 }));
// the red visitor
const hero = new THREE.Group(); scene.add(hero);
const heroMat = new THREE.MeshStandardMaterial({ color: '#ff2412', roughness: 0.45, emissive: '#ff2412', emissiveIntensity: 0.12 });
const hBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.95, 6, 14), heroMat); hBody.position.y = 0.82; hBody.castShadow = true;
const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ color: '#f1c9a5', roughness: 0.6 })); hHead.position.y = 1.72; hHead.castShadow = true;
const hHair = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.8 })); hHair.position.y = 1.74;
hero.add(hBody, hHead, hHair);
// cars: ring road (two directions) + boulevard
const carGeo = new THREE.BoxGeometry(4.4, 1.5, 2.0);
const cars = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 }), NC); cars.castShadow = true; cars.frustumCulled = false; scene.add(cars);
const cabins = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.9, 1.8), new THREE.MeshStandardMaterial({ color: '#1c2630', roughness: 0.2, metalness: 0.6 }), NC); cabins.frustumCulled = false; scene.add(cabins);
const lampMat = new THREE.MeshBasicMaterial({ color: '#ffe9b0' });
const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.75, 8, 6), lampMat, NC); lamps.frustumCulled = false; scene.add(lamps);
const CCOL = ['#ffffff', '#e23b2e', '#ffd23a', '#2f6fff', '#f4f4f4', '#20b6a0', '#ff8a2a', '#c9ccd1', '#111418'];
const CP = Array.from({ length: NC }, (_, i) => ({ ring: i < 64, a0: rnd() * Math.PI * 2, x0: rr(-1500, 1500), dir: i % 2 ? 1 : -1, v: rr(5, 7) }));
for (let i = 0; i < NC; i++) cars.setColorAt(i, tmpC.set(CCOL[(rnd() * CCOL.length) | 0]));
// street lamps along the ring road
const stLampMat = new THREE.MeshBasicMaterial({ color: '#ffd58a', transparent: true, opacity: 0 });
{ const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 8, 6), stLampMat, 72); for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; dummy.position.set(Math.cos(a) * (RING_R + 10), CITY_Y + 7, Math.sin(a) * (RING_R + 10)); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); } scene.add(im); }
// cloud shadows: invisible casters far above
const clouds = [];
{ const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat); m.scale.set(rr(60, 120), 6, rr(40, 80)); m.castShadow = true; m.userData = { x: rr(-500, 500), z: rr(-300, 300), v: rr(1.2, 2.2) }; clouds.push(m); scene.add(m); } }

// ---------- sky and light ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { zen: { value: new THREE.Color() }, horA: { value: new THREE.Color() }, horS: { value: new THREE.Color() }, sunDir: { value: V(0, 1, 0) }, sunCol: { value: new THREE.Color() }, glow: { value: 1 } },
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; uniform vec3 zen, horA, horS, sunDir, sunCol; uniform float glow;
    void main(){ vec3 d = normalize(vD); float t = max(d.y, 0.);
      float side = dot(normalize(d.xz + 1e-5), normalize(sunDir.xz + 1e-5)) * .5 + .5;
      vec3 hor = mix(horA, horS, pow(side, 2.)); vec3 c = mix(hor, zen, pow(t, .45));
      float s = max(dot(d, normalize(sunDir)), 0.);
      c += sunCol * (pow(s, 8.) * .35 + pow(s, 64.) * .7) * glow + sunCol * smoothstep(.9993, .9997, s) * 9. * glow;
      if (d.y < 0.) c = mix(hor, hor * .75, min(-d.y * 4., 1.));
      gl_FragColor = vec4(c, 1.); }`,
});
const dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), skyMat); dome.frustumCulled = false; scene.add(dome);
const sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 50, far: 2200 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#b8cae0', '#8d7d66', 0.7); scene.add(hemi);
const deckLamp = new THREE.PointLight('#ffe2b0', 0, 70, 1.4); deckLamp.position.set(0, DECK_Y + 6, 0); scene.add(deckLamp);
const doorLamp = new THREE.PointLight('#ffe2b0', 0, 60, 1.4); doorLamp.position.set(0, 7, 18); scene.add(doorLamp);
scene.fog = new THREE.FogExp2('#cfdbe8', 0.00022);
// keyframes by sun elevation (degrees)
const SK = [
  { e: -4, zen: '#0c1838', horA: '#27325c', horS: '#b85f5a', sun: '#ff7a3c', sunI: 0, hemS: '#4a64a8', hemG: '#23252e', hemI: 0.95, night: 1, fog: '#2a3660', expo: 1.45, glow: 0.35 },
  { e: 0, zen: '#2c4a8c', horA: '#7480aa', horS: '#ff9b5e', sun: '#ff8a4a', sunI: 1.4, hemS: '#7c8cc4', hemG: '#4a4038', hemI: 0.9, night: 0.6, fog: '#9a98b4', expo: 1.2, glow: 1 },
  { e: 5, zen: '#4274c2', horA: '#a9b6d2', horS: '#ffc089', sun: '#ffac68', sunI: 3.4, hemS: '#8aa6d6', hemG: '#5d5448', hemI: 0.72, night: 0.12, fog: '#c2c4d2', expo: 1.05, glow: 1 },
  { e: 14, zen: '#3b82d8', horA: '#c9d8ea', horS: '#f2e0c4', sun: '#ffdcae', sunI: 4.3, hemS: '#b3c6dc', hemG: '#8a7a62', hemI: 0.62, night: 0, fog: '#cbd7e4', expo: 1.0, glow: 0.9 },
  { e: 40, zen: '#2f7fe0', horA: '#d3e2f1', horS: '#e8edf0', sun: '#fff0d8', sunI: 4.7, hemS: '#b8cae0', hemG: '#8d7d66', hemI: 0.6, night: 0, fog: '#cfdbe8', expo: 1.0, glow: 0.8 },
];
const cA = new THREE.Color(), cB = new THREE.Color();
const skyAt = (e) => {
  let i = 0; while (i < SK.length - 2 && e > SK[i + 1].e) i++;
  const a = SK[i], b = SK[i + 1], u = clamp((e - a.e) / (b.e - a.e)), o = {};
  for (const k in a) o[k] = typeof a[k] === 'string' ? cA.set(a[k]).lerp(cB.set(b[k]), u).clone() : lerp(a[k], b[k], u);
  return o;
};

// ---------- time ----------
// clock: seconds since midnight. Sun elevation follows the clock.
const hm = (h, m) => h * 3600 + m * 60;
const clockAt = (t) => t < 14 ? hm(13, 0) + t * 16 * 2.7
  : t < 20 ? lerp(hm(13, 10), hm(17, 10), seg(t, 14, 20))
  : t < 26 ? hm(17, 10) + simD(t)
  : hm(17, 36) + (t - 26) * 16 * 4;
const elevAt = (c) => { const K = [[hm(13, 0), 38], [hm(15, 0), 24], [hm(17, 10), 3.6], [hm(17, 16), 2.6], [hm(17, 36), -1.2], [hm(17, 44), -3.6]];
  let i = 0; while (i < K.length - 2 && c > K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], clamp((c - K[i][0]) / (K[i + 1][0] - K[i][0]))); };
// speed (sim seconds per film second) in shot D: ×16 → ×1 between 20 and 22
const rateAt = (t) => t < 20 ? 16 : t < 22 ? lerp(16, 1, ss(seg(t, 20, 22))) : t < 26 ? 1 : 16;
const SIM = [0]; for (let f = 1; f <= window.DUR * FPS + 2; f++) SIM.push(SIM[f - 1] + rateAt((f - 0.5) / FPS) / FPS);
function simD(t) { const f0 = 20 * FPS, x = t * FPS, i = Math.floor(x); return lerp(SIM[i], SIM[i + 1], x - i) - SIM[f0]; }
// world time: stepped at 8 Hz while the speed is high (the time-lapse stutter); the camera never steps
const worldTime = (t) => { const fast = rateAt(t) > 2.2; const x = fast ? Math.floor(t * FPS / 3 + 1e-6) * 3 : t * FPS, i = Math.floor(x); return lerp(SIM[i], SIM[Math.min(SIM.length - 1, i + 1)], x - i); };
const stepped = (t) => rateAt(t) > 2.2 ? Math.floor(t * FPS / 3 + 1e-6) * 3 / FPS : t;

// ---------- hero track ----------
const heroRoof = V(Math.cos(HERO_A) * 12.45, DECK_Y, Math.sin(HERO_A) * 12.45);
function heroAt(t) {
  if (t < 14) { const ts = stepped(t), u = 0.55 + 0.45 * ss(seg(ts, 6.0, 13.4) * 0.999) * 1; const uu = lerp(0.55, 1, seg(ts, 6.0, 13.4)); const p = pathAt(uu), q = pathAt(Math.min(1, uu + 0.004)); return { p, yaw: Math.atan2(q.x - p.x, q.z - p.z), vis: t >= 6 && uu < 0.999 }; }
  if (t < 20) return { p: heroRoof, yaw: 0, vis: false };
  if (t < 26) {   // walks from mid-roof to the railing while time slows, then stands and looks
    const u = ss(seg(t, 20.2, 23.4)), r = lerp(8.2, 12.45, u), p = V(Math.cos(HERO_A) * r, DECK_Y, Math.sin(HERO_A) * r);
    return { p, yaw: Math.atan2(Math.cos(HERO_A), Math.sin(HERO_A)), vis: true, bob: (1 - u) * Math.abs(Math.sin(t * 9)) * 0.05, look: ss(seg(t, 23.6, 24.8)) };
  }
  return { p: heroRoof, yaw: Math.atan2(Math.cos(HERO_A), Math.sin(HERO_A)), vis: true };
}

// ---------- shots ----------
const OUT = V(Math.cos(HERO_A), 0, Math.sin(HERO_A)), SIDE = V(-Math.sin(HERO_A), 0, Math.cos(HERO_A));
function shotAt(t, h) {
  if (t < 6) {   // A: top-down on the roof, then a tilt into an oblique
    const u = ss(seg(t, 2.6, 6)), rot = lerp(-0.35, 0, ss(seg(t, 0, 3.2)));
    const up0 = V(-0.6, 0, -0.8).applyAxisAngle(V(0, 1, 0), rot);
    const pos = V(0.6 * lerp(0.5, 150, u), DECK_Y + lerp(165, 120, u), 0.8 * lerp(0.5, 150, u));
    return { pos, look: V(0, lerp(DECK_Y, 26, u), 0), up: up0.lerp(V(0, 1, 0), u).normalize(), fov: 32, subj: V(0, DECK_Y, 0), bw: lerp(0.13, 0.09, u), az: 215, rate: 16 };
  }
  if (t < 14) {  // B: high oblique wide, slow slide, band follows the red visitor
    const u = seg(t, 6, 14);
    return { pos: V(lerp(178, 160, u), 168, lerp(128, 150, u)), look: V(lerp(30, 20, u), 6, lerp(10, 22, u)).lerp(h.p, 0.45), fov: 27, subj: h.p.clone().setY(h.p.y + 1), bw: 0.075, az: 150, rate: 16 };
  }
  if (t < 20) {  // C: locked frame while hours pass
    return { pos: V(92, 122, 118), look: V(0, 35, 0), fov: 25, subj: V(0, DECK_Y, 0), bw: 0.085, az: lerp(95, 215, seg(t, 14, 20)), rate: 2400 };
  }
  if (t < 26) {  // D: dive to actor height with a speed ramp; band narrows
    const u = ss(seg(t, 20, 22.0)), d = seg(t, 22.0, 26);
    const end = heroRoof.clone().addScaledVector(OUT, -7.4 - d * 0.5).addScaledVector(SIDE, 0.95 + d * 0.15).setY(DECK_Y + 2.15);
    const pos = V(-20, 110, -24).lerp(end, u); pos.y = lerp(110, end.y, Math.pow(u, 0.8));
    const look = V(0, DECK_Y, 0).lerp(heroRoof.clone().addScaledVector(OUT, 26).setY(DECK_Y + 1.5), u);
    return { pos, look, fov: lerp(30, 36, u), subj: h.p.clone().setY(DECK_Y + 1.2), bw: lerp(0.08, 0.035, u), az: null, rate: rateAt(t), close: u };
  }
  { const u = seg(t, 26, 30), k = Math.pow(2.6, ss(u));   // E: vertical rise, the lens un-tilts
    return { pos: V(62 * k, 86 * k, 80 * k), look: V(0, 30, 0), fov: 30, subj: V(0, DECK_Y, 0), bw: lerp(0.09, 0.75, ss(seg(t, 27.6, 29.4))), az: null, rate: 16, open: ss(seg(t, 27.6, 29.4)) }; }
}

// ---------- overlay ----------
const $ = (id) => document.getElementById(id);
const fade = (t, a, b, f = 0.35) => Math.min(ss(seg(t, a, a + f)), 1 - ss(seg(t, b - f, b)));
const SUBS = [[7.0, 12.6, '공원 숲길을 따라\n언덕 위로'], [14.5, 19.6, '옥상에는 인공나무가 선\n원형 전망대'], [22.5, 25.7, '창원 시가지 위로\n해가 진다']];
window.CUES = [{ t0: 1.0, t1: 5.6, text: '창원 빅트리 · 대상공원 높이 40m 전망대' }, ...SUBS.map(([t0, t1, text]) => ({ t0, t1, text: text.replace('\n', ' ') })), { t0: 26.4, t1: 30, text: '당신의 경상남도, 창원 빅트리 #2026경남관광AI공모전' }];
function overlay(t, s) {
  const c = clockAt(t), hh = Math.floor(c / 3600), mm = Math.floor(c % 3600 / 60);
  $('hud').textContent = `${s.rate >= 2 ? '×' + Math.round(s.rate) + ' TIME-LAPSE' : '×1 REAL TIME'}  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('hud').style.display = Q.has('nohud') ? 'none' : '';
  $('title').style.opacity = fade(t, 1.0, 5.6);
  let txt = '', op = 0; for (const [a, b, x] of SUBS) { const o = fade(t, a, b); if (o > 0) { txt = x; op = o; } }
  $('sub').textContent = txt; $('sub').style.opacity = op;
  $('end').style.opacity = ss(seg(t, 26.4, 26.9));
}

// ---------- render ----------
const proj = new THREE.Vector3();
window.render = (t) => {
  t = clamp(t, 0, window.DUR - 1e-4);
  const wt = worldTime(t), h = heroAt(t), s = shotAt(t, h);
  // actors first (focus must not lag)
  for (let i = 0; i < NP; i++) {
    const a = PP[i]; let u = (a.u0 + a.dir * wt * a.v / 590) % 1; if (u < 0) u += 1;
    const p = pathAt(u), q = pathAt(Math.min(1, u + 0.003)), n = V(-(q.z - p.z), 0, q.x - p.x).normalize();
    dummy.position.set(p.x + n.x * a.side, p.y + 1.25, p.z + n.z * a.side); dummy.scale.setScalar(1.25); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); people.setMatrixAt(i, dummy.matrix);
  }
  const jump = s.rate > 100 ? Math.floor(t * 8) : 0;
  for (let i = 0; i < NR; i++) {
    const a = RP[i]; let ang = a.a + wt * a.w * 0.2, r = a.r;
    if (jump) { ang = 1.9 + hash(i * 7.3 + jump) * 3.5; r = 4 + hash(i * 3.1 + jump * 1.7) * 8.3; }
    dummy.position.set(Math.cos(ang) * r, DECK_Y + 1.05, Math.sin(ang) * r); const da = Math.abs(Math.atan2(Math.sin(ang - HERO_A), Math.cos(ang - HERO_A)));
    dummy.scale.setScalar(t >= 20 && t < 26 && da < 1.0 ? 0.001 : s.close ? 0.82 : 1.25); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); people.setMatrixAt(NP + i, dummy.matrix);
  }
  people.instanceMatrix.needsUpdate = true;
  hero.visible = h.vis; hero.position.copy(h.p); hero.position.y += h.bob || 0; hero.rotation.y = h.yaw;
  hero.scale.setScalar(s.close !== undefined ? lerp(2.4, 1.0, s.close) : 2.4);
  hHead.rotation.y = hHair.rotation.y = (h.look || 0) * -0.5;
  const sky = skyAt(elevAt(clockAt(t)));
  for (let i = 0; i < NC; i++) {
    const c = CP[i]; let x, z, yaw;
    if (c.ring) { const r = RING_R + c.dir * 3.6, a = c.a0 + c.dir * wt * c.v / r; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = -a + (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2); }
    else { x = ((c.x0 + c.dir * wt * c.v * 2 + 1500) % 3000 + 3000) % 3000 - 1500; z = ROAD_Z + c.dir * 8; yaw = c.dir > 0 ? 0 : Math.PI; }
    dummy.position.set(x, CITY_Y + 1.1, z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(1.25); dummy.updateMatrix(); cars.setMatrixAt(i, dummy.matrix);
    dummy.position.y = CITY_Y + 2.35; dummy.updateMatrix(); cabins.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x + Math.cos(yaw) * 3.2, CITY_Y + 1.2, z - Math.sin(yaw) * 3.2); dummy.scale.setScalar(sky.night > 0.25 ? 1 : 0.001); dummy.updateMatrix(); lamps.setMatrixAt(i, dummy.matrix);
  }
  cars.instanceMatrix.needsUpdate = cabins.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
  const cw = s.rate > 100 ? stepped(t) * 60 : wt * 0.6;
  for (const m of clouds) m.position.set(((m.userData.x + cw * m.userData.v + 600) % 1200) - 600, 420, m.userData.z);

  // camera (smooth on every frame)
  camera.fov = s.fov; camera.up.copy(s.up || V(0, 1, 0)); camera.position.copy(s.pos); camera.lookAt(s.look);
  camera.near = s.close > 0.6 ? 0.3 : 2; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  dome.position.copy(camera.position);

  // light: the sun follows the clock; its azimuth is cheated per shot to front-light what we see
  const el = sky.e !== undefined ? 0 : 0, e = elevAt(clockAt(t)) * Math.PI / 180;
  const az = s.az !== null ? s.az * Math.PI / 180 : Math.PI / 2 - HERO_A;           // D and E: the sun sets where the visitor looks
  const dir = V(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
  sun.position.copy(dir).multiplyScalar(900); sun.target.position.set(0, 0, 0); sun.color.copy(sky.sun); sun.intensity = sky.sunI;
  hemi.color.copy(sky.hemS); hemi.groundColor.copy(sky.hemG); hemi.intensity = sky.hemI;
  skyMat.uniforms.zen.value.copy(sky.zen); skyMat.uniforms.horA.value.copy(sky.horA); skyMat.uniforms.horS.value.copy(sky.horS);
  skyMat.uniforms.sunDir.value.copy(dir); skyMat.uniforms.sunCol.value.copy(sky.sun); skyMat.uniforms.glow.value = sky.glow;
  scene.fog.color.copy(sky.fog);
  wallMat.emissiveIntensity = sky.night * 1.5; stLampMat.opacity = ss(sky.night * 2);
  deckLamp.intensity = sky.night * 70; doorLamp.intensity = sky.night * 90;
  seaMat.color.set('#1f8fc9').lerp(cA.set('#c8704a'), clamp(1 - Math.abs(elevAt(clockAt(t)) - 2) / 6) * 0.7).lerp(cB.set('#0c1830'), sky.night * 0.8);

  // lens: the sharp band sits on the subject
  proj.copy(s.subj).project(camera);
  const open = s.open || 0;
  post.dof.band.y = clamp(proj.y * 0.5 + 0.5, 0.12, 0.88); post.dof.band.w = s.bw; post.dof.band.mix = 0.8; post.dof.band.amp = 46 * (1 - open); post.dof.band.pow = 1.2;
  post.dof.focus = camera.position.distanceTo(s.subj); post.dof.aper = (s.close ? lerp(60, 14, s.close) : 60) * (1 - open); post.dof.maxCoc = Math.max(0.01, 28 * (1 - open));
  post.grade.uniforms.sat.value = lerp(1.36, 1.18, sky.night); post.grade.uniforms.contrast.value = 0.32; post.grade.uniforms.warm.value = 0.35; post.grade.uniforms.amt.value = 0.34;
  post.grade.uniforms.expo.value = sky.expo; post.bloom.strength = lerp(0.14, 0.32, sky.night);
  post.grade.uniforms.fade.value = 1;
  post.composer.render();
  overlay(t, s);
};
window.EV = [];
Promise.all([document.fonts.load('900 100px "Noto Sans KR"', '창원 빅트리 당신의 경상남도'), document.fonts.load('700 50px "Noto Sans KR"', '대상공원 높이 전망대 공원 숲길을 따라 언덕 위로 옥상에는 인공나무가 선 원형 창원 시가지 해가 진다 #2026경남관광AI공모전 40m')]).then(() => { window.render(0); window.READY = true; });
