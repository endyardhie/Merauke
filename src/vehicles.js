// Pembuat bodi kendaraan melengkung dari profil samping: lengkung roda, tepi membulat, kaca miring, velg. Depan = -Z.
import * as THREE from 'three';
import { B } from './parts.js';

export const S = { paint: [0.28, 0.25, 0], glass: [0.05, 0.85, 0], rubber: [0.9, 0, 0], trim: [0.6, 0.1, 0], chrome: [0.18, 1, 0], head: [0.08, 0.3, 9], tail: [0.2, 0.1, 5], plate: [0.5, 0, 0] };
const GLASS = 0x2b343b, BLACK = 0x101012, TRIM = 0x26272a, CHROME = 0xd4d7db;

// Haluskan normal antar segitiga yang sudutnya landai, biarkan tepi tajam.
export function crease(geo, minDot = 0.72) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = p.length / 9, face = [], at = new Map();
  const key = (i) => `${Math.round(p[i] * 500)},${Math.round(p[i + 1] * 500)},${Math.round(p[i + 2] * 500)}`;
  for (let f = 0; f < n; f++) {
    const o = f * 9, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1e-9;
    face.push([x / l, y / l, z / l, l]);
    for (let k = 0; k < 3; k++) { const q = key(o + k * 3); if (!at.has(q)) at.set(q, []); at.get(q).push(f); }
  }
  const nor = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const a = face[Math.floor(i / 9)]; let x = 0, y = 0, z = 0;
    for (const f of at.get(key(i))) { const b = face[f]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] >= minDot) { x += b[0] * b[3]; y += b[1] * b[3]; z += b[2] * b[3]; } }
    const l = Math.hypot(x, y, z) || 1; nor.set([x / l, y / l, z / l], i);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

// Titik [z, y, radius sudut] → bentuk bersudut bulat.
function roundShape(pts, r0) {
  const s = new THREE.Shape(), n = pts.length;
  pts.forEach(([x, y, r = r0], i) => {
    const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), k = Math.min(r, la * 0.45, lb * 0.45);
    const go = (px, py) => (i || s.curves.length ? s.lineTo(px, py) : s.moveTo(px, py));
    if (k < 0.004) { go(x, y); return; }
    go(x + (ax - x) / la * k, y + (ay - y) / la * k);
    s.quadraticCurveTo(x, y, x + (bx - x) / lb * k, y + (by - y) / lb * k);
  });
  s.closePath();
  return s;
}
// Ekstrusi profil (z, y) selebar W ke arah x, tepi membulat, lalu diubah bentuknya oleh warp(x, y, z) → x.
function extrude(shape, W, b, warp) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: W - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 3 });
  g.rotateY(-Math.PI / 2); g.translate(W / 2 - b, 0, 0);
  if (warp) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, warp(p.getX(i), p.getY(i), p.getZ(i))); }
  return crease(g);
}
export const rbox = (w, h, d, r = 0.03) => extrude(roundShape([[-d / 2, -h / 2], [-d / 2, h / 2], [d / 2, h / 2], [d / 2, -h / 2]], r), w, Math.min(r, w * 0.4, h * 0.4, d * 0.4));

function arch(zc, r, ra, y0) { // titik lengkung roda, dari belakang ke depan
  const a0 = Math.asin((y0 - r) / ra), out = [];
  for (let i = 0; i <= 10; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 10; out.push([zc + Math.cos(a) * ra, r + Math.sin(a) * ra, 0]); }
  return out;
}

const flatGeo = (tris) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); g.computeVertexNormals(); return g; };

