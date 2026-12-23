// Pohon berdaun (kartu daun + batang bercabang), kelapa, dan rumput. Detail penuh hanya di dekat mobil.
import * as THREE from 'three';
import { mulberry32, Grid } from './geometry.js';
import { leafTex } from './surface.js';

const NEAR = 85, REFRESH = 8, TUFT_R = 42, CHUNK = 7;

// Kumpulan segitiga berwarna dengan uv ke atlas daun (kiri: daun, kanan atas: kulit kayu, kanan bawah: polos).
function builder(seed) {
  const pos = [], nor = [], col = [], uv = [], r = mulberry32(seed), c = new THREE.Color();
  const push = (P, N, C, T) => { pos.push(...P); nor.push(...N); col.push(...C); uv.push(...T); };
  return {
    r,
    // kartu daun: persegi acak di sekitar p; normal menjauhi pusat tajuk agar cahaya terasa membulat
    card(p, center, size, hex, shade) {
      const a = r() * 6.283, tilt = (r() - 0.5) * 2.4, u = [Math.cos(a), 0, Math.sin(a)], v = [-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)];
      const n = [p[0] - center[0], (p[1] - center[1]) * 1.2 + 0.5, p[2] - center[2]], l = Math.hypot(...n) || 1, N = n.map((x) => x / l), s = size * (0.75 + r() * 0.5) / 2;
      c.set(hex).multiplyScalar(shade); const C = [c.r, c.g, c.b], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) push([0, 1, 2].map((k) => p[k] + (u[k] * q[i][0] + v[k] * q[i][1]) * s), N, C, [(q[i][0] + 1) / 4 * 0.98 + 0.004, (q[i][1] + 1) / 2]);
    },
    // batang/cabang mengecil dari a ke b
    limb(a, b, ra, rb, hex, seg = 7) {
      const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length(); D.normalize();
      const X = new THREE.Vector3(1, 0, 0.01).cross(D).normalize(), Z = D.clone().cross(X); c.set(hex); const C = [c.r, c.g, c.b];
      const pt = (i, t, rad) => { const g = i / seg * 6.283, n = X.clone().multiplyScalar(Math.cos(g)).addScaledVector(Z, Math.sin(g)); return [A.clone().addScaledVector(D, t * len).addScaledVector(n, rad).toArray(), n.toArray(), [0.53 + i / seg * 0.44, 0.52 + t * 0.46]]; };
      for (let i = 0; i < seg; i++) { const q = [pt(i, 0, ra), pt(i, 1, rb), pt(i + 1, 1, rb), pt(i + 1, 0, ra)]; for (const k of [0, 1, 2, 0, 2, 3]) push(q[k][0], q[k][1], C, q[k][2]); }
    },
    tri(a, b, d, n, hex, shade = 1) { c.set(hex).multiplyScalar(shade); for (const p of [a, b, d]) push(p, n, [c.r, c.g, c.b], [0.75, 0.2]); },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return g;
    },
  };
}

// sp: {h tinggi pusat tajuk, rx, ry, trunk, pal: [[peluang, warna]…]}
function treeGeo(sp, seed, cards, size, near) {
  const b = builder(seed), C = [0, sp.h, 0], bark = 0x6e5a45;
  const color = () => { let k = b.r(); for (const [p, hex] of sp.pal) if ((k -= p) <= 0) return hex; return sp.pal[0][1]; };
  if (sp.trunk) {
    const fork = sp.h - sp.ry * 0.7;
    b.limb([0, -0.1, 0], [0.08, fork, 0.05], sp.trunk * 1.25, sp.trunk * 0.75, bark, near ? 9 : 4);
    if (near) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + b.r(), k = 0.45 + b.r() * 0.3; b.limb([0.08, fork - 0.15, 0.05], [Math.cos(a) * sp.rx * k, sp.h + (b.r() - 0.2) * sp.ry * 0.6, Math.sin(a) * sp.rx * k], sp.trunk * 0.5, 0.03, bark, 5); }
  }
  for (let i = 0; i < cards; i++) { // sebar merata di bola (spiral emas), sebagian besar di kulit tajuk
    const y = 1 - (i + 0.5) / cards * 1.75, ring = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + b.r() * 0.6, d = 0.62 + b.r() * 0.34;
    const lump = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(y * 7 + seed); // tajuk tidak bulat sempurna
    const p = [Math.cos(a) * ring * sp.rx * d * lump, sp.h + y * sp.ry * d * lump, Math.sin(a) * ring * sp.rx * d * lump];
    b.card(p, C, size, color(), (0.42 + 0.58 * Math.min(1, (y + 1) / 1.5)) * (0.8 + b.r() * 0.3) * (d < 0.72 ? 0.75 : 1)); // bawah & dalam lebih gelap
  }
  return b.geo();
}

