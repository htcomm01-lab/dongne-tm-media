// 창원 빅트리, 미니어처로 보는 하루: a tilt-shift miniature film. window.render(t) is a pure function of time.
// world.js builds the textured place, actors.js the figures and cars; this file holds time, light, camera and lens.
import * as THREE from 'three';
import { makePost } from './post.js';
import { buildWorld, rnd, rr, clamp, lerp, ss, V, CITY_Y, RING_R, ROAD_Z, DECK_Y, HERO_A, pathAt } from './world.js';
import { makePeople, makeHero, makeCars } from './actors.js';

const Q = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight, FPS = 24;
window.DUR = 30;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const seg = (t, a, b) => clamp((t - a) / (b - a));

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 2, 9000);
const post = makePost(renderer, scene, camera, W, H, { ssaa: +(Q.get('ss') || 2), msaa: 4, ao: Q.has("ao"), aoRadius: 3, aoAmt: 0.75 });

const world = buildWorld(scene);
const NP = 70, NR = 16, NC = 120;
const people = makePeople(scene, NP + NR), hero = makeHero(scene), cars = makeCars(scene, NC);
const PP = Array.from({ length: NP }, () => ({ u0: rnd(), dir: rnd() < 0.5 ? 1 : -1, v: rr(1.0, 1.5), side: rr(-1.4, 1.4), ph: rnd() * 6 }));
const RP = Array.from({ length: NR }, () => ({ a: rr(1.9, 5.4), r: rr(9.5, 12.3), w: rr(0.02, 0.06) * (rnd() < 0.5 ? 1 : -1) }));
const CP = Array.from({ length: NC }, (_, i) => ({ ring: i < 70, a0: rnd() * Math.PI * 2, x0: rr(-1500, 1500), dir: i % 2 ? 1 : -1, v: rr(5, 7) }));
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
const heroRoof = V(Math.cos(HERO_A) * 12.7, DECK_Y, Math.sin(HERO_A) * 12.7);
function heroAt(t) {
  const yawOut = Math.atan2(Math.cos(HERO_A), Math.sin(HERO_A));
  if (t < 14) { const ts = stepped(t), uu = lerp(0.55, 1, seg(ts, 6.0, 13.4)), p = pathAt(uu), q = pathAt(Math.min(1, uu + 0.004)); return { p, yaw: Math.atan2(q.x - p.x, q.z - p.z), vis: t >= 6 && uu < 0.999, phase: uu * 590 / 0.7 * Math.PI, walk: 1 }; }
  if (t < 20) return { p: heroRoof, yaw: yawOut, vis: false };
  if (t < 26) {   // walks from mid-roof to the railing while time slows, then rests both hands on the rail and looks
    const u = ss(seg(t, 20.2, 23.4)), r = lerp(8.2, 12.7, u), p = V(Math.cos(HERO_A) * r, DECK_Y, Math.sin(HERO_A) * r);
    return { p, yaw: yawOut, vis: true, phase: (r - 8.2) / 0.68 * Math.PI, walk: 1 - ss(seg(t, 23.0, 23.5)), rest: ss(seg(t, 23.4, 24.3)), look: -0.45 * ss(seg(t, 24.5, 25.5)), wind: 0.12 + 0.1 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 7.1) };
  }
  return { p: heroRoof, yaw: yawOut, vis: true, walk: 0, rest: 1, look: -0.45, wind: 0.12 };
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
    const end = heroRoof.clone().addScaledVector(OUT, -7.4 - d * 0.5).addScaledVector(SIDE, 1.15 + d * 0.15).setY(DECK_Y + 2.15);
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
const SUBS = [[7.0, 12.4, '주차장에서 숲길 따라\n걸어서 10분'], [14.4, 19.6, '옥상 나무 정원에 서면\n창원 시가지가 한눈에'], [22.4, 25.8, '해 질 무렵, 도시 위로\n노을이 내려앉는다']];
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

// environment maps for reflections (glass, cars, water): the sky at four sun heights
const pm = new THREE.PMREMGenerator(renderer), ENVS = [];
{ const sc = new THREE.Scene(), d2 = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat); sc.add(d2);
  for (const e of [38, 14, 3.5, -3]) { const k = skyAt(e), er = e * Math.PI / 180; skyMat.uniforms.zen.value.copy(k.zen); skyMat.uniforms.horA.value.copy(k.horA); skyMat.uniforms.horS.value.copy(k.horS);
    skyMat.uniforms.sunDir.value.set(0.4 * Math.cos(er), Math.sin(er), 0.9 * Math.cos(er)); skyMat.uniforms.sunCol.value.copy(k.sun); skyMat.uniforms.glow.value = k.glow * 0.4; ENVS.push([e, pm.fromScene(sc, 0.02, 1, 500).texture]); } }

