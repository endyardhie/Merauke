// Pinggir jalan khas kota: tiang listrik berkabel, plang hijau nama jalan, warung, dan lapak pinang.
import * as THREE from 'three';
import { mergeParts, personParts, vertexMat, B } from './parts.js';
import { rectPoly, canvasTex } from './landmark-kit.js';
import { instanced } from './world.js';
import { powerLines, nameSigns, stalls } from './roadside-plan.js';

const Cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), WOOD = 0x7a5a3c, ZINC = [0.45, 0.5, 0], LAMP = [0.4, 0, 6], LIT = [0.8, 0, 0.55]; // LIT: diterangi lampu warung saat malam
const legs = (x, z, h, color = WOOD, r = 0.035) => [-1, 1].flatMap((s) => [-1, 1].map((q) => ({ geo: Cyl(r, r, h, 5), color, x: s * x, y: h / 2, z: q * z })));
const heap = (n, color, r, w, y, z) => Array.from({ length: n }, (_, i) => ({ geo: new THREE.SphereGeometry(r, 7, 5), color: i % 5 ? color : 0xd8a03a, x: ((i * 0.618) % 1 - 0.5) * w, y: y + r * (0.8 + (i % 3) * 0.7), z: z + ((i * 0.37) % 1 - 0.5) * 0.4 }));
const seller = (o, z) => personParts({ skin: 0x5a3a26, ...o }, 0.3, 0, z);

// Tiga bentuk; depan = -Z, papan nama dipasang terpisah di [y, z, lebar].
const KINDS = [
  { upTo: 0.45, sign: [2.78, -1.62, 2.7], size: [3, 2.4], texts: ['WARUNG MAKAN', 'KIOS MAMA', 'PULSA & KUOTA', 'SEMBAKO MURAH', 'KOPI & GORENGAN'], parts: () => [ // kios papan beratap seng
    { geo: B(3, 2.5, 0.08), color: 0x8fa58c, surf: LIT, y: 1.25, z: 1.15 }, ...[-1, 1].map((s) => ({ geo: B(0.08, 2.5, 2.3), color: 0x8fa58c, surf: [0.8, 0, 0.2], x: s * 1.46, y: 1.25 })), { geo: B(3, 0.95, 0.1), color: 0x6f8a70, y: 0.475, z: -1.1 }, { geo: B(3.1, 0.06, 0.5), color: WOOD, surf: LIT, y: 0.98, z: -1.15 },
    { geo: B(3.7, 0.05, 3.7), color: 0xa9b0b3, surf: ZINC, y: 2.62, z: -0.25, rx: -0.09 }, ...[-1, 1].map((s) => ({ geo: Cyl(0.035, 0.035, 2.5, 5), color: WOOD, x: s * 1.6, y: 1.25, z: -1.85 })), { geo: B(2.9, 0.05, 2.2), color: 0x6b6560, y: 0.03 },
    ...[1.25, 1.65, 2.05].flatMap((y, r) => [{ geo: B(2.8, 0.03, 0.3), color: WOOD, y, z: 0.95 }, ...Array.from({ length: 11 }, (_, i) => ({ geo: B(0.17, 0.2 + (i % 3) * 0.05, 0.16), color: [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xffffff, 0xfb8c00][(i * 5 + r * 2) % 6], surf: LIT, x: -1.25 + i * 0.25, y: y + 0.13, z: 0.92 }))]),
    ...Array.from({ length: 9 }, (_, i) => ({ geo: B(0.09, 0.3, 0.02), color: [0xe53935, 0xfdd835, 0x43a047][i % 3], x: -1.2 + i * 0.3, y: 2.12, z: -1.2 })), { geo: new THREE.SphereGeometry(0.06, 8, 6), color: 0xfff1cf, surf: LAMP, y: 2.3, z: -0.6 }, ...seller({ shirt: 0xd81b60, hat: 'hijab', hatColor: 0x90caf9 }, -0.3)] },
  { upTo: 0.8, sign: [0.62, -0.47, 1.3], size: [1.7, 1.2], texts: ['PINANG SIRIH', 'ES KELAPA MUDA', 'BUAH SEGAR', 'IKAN SEGAR'], parts: () => [ // meja berpayung
    { geo: B(1.5, 0.06, 0.8), color: WOOD, y: 0.82 }, ...legs(0.68, 0.34, 0.82), ...heap(26, 0x5f8f2f, 0.055, 1.3, 0.85, 0), { geo: Cyl(0.025, 0.025, 2.3, 6), color: 0xd0d3d6, y: 1.15, z: 0.2 },
    { geo: new THREE.ConeGeometry(1.35, 0.5, 8, 1), color: 0xe53935, y: 2.45, z: 0.2, faceColor: (i) => (i < 8 && i % 2 ? 0xffffff : i < 16 && i % 2 === 0 ? 0xd32f2f : 0x1e63b5) }, { geo: B(0.5, 0.35, 0.4), color: 0x2f7fbf, x: -1, y: 0.18, z: 0.5 }, ...seller({ shirt: 0xfdd835, pants: 0x1a237e, skirt: true, noken: [0xd32f2f, 0xfbc02d] }, 0.75)] },
  { upTo: 1, sign: [2.14, -1.56, 2.9], size: [3.2, 2.8], texts: ['BAKSO & MIE AYAM', 'IKAN BAKAR', 'SATE RUSA', 'NASI KUNING'], parts: () => [ // tenda terpal
    ...legs(1.5, 1.4, 2.3, 0xb9bec2), { geo: B(3.3, 0.04, 1.65), color: 0x1f6fc2, surf: [0.5, 0, 0], y: 2.42, z: -0.75, rx: -0.2 }, { geo: B(3.3, 0.04, 1.65), color: 0x1f6fc2, surf: [0.5, 0, 0], y: 2.42, z: 0.75, rx: 0.2 }, { geo: B(3.2, 1.5, 0.03), color: 0xe9843a, surf: LIT, y: 1.45, z: 1.42 },
    { geo: B(1.9, 0.05, 0.7), color: 0xc9a26b, surf: LIT, x: -0.4, y: 0.75, z: 0.35 }, ...legs(0.85, 0.28, 0.75, WOOD).map((q) => ({ ...q, x: q.x - 0.4, z: q.z + 0.35 })), ...[-1.1, -0.4, 0.3].flatMap((x) => [{ geo: Cyl(0.15, 0.19, 0.45, 8), color: 0xd32f2f, x, y: 0.23, z: -0.25 }]),
    { geo: B(0.9, 0.85, 0.55), color: 0xf2f2ee, x: 0.95, y: 0.55, z: -0.85 }, { geo: B(0.92, 0.5, 0.5), color: 0x9fc4d6, surf: [0.1, 0.4, 0.8], x: 0.95, y: 1.23, z: -0.85 }, { geo: B(0.96, 0.05, 0.6), color: 0xd32f2f, x: 0.95, y: 1.5, z: -0.85 }, { geo: new THREE.SphereGeometry(0.06, 8, 6), color: 0xfff1cf, surf: LAMP, y: 2.2 }, ...seller({ shirt: 0xffffff, hat: 'cap', hatColor: 0xc62828 }, -0.1)] },
];

