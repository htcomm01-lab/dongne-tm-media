// The static world: textured terrain, park, city, roads, and the Big Tree with its roof deck.
// All textures are drawn in code (canvas): no photographs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 20261214;
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd();
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ss = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
// tileable value noise and fbm (period P in lattice cells)
const vn = (x, y, P) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), m = (n) => ((n % P) + P) % P;
  return lerp(lerp(h2(m(xi), m(yi)), h2(m(xi + 1), m(yi)), u), lerp(h2(m(xi), m(yi + 1)), h2(m(xi + 1), m(yi + 1)), u), v); };
export const fbm = (x, y, P = 8, oct = 4) => { let a = 0, w = 0.5, s = 1, n = 0; for (let i = 0; i < oct; i++) { a += w * vn(x * s, y * s, P * s); n += w; w *= 0.5; s *= 2; } return a / n; };

// ---------- texture helpers ----------
const mkTex = (c, srgb = true, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); return t; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
// per-pixel texture: fn(u, v) → [r, g, b] in 0..255
const pix = (n, fn) => canvas(n, n, (x) => { const im = x.createImageData(n, n), d = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = fn(i / n, j / n), k = (j * n + i) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; } x.putImageData(im, 0, 0); });
const grey = (v) => { v = clamp(v) * 255; return [v, v, v]; };

export const CITY_Y = -30, HILL_R = 150, RING_R = 172, ROAD_Z = 330, DECK_Y = 40, DECK_R = 13.5, RAIL_R = DECK_R - 0.25, HERO_A = 0.9;
export const groundH = (x, z) => { const r = Math.hypot(x, z);
  return CITY_Y + 30 * (1 - ss((r - 22) / (HILL_R - 22))) + (r > 30 && r < HILL_R ? Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.2 : 0); };
export const pathAt = (u) => { const r = 14 + 146 * (1 - u), a = Math.PI / 2 - 1.6 * Math.PI * (1 - u), x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, groundH(x, z), z); };
export const inSea = (x, z) => x > 420 && z > 90;