// Bodi + kabin + kaca. sp: {L, W, y0, r, arches:[z,z], nose, hood, cowl, deck, tail, cabin:[4 titik z,y], belt, posts:[z…], bevel}
export function bodyParts(sp, paint) {
  const { L, W, y0, r, arches, cabin } = sp, hl = L / 2, belt = sp.belt, tumble = sp.tumble ?? 0.2;
  const plan = (z) => { const k = Math.max(0, (Math.abs(z) - hl * 0.62) / (hl * 0.38)); return 1 - 0.09 * k * k; };
  const warp = (x, y, z) => x * plan(z) * (1 - tumble * Math.max(0, y - belt));
  const lower = roundShape([[-hl + 0.1, y0, 0.05], [-hl, y0 + 0.16], [-hl + 0.02, sp.nose, 0.12], [-hl + 0.2, sp.hood, 0.14], [sp.cowl[0], sp.cowl[1], 0.1], [hl - 0.08, sp.deck, 0.1], [hl, sp.tail, 0.08], [hl - 0.02, y0 + 0.14], [hl - 0.12, y0, 0.05],
    ...[...arches].reverse().flatMap((z) => arch(z, r, r + 0.075, y0))], 0.06);
  const Wc = W - 0.1, hw = (y, z) => warp(Wc / 2, y, z), out = [
    { geo: extrude(lower, W, 0.07, warp), color: paint, surf: S.paint },
    { geo: extrude(roundShape(cabin, 0.16), Wc, 0.07, warp), color: paint, surf: S.paint },
    { geo: B(W - 0.3, 0.3, L - 0.5), color: 0x060606, surf: S.rubber, y: y0 + 0.22 }, // kolong gelap di balik lengkung roda
  ];
  // Kaca samping: potongan kabin antar pilar, sedikit di luar permukaan.
  const [c0, c1, c2, c3] = cabin, top = Math.min(c1[1], c2[1]) - 0.11, bot = belt + 0.05;
  const zAt = (a, b, y) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), tris = [];
  const cuts = [null, ...sp.posts, null];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const fz = (y) => (cuts[i] === null ? zAt(c0, c1, y) + 0.13 : cuts[i] + 0.035), bz = (y) => (cuts[i + 1] === null ? zAt(c3, c2, y) - 0.13 : cuts[i + 1] - 0.035);
    const q = [[fz(bot), bot], [fz(top), top], [bz(top), top], [bz(bot), bot]].map(([z, y]) => [hw(y, z) + 0.006, y, z]);
    if (q[2][2] - q[1][2] < 0.12 && q[3][2] - q[0][2] < 0.12) continue;
    tris.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    const m = q.map(([x, y, z]) => [-x, y, z]); tris.push(...m[0], ...m[2], ...m[1], ...m[0], ...m[3], ...m[2]);
  }
  // Kaca depan & belakang.
  const screen = (a, b, dir) => {
    const dz = b[0] - a[0], dy = b[1] - a[1], k = (t) => [a[0] + dz * t + dir * 0.014, a[1] + dy * t + 0.008]; // sedikit di luar bodi
    const [z0, y0_] = k(Math.max(0.1, (belt + 0.05 - a[1]) / dy)), [z1, y1] = k(0.88), m = 0.1;
    const q = [[-hw(y0_, z0) + m, y0_, z0], [hw(y0_, z0) - m, y0_, z0], [hw(y1, z1) - m, y1, z1], [-hw(y1, z1) + m, y1, z1]];
    const order = dir > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) tris.push(...q[i]);
  };
  screen(c0, c1, -1); screen(c3, c2, 1);
  out.push({ geo: flatGeo(tris), color: GLASS, surf: S.glass });
  // Garis pintu, gagang, spion.
  const side = (geo, color, y, z, surf, d = 0) => [-1, 1].forEach((s) => out.push({ geo, color, surf, x: s * (warp(W / 2, y, z) + d), y, z }));
  const doorH = belt - y0 - 0.16;
  for (const z of [cabin[0][0] + 0.18, ...sp.posts]) side(B(0.012, doorH, 0.014), 0x0a0a0a, y0 + 0.12 + doorH / 2, z, S.rubber);
  for (const z of sp.posts) side(rbox(0.03, 0.035, 0.17, 0.012), paint, belt - 0.1, z - 0.18, S.paint, 0.012);
  side(rbox(0.2, 0.13, 0.1, 0.04), paint, belt + 0.1, cabin[0][0] + 0.42, S.paint, 0.07);
  if (arches[1]) side(B(0.014, 0.05, arches[1] - arches[0] - 2 * r - 0.22), TRIM, y0 + 0.1, (arches[0] + arches[1]) / 2, S.trim); // lis bawah
  return { parts: out, warp };
}

