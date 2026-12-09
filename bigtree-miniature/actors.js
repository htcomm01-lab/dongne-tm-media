// The moving things: walking figures, the red-coated visitor (articulated), and cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, clamp, lerp, V } from './world.js';

const colored = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// a limb hanging from a joint: capsule of length len, swung by rx (forward/back) and rz (sideways)
const limb = (r, len, joint, rx = 0, rz = 0) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 10).translate(0, -len / 2, 0).rotateX(rx).rotateZ(rz).translate(joint[0], joint[1], joint[2]);

// ---------- instanced figures (1.7 m, facing +z, mid-stride) ----------
function figureGeos() {
  const st = 0.42, sw = 0.38;
  const clothes = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.17, 0.2, 0.6, 12).scale(1, 1, 0.68).translate(0, 1.12, 0), '#ffffff'),            // torso
    colored(new THREE.SphereGeometry(0.19, 12, 8).scale(1.05, 0.5, 0.72).translate(0, 1.42, 0), '#ffffff'),                // shoulders
    colored(limb(0.06, 0.56, [-0.23, 1.42, 0], sw, -0.08), '#ffffff'), colored(limb(0.06, 0.56, [0.23, 1.42, 0], -sw, 0.08), '#ffffff'),   // arms
    colored(limb(0.085, 0.84, [-0.09, 0.86, 0], -st), '#262c3a'), colored(limb(0.085, 0.84, [0.09, 0.86, 0], st), '#262c3a'),             // legs (stay dark under any tint)
    colored(new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(-0.09, 0.05, 0.36), '#15161a'), colored(new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(0.09, 0.05, -0.3), '#15161a'),
    colored(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62).translate(0, 1.615, -0.012), '#1d1410'),          // hair
  ]);
  const skin = mergeGeometries([
    colored(new THREE.SphereGeometry(0.12, 14, 10).translate(0, 1.6, 0), '#f0c8a4'), colored(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8).translate(0, 1.47, 0), '#e8bd98'),
    colored(new THREE.SphereGeometry(0.05, 8, 6).translate(-0.27, 0.9, 0.2), '#f0c8a4'), colored(new THREE.SphereGeometry(0.05, 8, 6).translate(0.27, 0.9, -0.2), '#f0c8a4'),
  ]);
  return [clothes, skin];
}
export function makePeople(scene, n) {
  const [gc, gs] = figureGeos();
  const clothes = new THREE.InstancedMesh(gc, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), n);
  const skin = new THREE.InstancedMesh(gs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), n);
  clothes.castShadow = skin.castShadow = true; clothes.frustumCulled = skin.frustumCulled = false; scene.add(clothes, skin);
  const PCOL = ['#2f6fff', '#ffd23a', '#1fc7a8', '#ff8a2a', '#f4f4f4', '#a056ff', '#35c24a', '#ff6fa8', '#f1e3c4', '#5a6b8c', '#111418', '#c84b3a'], c = new THREE.Color();
  for (let i = 0; i < n; i++) clothes.setColorAt(i, c.set(PCOL[(rnd() * PCOL.length) | 0]));
  const d = new THREE.Object3D();
  return { n, set(i, x, y, z, yaw, s, flip) { d.position.set(x, y, z); d.rotation.set(0, yaw, 0); d.scale.set(flip ? -s : s, s, s); d.updateMatrix(); clothes.setMatrixAt(i, d.matrix); skin.setMatrixAt(i, d.matrix); },
    done() { clothes.instanceMatrix.needsUpdate = skin.instanceMatrix.needsUpdate = true; } };
}