export function buildWorld(scene) {
  const out = {};
  const PATH = []; for (let i = 0; i <= 400; i++) PATH.push(pathAt(i / 400));
  const nearPath = (x, z, d) => { for (let i = 0; i < PATH.length; i += 4) if (Math.hypot(PATH[i].x - x, PATH[i].z - z) < d) return true; return false; };

  // ---------- textures ----------
  const grassC = pix(512, (u, v) => { const n = fbm(u * 8, v * 8, 8, 5), s = h2(Math.floor(u * 512) * 1.3, Math.floor(v * 512) * 2.1); return grey(0.74 + 0.22 * n + (s > 0.93 ? 0.08 : s < 0.06 ? -0.1 : 0)); });
  const grassTex = mkTex(grassC, true, [240, 240]), grassBump = mkTex(grassC, false, [240, 240]);
  const paverC = canvas(256, 256, (x) => { x.fillStyle = '#d8c7a6'; x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const ox = (j % 2) * 32; x.fillStyle = `hsl(${rr(32, 42)},${rr(28, 40)}%,${rr(68, 80)}%)`; x.fillRect(i * 64 + ox + 2, j * 32 + 2, 60, 28); } });
  const paverTex = mkTex(paverC);
  const asphaltC = pix(256, (u, v) => { const n = fbm(u * 16, v * 16, 16, 4), s = h2(Math.floor(u * 256) * 3.3, Math.floor(v * 256) * 1.7); return grey(0.19 + 0.07 * n + (s > 0.9 ? 0.06 : 0)); });
  const asphaltTex = mkTex(asphaltC);
  const plazaC = canvas(1024, 1024, (x) => { x.fillStyle = '#ddd3c0'; x.fillRect(0, 0, 1024, 1024); x.translate(512, 512);
    for (let k = 0; k < 22; k++) { const r0 = k * 23.5, r1 = r0 + 23.5, n = Math.max(6, Math.round(k * 6.2));
      for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2 + k * 0.3, a1 = a0 + Math.PI * 2 / n; x.fillStyle = `hsl(${rr(30, 44)},${rr(14, 26)}%,${rr(72, 86)}%)`; x.beginPath(); x.arc(0, 0, r1 - 1.2, a0 + 0.012, a1 - 0.012); x.arc(0, 0, r0 + 1.2, a1 - 0.012, a0 + 0.012, true); x.fill(); } }
    x.strokeStyle = '#b9a98a'; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 300, 0, 7); x.stroke(); });
  const plazaTex = mkTex(plazaC);
  // bark: vertical fibres, grooves and cast-panel seams, with a matching height map
  const BW = 1024, barkH = new Float32Array(BW * BW);
  for (let j = 0; j < BW; j++) for (let i = 0; i < BW; i++) { const u = i / BW, v = j / BW;
    const ridge = Math.abs(Math.sin((u * 26 + fbm(u * 6, v * 2.2, 6, 3) * 2.6) * Math.PI)), fine = fbm(u * 96, v * 12, 96, 3);
    let hgt = 0.55 * Math.pow(ridge, 0.6) + 0.3 * fine + 0.15 * fbm(u * 12, v * 12, 12, 3);
    const seamV = Math.abs(((v * 8) % 1) - 0.5) > 0.485 ? 0.45 : 1, seamU = Math.abs(((u * 6) % 1) - 0.5) > 0.492 ? 0.5 : 1; barkH[j * BW + i] = hgt * seamV * seamU; }
  const barkC = canvas(BW, BW, (x) => { const im = x.createImageData(BW, BW), d = im.data; for (let k = 0; k < BW * BW; k++) { const hgt = barkH[k], t = 0.42 + 0.75 * hgt; d[k * 4] = 148 * t; d[k * 4 + 1] = 112 * t; d[k * 4 + 2] = 78 * t; d[k * 4 + 3] = 255; } x.putImageData(im, 0, 0); });
  const barkB = canvas(BW, BW, (x) => { const im = x.createImageData(BW, BW), d = im.data; for (let k = 0; k < BW * BW; k++) { const g = barkH[k] * 255; d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = g; d[k * 4 + 3] = 255; } x.putImageData(im, 0, 0); });
  const barkTex = mkTex(barkC, true, [3, 1]), barkBump = mkTex(barkB, false, [3, 1]);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkBump, bumpScale: 3.5, roughness: 0.92 });
  // deck: timber boards
  const deckC = canvas(1024, 1024, (x) => { for (let i = 0; i < 64; i++) { const hgt = rr(52, 62); x.fillStyle = `hsl(${rr(28, 36)},${rr(32, 44)}%,${hgt}%)`; x.fillRect(i * 16, 0, 15, 1024);
      for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(60,36,16,${rr(0.05, 0.16)})`; x.fillRect(i * 16 + rr(1, 12), 0, rr(0.6, 1.6), 1024); }
      for (let y = rr(0, 260); y < 1024; y += rr(180, 340)) { x.fillStyle = 'rgba(40,24,10,.5)'; x.fillRect(i * 16, y, 15, 1.6); } x.fillStyle = 'rgba(30,18,8,.6)'; x.fillRect(i * 16 + 15, 0, 1, 1024); } });
  const deckTex = mkTex(deckC);
  const leafC = pix(256, (u, v) => { const n = fbm(u * 12, v * 12, 12, 4), s = h2(Math.floor(u * 128) * 1.9, Math.floor(v * 128) * 2.7); return grey(0.62 + 0.3 * n + (s > 0.8 ? 0.12 : s < 0.15 ? -0.14 : 0)); });
  const leafTex = mkTex(leafC, true, [3, 3]), leafBump = mkTex(leafC, false, [3, 3]);
  const waterN = pix(256, (u, v) => { const e = 1 / 256, hx = fbm((u + e) * 10, v * 10, 10, 4) - fbm((u - e) * 10, v * 10, 10, 4), hy = fbm(u * 10, (v + e) * 10, 10, 4) - fbm(u * 10, (v - e) * 10, 10, 4); return [128 + hx * 2200, 128 + hy * 2200, 255]; });
  const waterTex = mkTex(waterN, false, [40, 40]);

  // ---------- terrain ----------
  {
    const g = new THREE.PlaneGeometry(3600, 3600, 300, 300); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = [], c = new THREE.Color(), cA = new THREE.Color('#4f9c47'), cB = new THREE.Color('#79b85e'), cD = new THREE.Color('#8a9a4e'), cCity = new THREE.Color('#9a9c9e');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, groundH(x, z));
      c.copy(cA).lerp(cB, fbm(x * 0.02 + 40, z * 0.02 + 40, 64, 3)).lerp(cD, 0.5 * ss(fbm(x * 0.05 + 9, z * 0.05 + 3, 64, 2) * 2 - 0.9)).lerp(cCity, ss((r - 152) / 12)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTex, bumpMap: grassBump, bumpScale: 1.2, roughness: 1 })); m.receiveShadow = true; scene.add(m);
  }
  const ribbon = (pts, w, lift, mat, vScale = 4) => { const pos = [], uv = [], idx = []; let L = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], n = V(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(w / 2), p = pts[i];
      if (i) L += p.distanceTo(pts[i - 1]); pos.push(p.x + n.x, p.y + lift, p.z + n.z, p.x - n.x, p.y + lift, p.z - n.z); uv.push(0, L / vScale, w / vScale, L / vScale);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m; };
  const ringPts = (r, y) => { const pts = []; for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2; pts.push(V(Math.cos(a) * r, y, Math.sin(a) * r)); } return pts; };
  const paverMat = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 1, side: THREE.DoubleSide });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.95, side: THREE.DoubleSide });
  const lineMat = new THREE.MeshStandardMaterial({ color: '#f1eee2', roughness: 0.9, side: THREE.DoubleSide });
  const walkMat = new THREE.MeshStandardMaterial({ map: paverTex, color: '#cfcfcf', roughness: 1, side: THREE.DoubleSide });
  ribbon(PATH, 4.4, 0.35, paverMat, 2.2);
  ribbon(PATH, 5.2, 0.28, new THREE.MeshStandardMaterial({ color: '#8c8272', roughness: 1, side: THREE.DoubleSide }));   // kerb line
  { const g = new THREE.CircleGeometry(21, 96); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 1 })); m.position.y = 0.42; m.receiveShadow = true; scene.add(m);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(21, 21.6, 0.8, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#b9ad98', roughness: 1 })); k.position.y = 0.02; scene.add(k); }
  ribbon(ringPts(RING_R, CITY_Y), 15, 0.25, asphaltMat, 8);
  for (const d of [-3.6 * 2 + 0.2, 3.6 * 2 - 0.2]) ribbon(ringPts(RING_R + d, CITY_Y), 0.28, 0.31, lineMat);
  { const pos = [], idx = []; let k = 0;   // dashed centre line
    for (let i = 0; i < 150; i++) { const a0 = i / 150 * Math.PI * 2, a1 = a0 + 0.018; for (const [a, r] of [[a0, RING_R - 0.15], [a0, RING_R + 0.15], [a1, RING_R - 0.15], [a1, RING_R + 0.15]]) pos.push(Math.cos(a) * r, CITY_Y + 0.32, Math.sin(a) * r); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); k += 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#f4c21f', roughness: 0.9, side: THREE.DoubleSide }))); }
  ribbon(ringPts(RING_R + 10.5, CITY_Y), 5, 0.42, walkMat, 2.5); ribbon(ringPts(RING_R - 10.2, CITY_Y), 4, 0.42, walkMat, 2.5);
  { const pts = [V(-1700, CITY_Y, ROAD_Z), V(1700, CITY_Y, ROAD_Z)]; ribbon(pts, 34, 0.25, asphaltMat, 8); ribbon(pts, 0.5, 0.33, new THREE.MeshStandardMaterial({ color: '#f4c21f', side: THREE.DoubleSide }));
    for (const d of [-8.4, 8.4]) ribbon([V(-1700, CITY_Y, ROAD_Z + d), V(1700, CITY_Y, ROAD_Z + d)], 0.3, 0.33, lineMat); }
  // city ground: lots and side streets on the building grid
  { const lotC = canvas(256, 256, (x) => { x.fillStyle = '#2f3136'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#c9c6bf'; x.fillRect(24, 24, 208, 208); x.fillStyle = '#b3b0a8'; x.fillRect(30, 30, 196, 196);
      for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,40'},${rr(0.03, 0.1)})`; x.fillRect(rr(30, 220), rr(30, 220), rr(2, 10), rr(2, 10)); }
      x.fillStyle = '#f1eee2'; for (let i = 0; i < 8; i++) { x.fillRect(i * 32 + 6, 0, 16, 1.5); x.fillRect(i * 32 + 6, 254, 16, 1.5); x.fillRect(0, i * 32 + 6, 1.5, 16); x.fillRect(254, i * 32 + 6, 1.5, 16); } });
    const g = new THREE.RingGeometry(RING_R + 13.5, 1900, 96, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 23) / 46, (p.getZ(i) + 23) / 46);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: mkTex(lotC), roughness: 1 })); m.position.y = CITY_Y + 0.12; m.receiveShadow = true; scene.add(m); }
  out.seaMat = new THREE.MeshStandardMaterial({ color: '#1f8fc9', roughness: 0.18, metalness: 0.15, normalMap: waterTex, normalScale: new THREE.Vector2(0.5, 0.5) }); out.waterTex = waterTex;
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), out.seaMat); m.rotation.x = -Math.PI / 2; m.position.set(420 + 900, CITY_Y + 0.6, 90 + 900); scene.add(m); }

  // ---------- city: four facade types, roofs, rooftop clutter ----------
  // each facade texture covers 4 bays × 4 floors (12 m × 12 m); the shader repeats it by the building's size
  const facadeTex = (kind) => { const lit = [];
    const c = canvas(256, 256, (x) => { x.fillStyle = kind === 'glass' ? '#3d5f85' : '#ffffff'; x.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = i * 64, Y = j * 64;
        if (kind === 'apt') { x.fillStyle = '#e9e9e6'; x.fillRect(X, Y + 44, 64, 20); x.fillStyle = '#2a3b52'; x.fillRect(X + 5, Y + 8, 54, 34); x.fillStyle = '#6e8fb4'; x.fillRect(X + 5, Y + 8, 54, 9); x.fillStyle = '#f4f4f2'; x.fillRect(X + 31, Y + 8, 2.5, 34); x.fillStyle = '#b9bcc0'; x.fillRect(X + 3, Y + 42, 58, 3); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X, Y + 62, 64, 2); lit.push([X + 5, Y + 8, 54, 34]); }
        else if (kind === 'glass') { const g = x.createLinearGradient(0, Y, 0, Y + 64); g.addColorStop(0, '#7fa6cf'); g.addColorStop(1, '#2f4d72'); x.fillStyle = g; x.fillRect(X + 2, Y + 2, 60, 60); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(X + 2, Y + 2, 60, 12); x.fillStyle = '#c9d2dc'; x.fillRect(X, Y, 64, 2); x.fillRect(X, Y, 2, 64); lit.push([X + 2, Y + 2, 60, 60]); }
        else if (kind === 'brick') { for (let b = 0; b < 8; b++) for (let a = -1; a < 4; a++) { x.fillStyle = `hsl(0,0%,${rr(84, 100)}%)`; x.fillRect(X + a * 16 + (b % 2) * 8 + 0.7, Y + b * 8 + 0.7, 14.6, 6.6); } x.fillStyle = '#f4f1ea'; x.fillRect(X + 16, Y + 12, 32, 38); x.fillStyle = '#263447'; x.fillRect(X + 19, Y + 15, 26, 32); x.fillStyle = '#5f7fa3'; x.fillRect(X + 19, Y + 15, 26, 8); x.fillStyle = '#f4f1ea'; x.fillRect(X + 31, Y + 15, 2, 32); lit.push([X + 19, Y + 15, 26, 32]); }
        else { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(X, Y + 60, 64, 4); x.fillStyle = '#2a3a4e'; x.fillRect(X + 12, Y + 12, 40, 30); x.fillStyle = '#6585a8'; x.fillRect(X + 12, Y + 12, 40, 8); x.fillStyle = '#ececea'; x.fillRect(X + 31, Y + 12, 2, 30); if (rnd() < 0.45) { x.fillStyle = '#d9dcdf'; x.fillRect(X + 20, Y + 46, 20, 11); x.fillStyle = '#9aa0a6'; x.fillRect(X + 23, Y + 48, 14, 7); } lit.push([X + 12, Y + 12, 40, 30]); } }
      for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,60,48,${rr(0.02, 0.06)})`; x.fillRect(rr(0, 256), rr(0, 256), rr(2, 5), rr(20, 90)); } });
    const e = canvas(256, 256, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); for (const [a, b, w, hh] of lit) if (rnd() < 0.3) { x.fillStyle = rnd() < 0.78 ? '#ffd28a' : '#d6e8ff'; x.fillRect(a, b, w, hh); } });
    return [mkTex(c), mkTex(e)]; };
  const fitUV = (mat) => { mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec2 rep = max(vec2(floor((abs(normal.x) > 0.5 ? isc.z : isc.x) / 12.0 + 0.5), floor(isc.y / 12.0 + 0.5)), vec2(1.0));
        #ifdef USE_MAP
          vMapUv = uv * rep;
        #endif
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = uv * rep;
        #endif
      #endif`); }; return mat; };
  out.wallMats = [];
  const KINDS = ['apt', 'plain', 'brick', 'glass'], N = 2400, sets = KINDS.map((k) => { const [m, e] = facadeTex(k);
    const mat = fitUV(new THREE.MeshStandardMaterial({ map: m, emissive: '#ffffff', emissiveMap: e, emissiveIntensity: 0, roughness: k === 'glass' ? 0.25 : 0.85, metalness: k === 'glass' ? 0.35 : 0 })); out.wallMats.push(mat);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, N); im.castShadow = im.receiveShadow = true; im.count = 0; scene.add(im); return im; });
  const roofC = canvas(256, 256, (x) => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${rr(0.03, 0.09)})`; x.fillRect(rr(0, 256), rr(0, 256), rr(2, 14), rr(2, 14)); }
    x.strokeStyle = '#ffffff'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 244); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(13, 13, 230, 230); });
  const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: mkTex(roofC), roughness: 0.95 }), N); roofs.castShadow = roofs.receiveShadow = true; scene.add(roofs);
  const acs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#c3c8cd', roughness: 0.6, metalness: 0.3 }), N * 2); acs.castShadow = true; scene.add(acs);
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 12), new THREE.MeshStandardMaterial({ roughness: 0.6 }), N); tanks.castShadow = true; scene.add(tanks);
  {
    const d = new THREE.Object3D(), c = new THREE.Color(); let n = 0, na = 0, nt = 0;
    const walls = { apt: ['#f7f3ea', '#efe9dc', '#f3efe8', '#e8eef2'], plain: ['#f1e6d2', '#e9dcc6', '#f6e9c9', '#ffd9a8', '#f4c9c2', '#bfe0e8', '#d6ecc8'], brick: ['#c0694f', '#b85c44', '#d08a62', '#a8563f', '#d7a27c'], glass: ['#ffffff', '#dff1ff', '#e8fff6'] };
    const roofCol = ['#3f9a66', '#3f9a66', '#4aa873', '#3a8c7a', '#c9c5bc', '#b9b4aa', '#d8cfbd', '#8e9aa6'];
    for (let gx = -1500; gx <= 1500 && n < N; gx += 46) for (let gz = -1500; gz <= 1500 && n < N; gz += 46) {
      const x = gx + rr(-3, 3), z = gz + rr(-3, 3), r = Math.hypot(x, z);
      if (r < RING_R + 30 || r > 1500 || inSea(x - 30, z - 30) || Math.abs(z - ROAD_Z) < 42 || rnd() < 0.08) continue;
      const near = Math.exp(-Math.abs(z - ROAD_Z) / 200), tall = rnd() < 0.16 + near * 0.3;
      const kind = tall ? (rnd() < 0.55 ? 0 : 3) : (rnd() < 0.5 ? 1 : rnd() < 0.6 ? 2 : 0);
      const floors = tall ? Math.round(rr(9, 18)) : Math.round(rr(3, 7)), h = floors * 3, w = Math.round(rr(7, 10)) * 3, dp = Math.round(rr(6, 10)) * 3;
      const im = sets[kind]; d.rotation.set(0, 0, 0); d.position.set(x, CITY_Y + h / 2, z); d.scale.set(w, h, dp); d.updateMatrix(); im.setMatrixAt(im.count, d.matrix);
      const pal = walls[KINDS[kind]]; im.setColorAt(im.count, c.set(pal[(rnd() * pal.length) | 0])); im.count++;
      d.position.set(x, CITY_Y + h + 0.45, z); d.scale.set(w + 0.7, 0.9, dp + 0.7); d.updateMatrix(); roofs.setMatrixAt(n, d.matrix); roofs.setColorAt(n, c.set(kind === 3 ? '#c9ccd0' : roofCol[(rnd() * roofCol.length) | 0]));
      for (let k = 0; k < 2; k++) { d.position.set(x + rr(-w / 3, w / 3), CITY_Y + h + 1.7, z + rr(-dp / 3, dp / 3)); d.scale.set(rr(2.5, 5), 1.6, rr(2, 4)); d.updateMatrix(); acs.setMatrixAt(na++, d.matrix); }
      if (!tall && rnd() < 0.4) { d.position.set(x + rr(-w / 3, w / 3), CITY_Y + h + 2.0, z + rr(-dp / 3, dp / 3)); d.scale.setScalar(1); d.updateMatrix(); tanks.setMatrixAt(nt, d.matrix); tanks.setColorAt(nt++, c.set(rnd() < 0.6 ? '#f2c230' : '#3f8fd0')); }
      n++;
    }
    roofs.count = n; acs.count = na; tanks.count = nt;
  }
  // far hills, with a little relief
  { const mat = new THREE.MeshStandardMaterial({ color: '#3f8a5f', roughness: 1, flatShading: true });
    for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2 + rr(-0.05, 0.05), r = rr(1650, 2100), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inSea(x * 0.6, z * 0.6) && rnd() < 0.75) continue;
      const hh = rr(120, 260), g = new THREE.ConeGeometry(rr(450, 720), hh, 14, 5), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const s = 1 + 0.2 * (h2(k * 1.7, i) - 0.5); p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); } g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.position.set(x, CITY_Y + hh / 2 - 5, z); m.rotation.y = rr(0, 3); scene.add(m); } }

  // ---------- trees: clustered, displaced crowns with baked shading; conifers ----------
  const withCol = (g, fn) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const crownGeo = (k) => { const parts = [];
    for (let b = 0; b < 7; b++) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, s = b ? rr(0.42, 0.62) : 0.72, ox = b ? rr(-0.55, 0.55) : 0, oy = b ? rr(-0.25, 0.5) : 0, oz = b ? rr(-0.55, 0.55) : 0;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.22 * (fbm(x * 2.2 + k * 7 + b, y * 2.2 + z * 1.7, 64, 3) - 0.5) * 2; p.setXYZ(i, x * s * n + ox, y * s * n * 0.85 + oy, z * s * n + oz); }
      parts.push(g); }
    const g = mergeGeometries(parts.map((q) => q.index ? q.toNonIndexed() : q)); g.computeVertexNormals(); return withCol(g, (x, y, z) => clamp(0.58 + 0.42 * (y + 0.7) / 1.5 + 0.1 * (Math.hypot(x, z) - 0.5))); };
  const coniferGeo = () => { const parts = []; for (let b = 0; b < 5; b++) { const g = new THREE.ConeGeometry(1 - b * 0.16, 0.75, 14, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = 1 + 0.18 * (h2(i * 1.3, b) - 0.5); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.translate(0, b * 0.42, 0); parts.push(g.toNonIndexed()); }
    const g = mergeGeometries(parts); g.computeVertexNormals(); return withCol(g, (x, y, z) => clamp(0.55 + 0.25 * y + 0.25 * Math.hypot(x, z))); };
  const leafMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTex, bumpMap: leafBump, bumpScale: 0.6, roughness: 0.95 });
  const crownGs = [crownGeo(1), crownGeo(2), crownGeo(3)], NT = 640;
  const crowns = crownGs.map((g) => { const im = new THREE.InstancedMesh(g, leafMat(), NT); im.count = 0; im.castShadow = im.receiveShadow = true; scene.add(im); return im; });
  const conifers = new THREE.InstancedMesh(coniferGeo(), leafMat(), NT); conifers.count = 0; conifers.castShadow = conifers.receiveShadow = true; scene.add(conifers);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: '#b59a80', roughness: 1 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.45, 1, 8), trunkMat, NT); trunks.castShadow = true; scene.add(trunks);
  {
    const d = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    for (let i = 0; i < 6000 && n < NT; i++) { const a = rr(0, Math.PI * 2), r = rr(25, HILL_R + 5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearPath(x, z, 6.5)) continue;
      const y = groundH(x, z), th = rr(2.4, 4.4), k = rnd(); d.rotation.set(0, 0, 0); d.position.set(x, y + th / 2 - 0.2, z); d.scale.set(1, th, 1); d.updateMatrix(); trunks.setMatrixAt(n, d.matrix);
      if (k < 0.22) { const s = rr(2.2, 3.2); d.position.set(x, y + th * 0.7, z); d.scale.set(s, s * rr(2.6, 3.4), s); d.rotation.set(0, rr(0, 6), 0); d.updateMatrix(); conifers.setMatrixAt(conifers.count, d.matrix); conifers.setColorAt(conifers.count++, c.setHSL(rr(0.33, 0.4), rr(0.4, 0.55), rr(0.2, 0.28))); }
      else { const im = crowns[(rnd() * 3) | 0], s = rr(3.2, 5.2); d.position.set(x, y + th + s * 0.5, z); d.scale.set(s, s * rr(0.9, 1.15), s); d.rotation.set(0, rr(0, 6), 0); d.updateMatrix(); im.setMatrixAt(im.count, d.matrix);
        const q = rnd(); im.setColorAt(im.count++, q < 0.78 ? c.setHSL(rr(0.26, 0.35), rr(0.45, 0.62), rr(0.3, 0.42)) : q < 0.92 ? c.setHSL(rr(0.09, 0.14), 0.75, 0.5) : c.setHSL(rr(0.0, 0.04), 0.68, 0.46)); }
      n++; }
    trunks.count = n;
  }
  // park lamps and benches along the path
  out.lampMat = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd58a', emissiveIntensity: 0 });
  { const NL = 46, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#30343a', metalness: 0.6, roughness: 0.4 }), NL + 72), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), out.lampMat, NL + 72), d = new THREE.Object3D(); let n = 0;
    const put = (x, y, z, s) => { d.rotation.set(0, 0, 0); d.scale.setScalar(s); d.position.set(x, y + 2.1 * s, z); d.updateMatrix(); poles.setMatrixAt(n, d.matrix); d.position.y = y + 4.3 * s; d.updateMatrix(); heads.setMatrixAt(n++, d.matrix); };
    for (let i = 0; i < NL; i++) { const u = 0.03 + i / NL * 0.95, p = pathAt(u), q = pathAt(u + 0.004), nn = V(-(q.z - p.z), 0, q.x - p.x).normalize().multiplyScalar(i % 2 ? 3.1 : -3.1); put(p.x + nn.x, p.y, p.z + nn.z, 1); }
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; put(Math.cos(a) * (RING_R + 8.6), CITY_Y, Math.sin(a) * (RING_R + 8.6), 1.9); }
    poles.castShadow = true; scene.add(poles, heads);
    const NB = 26, bench = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.7, 0.08, 0.5).translate(0, 0.48, 0), new THREE.BoxGeometry(1.7, 0.5, 0.07).translate(0, 0.8, -0.24), new THREE.BoxGeometry(0.08, 0.48, 0.45).translate(-0.7, 0.24, 0), new THREE.BoxGeometry(0.08, 0.48, 0.45).translate(0.7, 0.24, 0)]), new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.8 }), NB + 8 + 6);
    let nb = 0; for (let i = 0; i < NB; i++) { const u = 0.05 + i / NB * 0.9, p = pathAt(u), q = pathAt(u + 0.004), nn = V(-(q.z - p.z), 0, q.x - p.x).normalize(), sd = i % 2 ? 1 : -1; d.scale.setScalar(1.3); d.position.set(p.x + nn.x * 3.3 * sd, p.y + 0.3, p.z + nn.z * 3.3 * sd); d.rotation.set(0, Math.atan2(-nn.x * sd, -nn.z * sd), 0); d.updateMatrix(); bench.setMatrixAt(nb++, d.matrix); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.4; if (Math.abs(a - Math.PI / 2) < 0.5) continue; d.position.set(Math.cos(a) * 17.5, 0.45, Math.sin(a) * 17.5); d.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0); d.updateMatrix(); bench.setMatrixAt(nb++, d.matrix); }
    for (let i = 0; i < 6; i++) { const a = 2.2 + i * 0.62; d.scale.setScalar(1); d.position.set(Math.cos(a) * 10.4, DECK_Y, Math.sin(a) * 10.4); d.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), 0); d.updateMatrix(); bench.setMatrixAt(nb++, d.matrix); }
    bench.count = nb; bench.castShadow = true; scene.add(bench); }

  // ---------- the Big Tree ----------
  const tower = new THREE.Group(); scene.add(tower);
  const trunkR = (y) => { const u = y / DECK_Y; return 9 + 2.2 * Math.pow(1 - u, 3) + 3.3 * Math.pow(u, 6); };
  {
    const prof = []; for (let i = 0; i <= 64; i++) { const y = i / 64 * DECK_Y; prof.push(new THREE.Vector2(trunkR(y), y)); }
    const g = new THREE.LatheGeometry(prof, 160), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.02 * Math.sin(a * 22 + y * 0.15) + 0.012 * Math.sin(a * 53 - y * 0.4) + 0.012 * (fbm(a * 3 + 10, y * 0.2, 64, 3) - 0.5); p.setX(i, x * k); p.setZ(i, z * k); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, barkMat); m.castShadow = m.receiveShadow = true; tower.add(m);
    // entrance: glazed doors in a pale frame, with a canopy
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.9, 1.6), new THREE.MeshStandardMaterial({ color: '#efeae0', roughness: 0.7 })); frame.position.set(0, 2.6, 10.9); frame.castShadow = true; tower.add(frame);
    const glassMat = new THREE.MeshStandardMaterial({ color: '#27475f', roughness: 0.08, metalness: 0.7 });
    for (const x of [-2.25, -0.75, 0.75, 2.25]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(1.36, 3.9, 0.1), glassMat); pnl.position.set(x, 2.25, 11.72); tower.add(pnl); }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 3.6), new THREE.MeshStandardMaterial({ color: '#f4f0e8', roughness: 0.6 })); canopy.position.set(0, 5.2, 12.4); canopy.castShadow = true; tower.add(canopy);
    for (const x of [-4.1, 4.1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5, 8), new THREE.MeshStandardMaterial({ color: '#d9d4c8', metalness: 0.5, roughness: 0.4 })); post.position.set(x, 2.6, 13.9); post.castShadow = true; tower.add(post); }
    // deck slab with timber boards, fascia, railing with balusters and glass
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(DECK_R, DECK_R - 1.2, 1.0, 128), [new THREE.MeshStandardMaterial({ color: '#b9a688', roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.8 }), barkMat]); slab.position.y = DECK_Y - 0.5; slab.castShadow = slab.receiveShadow = true; tower.add(slab);
    const railMat = new THREE.MeshStandardMaterial({ color: '#eef0f2', metalness: 0.85, roughness: 0.22 });
    for (const [y, r] of [[1.2, 0.055], [0.12, 0.035]]) { const rail = new THREE.Mesh(new THREE.TorusGeometry(RAIL_R, r, 8, 160), railMat); rail.rotation.x = Math.PI / 2; rail.position.y = DECK_Y + y; rail.castShadow = true; tower.add(rail); }
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), railMat, 64), d = new THREE.Object3D();
    for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; d.position.set(Math.cos(a) * RAIL_R, DECK_Y + 0.6, Math.sin(a) * RAIL_R); d.updateMatrix(); posts.setMatrixAt(i, d.matrix); } posts.castShadow = true; tower.add(posts);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(RAIL_R, RAIL_R, 1.0, 128, 1, true), new THREE.MeshStandardMaterial({ color: '#d6f0ff', transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false })); glass.position.y = DECK_Y + 0.65; tower.add(glass);
    // lift pavilion at the centre of the roof, and coin telescopes at the railing
    const pav = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 3.0), new THREE.MeshStandardMaterial({ color: '#9fc3d8', roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.75 })); pav.position.set(0, DECK_Y + 1.45, 0); pav.castShadow = true; tower.add(pav);
    const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 3.8), new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.6 })); pavRoof.position.set(0, DECK_Y + 3.05, 0); pavRoof.castShadow = true; tower.add(pavRoof);
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 1.6), new THREE.MeshStandardMaterial({ color: '#8b9299', metalness: 0.6, roughness: 0.4 })); core.position.set(0, DECK_Y + 1.4, -0.4); tower.add(core);
    const scopeG = mergeGeometries([new THREE.CylinderGeometry(0.07, 0.11, 1.25, 8).translate(0, 0.62, 0), new THREE.CapsuleGeometry(0.16, 0.34, 4, 10).rotateX(Math.PI / 2).translate(0, 1.38, 0.05), new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12).translate(0, 0.03, 0)]);
    const scopes = new THREE.InstancedMesh(scopeG, new THREE.MeshStandardMaterial({ color: '#2f6fb5', metalness: 0.6, roughness: 0.35 }), 5);
    [HERO_A + 0.42, HERO_A - 0.55, 2.6, 3.9, 5.3].forEach((a, i) => { d.position.set(Math.cos(a) * 12.6, DECK_Y, Math.sin(a) * 12.6); d.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), 0); d.updateMatrix(); scopes.setMatrixAt(i, d.matrix); }); scopes.castShadow = true; tower.add(scopes);
  }
  // roof: about twenty artificial trees, 2–3 m, with thin branching trunks
  {
    const NA = 20, d = new THREE.Object3D(), c = new THREE.Color();
    const stemG = mergeGeometries([new THREE.CylinderGeometry(0.07, 0.13, 1, 7).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.035, 0.06, 0.55, 5).translate(0, 0.27, 0).rotateZ(0.7).translate(0, 0.72, 0), new THREE.CylinderGeometry(0.035, 0.06, 0.55, 5).translate(0, 0.27, 0).rotateZ(-0.8).rotateY(1.3).translate(0, 0.62, 0)]);
    const tr = new THREE.InstancedMesh(stemG, new THREE.MeshStandardMaterial({ color: '#7a5638', roughness: 0.9 }), NA), cr = new THREE.InstancedMesh(crownGs[0], leafMat(), NA);
    const hues = [[0.30, 0.6, 0.42], [0.33, 0.55, 0.36], [0.94, 0.7, 0.8], [0.25, 0.6, 0.46], [0.08, 0.8, 0.56], [0.94, 0.65, 0.84]];
    for (let i = 0; i < NA; i++) { const inner = i < 6, ring = inner ? 5.0 : 8.0, n = inner ? 6 : 14; let a = ((inner ? i : i - 6) / n) * Math.PI * 2 + rr(-0.1, 0.1) + (inner ? 0.3 : 0);
      if (!inner && Math.abs(Math.atan2(Math.sin(a - HERO_A), Math.cos(a - HERO_A))) < 0.34) a += 0.46;
      const x = Math.cos(a) * (ring + rr(-0.35, 0.35)), z = Math.sin(a) * (ring + rr(-0.35, 0.35)), hh = rr(1.4, 2.0), cw = rr(0.75, 1.05);
      d.rotation.set(0, rr(0, 6), 0); d.position.set(x, DECK_Y, z); d.scale.set(1, hh, 1); d.updateMatrix(); tr.setMatrixAt(i, d.matrix);
      d.position.set(x, DECK_Y + hh + cw * 0.35, z); d.scale.set(cw, cw * 0.8, cw); d.updateMatrix(); cr.setMatrixAt(i, d.matrix); const hu = hues[(rnd() * hues.length) | 0]; cr.setColorAt(i, c.setHSL(hu[0], hu[1], hu[2])); }
    tr.castShadow = cr.castShadow = true; tower.add(tr, cr);
  }
  out.barkMat = barkMat;
  return out;
}