// Papan bertulisan digabung jadi satu mesh dengan satu atlas tulisan.
function boards(texts, cols, cw, ch, paint, emissive) {
  const names = [...new Set(texts)], rows = Math.ceil(names.length / cols), at = new Map(names.map((t, i) => [t, i])), pos = [], nor = [], uv = [];
  const tex = canvasTex(cols * cw, rows * ch, (g) => names.forEach((t, i) => { g.save(); g.translate((i % cols) * cw, Math.floor(i / cols) * ch); g.textAlign = 'center'; g.textBaseline = 'middle'; paint(g, t, i); g.restore(); }));
  tex.anisotropy = 8;
  return {
    // Bidang selebar w berpusat di (x, y, z), menghadap (-sin h, -cos h).
    add(text, x, y, z, h, w, out = 0) {
      const i = at.get(text), c = Math.cos(h), s = Math.sin(h), H = w * ch / cw, u0 = (i % cols) / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(i / cols) / rows, v0 = v1 - 1 / rows;
      const P = (a, b) => [x + c * w / 2 * a - s * out, y + b * H / 2, z - s * w / 2 * a - c * out]; // a = +1: kiri pembaca
      for (const [a, b] of [[1, -1], [-1, -1], [-1, 1], [1, -1], [-1, 1], [1, 1]]) { pos.push(...P(a, b)); nor.push(-s, 0, -c); uv.push(a > 0 ? u0 : u1, b < 0 ? v0 : v1); }
    },
    mesh() {
      const g = new THREE.BufferGeometry();
      for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive }));
    },
  };
}