// ---------- the red-coated visitor: joints, long padded coat, scarf, backpack ----------
export function makeHero(scene) {
  const tex = (w, h, draw, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  // quilting: horizontal seams as a height map
  const quilt = tex(64, 256, (x) => { for (let j = 0; j < 256; j++) { const v = Math.pow(Math.abs(Math.sin(j / 256 * Math.PI * 7)), 0.35) * 255; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, j, 64, 1); } }, false);
  const knit = tex(64, 64, (x) => { x.fillStyle = '#f3ead8'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(150,130,100,.35)'; x.fillRect(i * 4, 0, 1.2, 64); } }, true); knit.repeat.set(6, 1);
  const coat = new THREE.MeshStandardMaterial({ color: '#e8261a', roughness: 0.55, bumpMap: quilt, bumpScale: 2.2, emissive: '#e8261a', emissiveIntensity: 0.08 });
  const pants = new THREE.MeshStandardMaterial({ color: '#232a38', roughness: 0.85 }), boot = new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.7 });
  const skin = new THREE.MeshStandardMaterial({ color: '#f1c9a5', roughness: 0.55 }), hair = new THREE.MeshStandardMaterial({ color: '#1f1612', roughness: 0.7 });
  const scarfM = new THREE.MeshStandardMaterial({ map: knit, roughness: 0.95 }), bagM = new THREE.MeshStandardMaterial({ color: '#e2a321', roughness: 0.7 });
  const mesh = (g, m, par, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const grp = (par, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); return g; };
  const seg = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 6, 14).translate(0, -len / 2, 0);
  const root = new THREE.Group(); scene.add(root);
  const body = grp(root, 0, 0.9, 0);
  const legs = [-1, 1].map((s) => { const hip = grp(body, s * 0.095, 0, 0); mesh(seg(0.092, 0.46), pants, hip); const knee = grp(hip, 0, -0.44, 0); mesh(seg(0.08, 0.44), pants, knee);
    mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 10).rotateX(Math.PI / 2), boot, knee, 0, -0.42, 0.06); return { hip, knee }; });
  // coat: a lathe from hem to shoulders, flattened front to back
  const prof = [[0.02, -0.42], [0.27, -0.42], [0.285, -0.3], [0.265, -0.05], [0.235, 0.2], [0.24, 0.42], [0.2, 0.55], [0.1, 0.6], [0.02, 0.6]].map(([r, y]) => new THREE.Vector2(r, y));
  const cg = new THREE.LatheGeometry(prof, 32); cg.scale(1, 1, 0.74); mesh(cg, coat, body);
  mesh(new THREE.SphereGeometry(0.2, 16, 10).scale(1.2, 0.42, 0.8), coat, body, 0, 0.5, 0);
  const arms = [-1, 1].map((s) => { const sh = grp(body, s * 0.255, 0.48, 0); mesh(seg(0.078, 0.33), coat, sh); const el = grp(sh, 0, -0.31, 0); mesh(seg(0.07, 0.3), coat, el); mesh(new THREE.SphereGeometry(0.062, 12, 8), new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.95 }), el, 0, -0.32, 0); return { sh, el }; });
  mesh(new THREE.BoxGeometry(0.3, 0.38, 0.14, 2, 2, 2), bagM, body, 0, 0.22, -0.27); mesh(new THREE.BoxGeometry(0.22, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: '#b97f10', roughness: 0.7 }), body, 0, 0.14, -0.35);
  const scarf = mesh(new THREE.TorusGeometry(0.115, 0.06, 10, 20).rotateX(Math.PI / 2), scarfM, body, 0, 0.62, 0);
  const tail = grp(body, 0.07, 0.6, -0.12); mesh(new THREE.BoxGeometry(0.11, 0.34, 0.03).translate(0, -0.17, 0), scarfM, tail);
  const head = grp(body, 0, 0.8, 0);
  mesh(new THREE.SphereGeometry(0.125, 20, 14).scale(0.95, 1.05, 1), skin, head); mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), skin, body, 0, 0.66, 0);
  mesh(new THREE.SphereGeometry(0.14, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6).translate(0, 0.012, -0.012), hair, head);
  mesh(new THREE.SphereGeometry(0.135, 16, 12).scale(1.02, 1.1, 0.62).translate(0, -0.05, -0.07), hair, head);    // bob at the back
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.024, 8, 6), skin, head, s * 0.118, -0.01, 0);
  return { root,
    // phase = walk phase (radians), walk = 0..1 stride amount, rest = 0..1 hands on the rail, look = head turn, wind = scarf sway
    pose({ phase = 0, walk = 1, rest = 0, look = 0, wind = 0 }) {
      const s = Math.sin(phase), c = Math.cos(phase);
      legs[0].hip.rotation.x = -s * 0.55 * walk; legs[1].hip.rotation.x = s * 0.55 * walk;
      legs[0].knee.rotation.x = Math.max(0, c) * 0.75 * walk; legs[1].knee.rotation.x = Math.max(0, -c) * 0.75 * walk;
      arms[0].sh.rotation.x = lerp(s * 0.45 * walk, -1.05, rest); arms[1].sh.rotation.x = lerp(-s * 0.45 * walk, -1.05, rest);
      arms[0].sh.rotation.z = lerp(-0.08, -0.16, rest); arms[1].sh.rotation.z = lerp(0.08, 0.16, rest);
      arms[0].el.rotation.x = lerp(-0.25 * walk, -0.42, rest); arms[1].el.rotation.x = lerp(-0.25 * walk, -0.42, rest);
      body.position.y = 0.9 + Math.abs(c) * 0.035 * walk; body.rotation.x = 0.05 * walk + rest * 0.07; body.rotation.y = s * 0.06 * walk;
      head.rotation.y = look; head.rotation.x = -rest * 0.06; tail.rotation.x = -0.25 - wind; tail.rotation.z = wind * 0.5; scarf.rotation.y = wind * 0.2;
    } };
}