// ---------- render ----------
const proj = new THREE.Vector3();
window.render = (t) => {
  t = clamp(t, 0, window.DUR - 1e-4);
  const wt = worldTime(t), h = heroAt(t), s = shotAt(t, h);
  const elev = elevAt(clockAt(t)), sky = skyAt(elev);
  // actors first (focus must not lag)
  for (let i = 0; i < NP; i++) {
    const a = PP[i]; let u = (a.u0 + a.dir * wt * a.v / 590) % 1; if (u < 0) u += 1;
    const p = pathAt(u), q = pathAt(Math.min(1, u + 0.003)), n = V(-(q.z - p.z), 0, q.x - p.x).normalize();
    people.set(i, p.x + n.x * a.side, p.y + 0.35, p.z + n.z * a.side, Math.atan2(q.x - p.x, q.z - p.z) + (a.dir < 0 ? Math.PI : 0), 1.35, Math.floor(wt * a.v * 1.5 + a.ph) % 2 === 1);
  }
  const jump = s.rate > 100 ? Math.floor(t * 8) : 0;
  for (let i = 0; i < NR; i++) {
    const a = RP[i]; let ang = a.a + wt * a.w * 0.2, r = a.r;
    if (jump) { ang = 1.9 + hash(i * 7.3 + jump) * 3.5; r = 6.2 + hash(i * 3.1 + jump * 1.7) * 6; }
    const da = Math.abs(Math.atan2(Math.sin(ang - HERO_A), Math.cos(ang - HERO_A))), hide = t >= 20 && t < 26 && da < 1.0;
    people.set(NP + i, Math.cos(ang) * r, DECK_Y, Math.sin(ang) * r, Math.atan2(Math.cos(ang), Math.sin(ang)) + (jump ? hash(i + jump) * 6 : a.w > 0 ? 1.57 : -1.57), hide ? 0.001 : s.close ? 1.0 : 1.35, Math.floor(wt * 1.6 + i) % 2 === 1);
  }
  people.done();
  hero.root.visible = h.vis; hero.root.position.copy(h.p); hero.root.rotation.y = h.yaw;
  hero.root.scale.setScalar(s.close !== undefined ? lerp(2.4, 1.0, s.close) : t >= 26 ? 1.35 : 2.4); hero.pose(h);
  for (let i = 0; i < NC; i++) {
    const c = CP[i]; let x, z, yaw;
    if (c.ring) { const r = RING_R + c.dir * 3.6, a = c.a0 + c.dir * wt * c.v / r; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = -a + (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2); }
    else { x = ((c.x0 + c.dir * wt * c.v * 2 + 1500) % 3000 + 3000) % 3000 - 1500; z = ROAD_Z + c.dir * 8; yaw = c.dir > 0 ? 0 : Math.PI; }
    cars.set(i, x, CITY_Y + 0.3, z, yaw, sky.night > 0.25);
  }
  cars.done();
  const cw = s.rate > 100 ? stepped(t) * 60 : wt * 0.6;
  for (const m of clouds) m.position.set(((m.userData.x + cw * m.userData.v + 600) % 1200) - 600, 420, m.userData.z);
  world.waterTex.offset.set(wt * 0.004, wt * 0.0025);

  // camera (smooth on every frame)
  camera.fov = s.fov; camera.up.copy(s.up || V(0, 1, 0)); camera.position.copy(s.pos); camera.lookAt(s.look);
  camera.near = s.close > 0.6 ? 0.3 : 2; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  dome.position.copy(camera.position);

  // light: the sun follows the clock; its azimuth is cheated per shot to front-light what we see
  const e = elev * Math.PI / 180, az = s.az !== null ? s.az * Math.PI / 180 : Math.PI / 2 - HERO_A;   // D and E: the sun sets where the visitor looks
  const dir = V(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e));
  sun.position.copy(dir).multiplyScalar(900); sun.target.position.set(0, 0, 0); sun.color.copy(sky.sun); sun.intensity = sky.sunI;
  hemi.color.copy(sky.hemS); hemi.groundColor.copy(sky.hemG); hemi.intensity = sky.hemI;
  skyMat.uniforms.zen.value.copy(sky.zen); skyMat.uniforms.horA.value.copy(sky.horA); skyMat.uniforms.horS.value.copy(sky.horS);
  skyMat.uniforms.sunDir.value.copy(dir); skyMat.uniforms.sunCol.value.copy(sky.sun); skyMat.uniforms.glow.value = sky.glow;
  scene.fog.color.copy(sky.fog);
  let env = ENVS[0]; for (const k of ENVS) if (Math.abs(k[0] - elev) < Math.abs(env[0] - elev)) env = k;
  scene.environment = env[1]; scene.environmentIntensity = lerp(0.45, 0.3, sky.night);
  for (const m of world.wallMats) m.emissiveIntensity = sky.night * 0.8;
  world.lampMat.emissiveIntensity = ss(sky.night * 2) * 4;
  deckLamp.intensity = sky.night * 70; doorLamp.intensity = sky.night * 90;
  world.seaMat.color.set('#1f8fc9').lerp(cA.set('#c8704a'), clamp(1 - Math.abs(elev - 2) / 6) * 0.7).lerp(cB.set('#0c1830'), sky.night * 0.8);

  // lens: the sharp band sits on the subject
  proj.copy(s.subj).project(camera);
  const open = s.open || 0;
  post.dof.band.y = clamp(proj.y * 0.5 + 0.5, 0.12, 0.88); post.dof.band.w = s.bw; post.dof.band.mix = 0.8; post.dof.band.amp = 46 * (1 - open); post.dof.band.pow = 1.2;
  post.dof.focus = camera.position.distanceTo(s.subj); post.dof.aper = (s.close ? lerp(60, 14, s.close) : 60) * (1 - open); post.dof.maxCoc = Math.max(0.01, 28 * (1 - open));
  post.grade.uniforms.sat.value = lerp(1.3, 1.16, sky.night); post.grade.uniforms.contrast.value = 0.32; post.grade.uniforms.warm.value = 0.35; post.grade.uniforms.amt.value = 0.34;
  post.grade.uniforms.expo.value = sky.expo; post.bloom.strength = lerp(0.14, 0.32, sky.night);
  post.grade.uniforms.fade.value = 1;
  post.composer.render();
  overlay(t, s);
};
window.EV = [];
Promise.all([document.fonts.load('900 100px "Noto Sans KR"', '창원 빅트리 당신의 경상남도'), document.fonts.load('700 50px "Noto Sans KR"', '대상공원 높이 전망대 공원 숲길을 따라 언덕 위로 옥상에는 인공나무가 선 원형 창원 시가지 해가 진다 #2026경남관광AI공모전 40m')]).then(() => { window.render(0); window.READY = true; });