export function buildRoadside(roads, free) {
  const meshes = [];
  // Tiang dan kabel yang melendut.
  const { poles, spans } = powerLines(roads, free), CONC = 0xb4b0a6, place = (o, [x, z, a]) => { o.position.set(x, 0, z); o.rotation.y = a; };
  const pole = [{ geo: Cyl(0.1, 0.17, 9, 7), color: CONC, y: 4.5 }, { geo: B(1.7, 0.1, 0.1), color: 0x6d7175, y: 8.55 }, ...[-0.75, 0, 0.75].map((x) => ({ geo: Cyl(0.045, 0.06, 0.2, 5), color: 0x7c4a2d, surf: [0.2, 0, 0], x, y: x ? 8.7 : 9.08 }))];
  const trafo = [...pole, ...[-0.55, 0.55].map((x) => ({ geo: Cyl(0.26, 0.26, 0.85, 9), color: 0x8f979c, surf: [0.45, 0.3, 0], x, y: 6.9 })), { geo: B(1.7, 0.1, 0.5), color: 0x6d7175, y: 6.42 }];
  meshes.push(...instanced(mergeParts(pole), vertexMat, poles.filter((_, i) => i % 11), place), ...instanced(mergeParts(trafo), vertexMat, poles.filter((_, i) => i % 11 === 0), place));
  const cells = new Map(), wire = new THREE.LineBasicMaterial({ color: 0x17181a, transparent: true, opacity: 0.6 });
  for (const [i, j] of spans) {
    const [ax, az, h1] = poles[i], [bx, bz, h2] = poles[j], k = Math.floor(ax / 400) + ',' + Math.floor(az / 400), out = cells.get(k) || cells.set(k, []).get(k);
    for (const [o, y, sag] of [[-0.75, 8.8, 0.55], [0, 9.18, 0.5], [0.75, 8.8, 0.6], [0.12, 6.1, 0.8]]) {
      const A = [ax + Math.cos(h1) * o, az - Math.sin(h1) * o], C = [bx + Math.cos(h2) * o, bz - Math.sin(h2) * o], at = (t) => [A[0] + (C[0] - A[0]) * t, y - sag * 4 * t * (1 - t), A[1] + (C[1] - A[1]) * t];
      for (let n = 0; n < 6; n++) out.push(...at(n / 6), ...at((n + 1) / 6));
    }
  }
  for (const p of cells.values()) { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeBoundingSphere(); meshes.push(new THREE.LineSegments(g, wire)); }

  // Plang nama jalan.
  const signs = nameSigns(roads, free), plates = boards(signs.map((s) => s.name), 2, 384, 72, (g, t) => { g.fillStyle = '#0a6b3d'; g.fillRect(0, 0, 384, 72); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(5, 5, 374, 62); g.fillStyle = '#fff'; g.font = 'bold 38px sans-serif'; g.fillText(t, 192, 38, 350); }, 0.08);
  for (const s of signs) for (const f of [0, Math.PI]) plates.add(s.name, s.x, 2.75, s.z, s.h + f, 1.7, 0.03);
  meshes.push(plates.mesh(), ...instanced(mergeParts([{ geo: Cyl(0.035, 0.035, 2.95, 6), color: 0xb9bec2, surf: [0.4, 0.6, 0], y: 1.47 }]), vertexMat, signs.map((s) => [s.x, s.z, 0]), place));

  // Warung dan lapak.
  const list = stalls(roads, (x, z) => free(x, z, 3), 11).map((s, i) => { const k = KINDS.find((q) => s.kind <= q.upTo); return { ...s, k, text: k.texts[i % k.texts.length] }; }), polys = [];
  const banners = boards(KINDS.flatMap((k) => k.texts), 2, 512, 96, (g, t, i) => {
    const [a, b] = [['#c62828', '#fff'], ['#fdd835', '#1a1a1a'], ['#1565c0', '#fff'], ['#2e7d32', '#fff'], ['#fff', '#c62828']][i % 5]; g.fillStyle = a; g.fillRect(0, 0, 512, 96); g.fillStyle = b; g.fillRect(0, 86, 512, 10); g.font = '900 56px sans-serif'; g.fillText(t, 256, 46, 480);
  }, 0.12);
  for (const k of KINDS) {
    const mine = list.filter((s) => s.k === k), [y, z, w] = k.sign;
    meshes.push(...instanced(mergeParts(k.parts()), vertexMat, mine.map((s) => [s.x, s.z, s.h]), place));
    for (const s of mine) { banners.add(s.text, s.x + Math.sin(s.h) * z, y, s.z + Math.cos(s.h) * z, s.h, w); polys.push(rectPoly({ position: s, rotation: { y: s.h } }, 0, 0, ...k.size)); }
  }
  meshes.push(banners.mesh());
  return { meshes, polys, stalls: list };
}