function pineGeo(seed, near) { // cemara laut: ramping dan berlapis
  const b = builder(seed); b.limb([0, -0.1, 0], [0, 6.6, 0], 0.17, 0.03, 0x5d4c3c, near ? 7 : 4);
  const n = near ? 70 : 14;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 1.3 + t * 5.4, rad = (1 - t) * 1.5 * (0.6 + b.r() * 0.4), a = i * 2.4; b.card([Math.cos(a) * rad, y, Math.sin(a) * rad], [0, y - 0.6, 0], near ? 1.05 : 2.2, i % 3 ? 0x3c5a3a : 0x2f4a30, 0.65 + t * 0.4); }
  return b.geo();
}

function palmGeo(seed, near) { // kelapa: batang melengkung, pelepah dengan anak daun, buah
  const b = builder(seed), H = 7.2, N = near ? 7 : 3, at = (t) => [0.9 * t * t, H * t, 0.25 * t];
  for (let i = 0; i < N; i++) b.limb(at(i / N), at((i + 1) / N), 0.24 - i / N * 0.1, 0.24 - (i + 1) / N * 0.1, 0x8d8271, near ? 8 : 4);
  const top = at(1), fronds = near ? 15 : 9, seg = near ? 13 : 4;
  for (let f = 0; f < fronds; f++) {
    const a = f * 2.4, up = 0.75 - (f / fronds) * 1.0, L = 3.3 + b.r() * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const rib = (t) => [top[0] + ca * L * t, top[1] + L * (up * t - 0.95 * t * t), top[2] + sa * L * t], green = b.r() < 0.12 ? 0x9a8a3c : (f % 2 ? 0x5a8432 : 0x47702a);
    for (let i = 0; i < seg; i++) {
      const t0 = (i + 0.4) / seg, t1 = (i + 1.25) / seg, p = rib(t0), q = rib(Math.min(1, t1)), w = 0.72 * Math.sin(Math.min(1, t0 * 1.1 + 0.12) * 3) + 0.08;
      for (const s of [-1, 1]) b.tri(p, q, [q[0] - sa * w * s + ca * 0.2, q[1] - w * 0.42, q[2] + ca * w * s + sa * 0.2], [ca * 0.2, 0.95, sa * 0.2], green, 0.75 + t0 * 0.35);
    }
  }
  if (near) for (let i = 0; i < 6; i++) { const a = i * 1.05; b.limb([top[0] + Math.cos(a) * 0.24, top[1] - 0.42, top[2] + Math.sin(a) * 0.24], [top[0] + Math.cos(a) * 0.27, top[1] - 0.12, top[2] + Math.sin(a) * 0.27], 0.13, 0.09, 0x7f8a35, 6); }
  return b.geo();
}

const G = [[0.45, 0x5f8038], [0.35, 0x4c6b2c], [0.2, 0x7a9443]];
const SPECIES = [
  { w: 28, h: 4.7, rx: 2.9, ry: 2.0, trunk: 0.24, pal: G },                                                                      // rindang
  { w: 12, h: 4.8, rx: 3.5, ry: 1.25, trunk: 0.26, pal: [[0.4, 0xc8321f], [0.15, 0xe0532c], [0.45, 0x5c7f36]] },                    // flamboyan
  { w: 16, h: 4.1, rx: 2.5, ry: 2.2, trunk: 0.25, pal: [[0.6, 0x3d5d28], [0.32, 0x4f7030], [0.08, 0xd9a03a]] },                      // mangga
  { w: 7, h: 4.7, rx: 2.2, ry: 1.9, trunk: 0.18, pal: [[0.6, 0xe9c22e], [0.4, 0x6f8a3a]] },                                         // tabebuya
  { w: 11, h: 1.15, rx: 1.5, ry: 1.05, trunk: 0, pal: [[0.45, 0xcf3f86], [0.55, 0x557a37]] },                                      // bugenvil
  { w: 10, make: pineGeo },
  { w: 16, make: palmGeo },
];