export function wheelParts(r, w, side, seg = 18) {
  const h = w / 2, rim = r * 0.66, P = (x, y) => new THREE.Vector2(x, y), out = [];
  const tyre = new THREE.LatheGeometry([P(rim, -h), P(r * 0.93, -h), P(r, -h * 0.72), P(r, h * 0.72), P(r * 0.93, h), P(rim, h), P(rim * 0.97, h * 0.4)], seg);
  out.push({ geo: tyre, color: 0x151516, surf: S.rubber, rz: Math.PI / 2 });
  const inn = new THREE.CylinderGeometry(rim, rim, 0.02, seg); out.push({ geo: inn, color: 0x1b1c1e, surf: S.trim, rz: Math.PI / 2, x: side * h * 0.1 });
  out.push({ geo: new THREE.TorusGeometry(rim * 0.96, r * 0.045, seg > 20 ? 5 : 3, seg), color: CHROME, surf: S.chrome, ry: Math.PI / 2, x: side * h * 0.92 });
  out.push({ geo: new THREE.CylinderGeometry(r * 0.15, r * 0.17, 0.05, 10), color: CHROME, surf: S.chrome, rz: Math.PI / 2, x: side * h * 0.8 });
  for (let i = 0; i < 6; i++) { // jari-jari velg
    const a = i / 6 * Math.PI * 2, g = B(0.035, rim * 0.86, r * 0.17); g.translate(0, rim * 0.5, 0); g.rotateX(a);
    out.push({ geo: g, color: CHROME, surf: S.chrome, x: side * h * 0.76 });
  }
  return out;
}
const placed = (parts, x, y, z) => parts.map((p) => ({ ...p, x: (p.x || 0) + x, y: (p.y || 0) + y, z: (p.z || 0) + z }));
export const wheelSet = (r, w, x, zs) => [-1, 1].flatMap((s) => zs.flatMap((z) => placed(wheelParts(r, w, s, 12), s * x, r, z)));

// Lampu, gril, bemper, pelat.
export function faceParts({ L, W, y0 }, o) {
  const f = -L / 2, b = L / 2, out = [
    { geo: rbox(W * 0.52, o.grille[1], 0.05, 0.02), color: BLACK, surf: S.trim, y: o.grille[0], z: f - 0.005 },
    { geo: rbox(W * 0.95, 0.2, 0.2, 0.06), color: o.bumper, surf: o.bumper === TRIM ? S.trim : S.paint, y: y0 + 0.12, z: f + 0.04 },
    { geo: rbox(W * 0.95, 0.2, 0.2, 0.06), color: o.bumper, surf: o.bumper === TRIM ? S.trim : S.paint, y: y0 + 0.14, z: b - 0.04 },
    { geo: B(0.44, 0.13, 0.015), color: 0xe8e8e4, surf: S.plate, y: y0 + 0.16, z: f - 0.07 },
    { geo: B(0.44, 0.13, 0.015), color: 0xe8e8e4, surf: S.plate, y: o.plateY ?? y0 + 0.4, z: b + 0.012 },
  ];
  for (let i = 0; i < 3; i++) out.push({ geo: B(W * 0.5, 0.018, 0.03), color: CHROME, surf: S.chrome, y: o.grille[0] + (i - 1) * o.grille[1] * 0.3, z: f - 0.028 });
  for (const s of [-1, 1]) {
    if (o.lamps !== false) out.push(
      { geo: rbox(0.36, o.head[1], 0.16, 0.05), color: 0xaebac4, surf: S.head, x: s * (W / 2 - 0.3), y: o.head[0], z: f + 0.065, ry: -s * 0.22 },
      { geo: rbox(o.tail[2] ?? 0.24, o.tail[1], 0.1, 0.03), color: 0xa80f12, surf: S.tail, x: s * (W / 2 - 0.2), y: o.tail[0], z: b - 0.035, ry: s * 0.12 });
    out.push({ geo: new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), color: 0xdfe6ea, surf: S.chrome, rx: Math.PI / 2, x: s * (W / 2 - 0.32), y: y0 + 0.13, z: f - 0.06 }); // lampu kabut
  }
  return out;
}
export const TRIM_COLOR = TRIM;

export const PICKUP = { L: 5.25, W: 1.86, y0: 0.42, r: 0.42, arches: [-1.68, 1.55], nose: 0.98, hood: 1.1, cowl: [-1.0, 1.17], deck: 1.12, tail: 1.05, belt: 1.13, posts: [0.0], cabin: [[-1.12, 1.08], [-0.42, 1.76], [0.72, 1.77], [0.98, 1.08]], tumble: 0.16 };
// Bak terbuka: dinding bulat, lantai, dan bibir plastik.
export const bedParts = (paint) => [
  ...[-1, 1].flatMap((s) => [{ geo: rbox(0.1, 0.5, 1.6, 0.035), color: paint, surf: S.paint, x: s * 0.87, y: 1.27, z: 1.8 }, { geo: rbox(0.12, 0.04, 1.6, 0.015), color: TRIM, surf: S.trim, x: s * 0.86, y: 1.53, z: 1.8 }]),
  { geo: rbox(1.72, 0.5, 0.09, 0.035), color: paint, surf: S.paint, y: 1.27, z: 2.56 },
  { geo: rbox(1.72, 0.04, 0.12, 0.015), color: TRIM, surf: S.trim, y: 1.53, z: 2.56 },
  { geo: B(1.64, 0.03, 1.5), color: TRIM, surf: S.trim, y: 1.13, z: 1.78 },
];
