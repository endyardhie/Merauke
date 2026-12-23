// Bahan bangunan model low-poly: gabung banyak bentuk berwarna jadi satu geometri (1 draw call),
// plus sosok manusia tanpa wajah yang dipakai pejalan kaki, penumpang, dan pengendara.
import * as THREE from 'three';

// parts: [{geo, color, x, y, z, rx, ry, rz, sx, sy, sz, faceColor(i) → hex, surf}]
// surf = [kekasaran, kelogaman, pancar saat malam]; dipakai surfMaterial.
export function mergeParts(parts) {
  const pos = [], nor = [], col = [], srf = [], c = new THREE.Color();
  for (const { geo, color = 0xffffff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, faceColor, surf = [0.85, 0, 0] } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      if (i % 9 === 0) c.set(faceColor ? faceColor(i / 9) : color);
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); srf.push(surf[0], surf[1], surf[2]);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('surf', new THREE.Float32BufferAttribute(srf, 3));
  out.computeBoundingSphere();
  return out;
}

// Satu material untuk cat, kaca, karet, dan krom: sifatnya dibaca per verteks dari atribut `surf`.
export const nightUniform = { value: 0 };
export function surfMaterial(Type = THREE.MeshStandardMaterial, opts = {}) {
  const m = new Type({ vertexColors: true, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = nightUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; uniform float uNight;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vSurf.z * uNight;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= step(vSurf.x, 0.4);\n#endif');
  };
  m.customProgramCacheKey = () => 'surf';
  return m;
}
export const vertexMat = surfMaterial();
const caps = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];

const SKIN = [0x5a3a26, 0x6b4630, 0x7d5236, 0x8d6244, 0x4a2f1f];
const SHIRT = [0x1e88e5, 0xe53935, 0x43a047, 0xfdd835, 0x8e24aa, 0xfb8c00, 0x00897b, 0xffffff, 0x3949ab, 0xd81b60];
const PANTS = [0x37474f, 0x263238, 0x5d4037, 0x1a237e, 0x424242];
const NOKEN = [[0xd32f2f, 0xfbc02d], [0x388e3c, 0xffeb3b], [0x7b1fa2, 0xff7043], [0x1565c0, 0xffffff]];

// Bagian sosok berdiri (tinggi ±1,75 m), menghadap -Z. Kepala bulat polos: tanpa mata, hidung, mulut.
export function personParts(o = {}, ox = 0, oy = 0, oz = 0) {
  const skin = o.skin ?? SKIN[0], shirt = o.shirt ?? SHIRT[0], pants = o.pants ?? PANTS[0];
  const P = (geo, color, x, y, z, extra = {}) => ({ geo, color, x: x + ox, y: y + oy, z: z + oz, ...extra });
  const parts = [];
  if (o.skirt) parts.push(P(new THREE.CylinderGeometry(0.2, 0.32, 0.8, 8), pants, 0, 0.42, 0));
  else for (const s of [-1, 1]) parts.push(P(caps(0.085, 0.7), pants, s * 0.1, 0.43, 0));
  parts.push(P(caps(0.2, 0.3), shirt, 0, 1.15, 0, { sx: 1.08, sz: 0.66 })); // badan
  for (const s of [-1, 1]) parts.push(P(caps(0.055, 0.48), shirt, s * 0.26, 1.13, 0, { rz: s * 0.1 })); // lengan
  for (const s of [-1, 1]) parts.push(P(new THREE.SphereGeometry(0.055, 6, 5), skin, s * 0.29, 0.81, 0));      // tangan
  parts.push(P(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 7), skin, 0, 1.49, 0)); // leher
  parts.push(P(new THREE.SphereGeometry(0.125, 12, 10), skin, 0, 1.65, 0, { sy: 1.15 })); // kepala polos
  if (!o.hat) parts.push(P(new THREE.SphereGeometry(0.137, 12, 6, 0, 6.2832, 0, 1.5), 0x17110d, 0, 1.67, 0.018, { sy: 1.12, rx: 0.3 })); // rambut
  if (o.hat === 'cap') parts.push(P(new THREE.CylinderGeometry(0.155, 0.155, 0.08, 10), o.hatColor ?? 0x212121, 0, 1.77, 0), P(B(0.2, 0.03, 0.14), o.hatColor ?? 0x212121, 0, 1.74, -0.17));
  if (o.hat === 'hijab') parts.push(P(new THREE.SphereGeometry(0.175, 10, 8), o.hatColor ?? 0xf8bbd0, 0, 1.66, 0.02, { sy: 1.1 }), P(new THREE.CylinderGeometry(0.2, 0.26, 0.2, 10), o.hatColor ?? 0xf8bbd0, 0, 1.47, 0));
  if (o.noken) { // tas noken rajutan khas Papua, berselempang di sisi badan
    const [a, b] = o.noken;
    parts.push(P(B(0.06, 0.34, 0.3), a, 0.3, 0.92, 0.05, { faceColor: (i) => (i % 4 < 2 ? a : b) }), P(B(0.03, 0.75, 0.03), a, 0.05, 1.3, 0.14, { rz: 0.55 }));
  }
  return parts;
}

export function randomPersonOpts(r = Math.random) {
  const woman = r() < 0.45;
  return {
    woman, skin: pick(SKIN, r), shirt: pick(SHIRT, r), pants: pick(PANTS, r),
    skirt: woman && r() < 0.6, hat: woman ? (r() < 0.35 ? 'hijab' : null) : (r() < 0.3 ? 'cap' : null),
    hatColor: pick([0xf8bbd0, 0xffffff, 0x212121, 0x90caf9, 0xa5d6a7, 0xc62828], r),
    noken: r() < 0.3 ? pick(NOKEN, r) : null,
  };
}

// Payung di tangan kanan; kubahnya dibuat dua sisi (sx -1 = sisi dalam).
const umbrella = (a, b) => [
  { geo: new THREE.CylinderGeometry(0.012, 0.012, 1.25, 5), color: 0x3a3a3a, x: 0.2, y: 1.45, z: -0.12 },
  ...[1, -1].map((sx) => ({ geo: new THREE.SphereGeometry(0.72, 8, 3, 0, 6.2832, 0, 0.95), color: a, surf: [0.5, 0, 0], sx, sy: 0.8, x: 0.2, y: 1.52, z: -0.12, faceColor: (i) => ((i < 8 ? i : ((i - 8) >> 1) % 8) % 2 ? a : b) })),
];
// Sosok jadi (satu mesh), variasi acak. Geometri disimpan ulang supaya tidak menumpuk di memori.
const personCache = [];
export function personMesh() {
  if (personCache.length < 24) { const o = randomPersonOpts(), g = mergeParts(personParts(o)); g.userData.woman = o.woman; if (personCache.length % 4) g.userData.rainy = mergeParts([...personParts(o), ...umbrella(pick(SHIRT), pick(SHIRT))]); personCache.push(g); }
  const m = new THREE.Mesh(pick(personCache), vertexMat);
  m.castShadow = true;
  return m;
}