export function createVegetation(root, sc, { quality = 1, blocked = () => false } = {}) {
  const uCar = { value: new THREE.Vector2(1e6, 1e6) }, uTime = { value: 0 };
  const map = leafTex();
  const leafMat = (far) => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map, alphaTest: far ? 0.3 : 0.42, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCar = uCar; sh.uniforms.uTime = uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uCar; uniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 iPos = instanceMatrix[3].xz;
          ${far ? `if (distance(iPos, uCar) < ${NEAR.toFixed(1)}) transformed *= 0.0; // digantikan versi detail` : ''}
          float sway = 0.012 * transformed.y * transformed.y * 0.35;
          transformed.xz += sway * vec2(sin(uTime * 1.3 + iPos.x + transformed.y), cos(uTime * 1.1 + iPos.y + transformed.x));`);
      // normal daun tidak dibalik di sisi belakang: tajuk tetap terang merata
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    m.customProgramCacheKey = () => 'leaf' + far;
    return m;
  };
  const nearMat = leafMat(false), farMat = leafMat(true);
  const cardsN = Math.round(130 * (0.6 + 0.4 * quality));
  const kinds = SPECIES.map((s, i) => ({
    w: s.w, list: [], grid: new Grid(60),
    near: s.make ? s.make(i + 3, true) : treeGeo(s, i + 3, s.trunk ? cardsN : 60, s.trunk ? 1.25 : 0.8, true),
    far: s.make ? s.make(i + 3, false) : treeGeo(s, i + 3, 20, s.rx * 0.95, false),
  }));
  const rnd = mulberry32(77), total = kinds.reduce((t, k) => t + k.w, 0);
  const addTo = (k, t) => { k.list.push(t); k.grid.add(t, t[0], t[1], t[0], t[1]); };
  for (const t of sc.trees) { let r = rnd() * total, k = 0; while ((r -= kinds[k].w) > 0) k++; addTo(kinds[k], t); }
  for (const t of sc.palms) addTo(kinds[kinds.length - 1], t);

  const o = new THREE.Object3D(), put = (m, i, [x, z, s]) => { o.position.set(x, 0, z); o.scale.set(s, s * (0.9 + (Math.abs(x * 7.7) % 1) * 0.25), s); o.rotation.set(0, x * 13.1 % 6.28, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  for (const k of kinds) {
    const cells = new Map();
    for (const t of k.list) { const q = Math.floor(t[0] / 700) + ',' + Math.floor(t[1] / 700); if (!cells.has(q)) cells.set(q, []); cells.get(q).push(t); }
    for (const list of cells.values()) { const m = new THREE.InstancedMesh(k.far, farMat, list.length); list.forEach((t, i) => put(m, i, t)); m.computeBoundingSphere(); root.add(m); }
    k.mesh = new THREE.InstancedMesh(k.near, nearMat, 160); k.mesh.count = 0; k.mesh.frustumCulled = false; k.mesh.castShadow = true; k.mesh.receiveShadow = true; root.add(k.mesh);
  }

  // Rumput: rumpun helai 3D per petak di sekitar mobil, tidak tumbuh di jalan, bangunan, atau air.
  const blade = builder(9);
  for (let i = 0; i < 9; i++) {
    const a = blade.r() * 6.283, d = blade.r() * 0.22, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.1 + blade.r() * 0.17, lean = 0.06 + blade.r() * 0.08, w = 0.014, g = blade.r() * 6.283;
    blade.tri([x - Math.cos(g) * w, 0, z - Math.sin(g) * w], [x + Math.cos(g) * w, 0, z + Math.sin(g) * w], [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean], [0, 1, 0], i % 4 ? 0x6f8a3a : 0xa39d58, 1);
  }
  const tuftGeo = blade.geo(), tc = tuftGeo.attributes.color; tuftGeo.deleteAttribute('uv');
  for (let i = 0; i < tc.count; i++) { const k = i % 3 === 2 ? 1.35 : 0.85; tc.setXYZ(i, tc.getX(i) * k, tc.getY(i) * k, tc.getZ(i) * k); }
  const MAXT = Math.round(5200 * quality), tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), MAXT);
  tufts.count = 0; tufts.frustumCulled = false; tufts.receiveShadow = true; root.add(tufts);
  const chunks = new Map(), perChunk = Math.round(42 * quality);
  const chunk = (cx, cz) => {
    const key = cx + ',' + cz; let list = chunks.get(key);
    if (!list) {
      list = []; const r = mulberry32(cx * 7919 + cz * 104729);
      if (!blocked((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK)) for (let i = 0; i < perChunk; i++) { const x = (cx + r()) * CHUNK, z = (cz + r()) * CHUNK; if (sc.free(x, z, 0)) list.push([x, z, 0.7 + r() * 0.9]); }
      if (chunks.size > 900) chunks.clear();
      chunks.set(key, list);
    }
    return list;
  };
  const refresh = (x, z) => {
    uCar.value.set(x, z);
    for (const k of kinds) {
      let n = 0;
      for (const t of k.grid.near(x, z, NEAR)) if (n < 160 && Math.hypot(t[0] - x, t[1] - z) < NEAR) put(k.mesh, n++, t);
      k.mesh.count = n; k.mesh.instanceMatrix.needsUpdate = true;
    }
    let n = 0; const R = Math.ceil(TUFT_R / CHUNK), cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      if (Math.hypot(i, j) > R) continue;
      for (const t of chunk(cx + i, cz + j)) { if (n >= MAXT) break; put(tufts, n++, t); }
    }
    tufts.count = n; tufts.instanceMatrix.needsUpdate = true;
  };
  return { update(dt, x, z) { uTime.value += dt; if (Math.hypot(x - uCar.value.x, z - uCar.value.y) > REFRESH) refresh(x, z); } };
}
