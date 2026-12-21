// Bahan bangunan model low-poly: gabung banyak bentuk berwarna jadi satu geometri (1 draw call),
// plus sosok manusia tanpa wajah yang dipakai pejalan kaki, penumpang, dan pengendara.
import * as THREE from 'three';

// parts: [{geo, color, x, y, z, rx, ry, rz, sx, sy, sz, faceColor(i) → hex}]
export function mergeParts(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const { geo, color = 0xffffff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, faceColor } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      if (i % 9 === 0) c.set(faceColor ? faceColor(i / 9) : color);
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

export const vertexMat = new THREE.MeshLambertMaterial({ vertexColors: true });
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
  else for (const s of [-1, 1]) parts.push(P(B(0.15, 0.84, 0.17), pants, s * 0.1, 0.42, 0));
  parts.push(P(B(0.44, 0.62, 0.25), shirt, 0, 1.15, 0));                 // badan
  for (const s of [-1, 1]) parts.push(P(B(0.11, 0.58, 0.13), shirt, s * 0.28, 1.15, 0, { rz: s * 0.08 })); // lengan
  for (const s of [-1, 1]) parts.push(P(B(0.09, 0.12, 0.1), skin, s * 0.3, 0.8, 0));      // tangan
  parts.push(P(B(0.12, 0.1, 0.12), skin, 0, 1.5, 0));                    // leher
  parts.push(P(new THREE.SphereGeometry(0.15, 10, 8), skin, 0, 1.66, 0)); // kepala polos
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
    skin: pick(SKIN, r), shirt: pick(SHIRT, r), pants: pick(PANTS, r),
    skirt: woman && r() < 0.6, hat: woman ? (r() < 0.35 ? 'hijab' : null) : (r() < 0.3 ? 'cap' : null),
    hatColor: pick([0xf8bbd0, 0xffffff, 0x212121, 0x90caf9, 0xa5d6a7, 0xc62828], r),
    noken: r() < 0.3 ? pick(NOKEN, r) : null,
  };
}

// Sosok jadi (satu mesh), variasi acak. Geometri disimpan ulang supaya tidak menumpuk di memori.
const personCache = [];
export function personMesh() {
  if (personCache.length < 24) personCache.push(mergeParts(personParts(randomPersonOpts())));
  const m = new THREE.Mesh(pick(personCache), vertexMat);
  m.castShadow = true;
  return m;
}