// ---------- cars ----------
export function makeCars(scene, n) {
  const wheel = (x, z) => colored(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateX(Math.PI / 2).translate(x, 0.34, z), '#0c0d0f');
  const g = mergeGeometries([
    colored(new THREE.BoxGeometry(4.4, 0.62, 1.82, 3, 1, 1).translate(0, 0.66, 0), '#ffffff'),
    colored(new THREE.BoxGeometry(4.3, 0.2, 1.7).translate(0, 0.3, 0), '#1a1c20'),
    colored(new THREE.BoxGeometry(2.5, 0.52, 1.62).translate(-0.25, 1.2, 0), '#141c26'),
    colored(new THREE.BoxGeometry(2.3, 0.07, 1.56).translate(-0.25, 1.49, 0), '#ffffff'),
    colored(new THREE.BoxGeometry(0.06, 0.16, 1.5).translate(2.2, 0.72, 0), '#fff6cf'), colored(new THREE.BoxGeometry(0.06, 0.14, 1.5).translate(-2.2, 0.74, 0), '#ff2a1a'),
    wheel(1.4, 0.86), wheel(1.4, -0.86), wheel(-1.4, 0.86), wheel(-1.4, -0.86),
  ]);
  const cars = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.45 }), n); cars.castShadow = true; cars.frustumCulled = false; scene.add(cars);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff0c0' }), n); lamps.frustumCulled = false; scene.add(lamps);
  const CCOL = ['#ffffff', '#f2f2f2', '#d9dbde', '#1a1d22', '#2b2f36', '#8d949c', '#e23b2e', '#2f6fff', '#ffd23a', '#20b6a0', '#f1e6cf'], c = new THREE.Color();
  for (let i = 0; i < n; i++) cars.setColorAt(i, c.set(CCOL[(rnd() * CCOL.length) | 0]));
  const d = new THREE.Object3D();
  return { set(i, x, y, z, yaw, lit) { d.position.set(x, y, z); d.rotation.set(0, yaw, 0); d.scale.setScalar(1.25); d.updateMatrix(); cars.setMatrixAt(i, d.matrix);
      d.position.set(x + Math.cos(yaw) * 2.9, y + 0.9, z - Math.sin(yaw) * 2.9); d.scale.setScalar(lit ? 1 : 0.001); d.updateMatrix(); lamps.setMatrixAt(i, d.matrix); },
    done() { cars.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true; } };
}
