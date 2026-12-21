// Lalu lintas sederhana: mobil & motor mengikuti graf jalan di lajur kiri.
import * as THREE from 'three';
import { lanePoint } from './lane.js';
import { mergeParts, vertexMat, B, pick, personParts, randomPersonOpts } from './parts.js';
export { mergeParts };

// Model kendaraan low-poly (satu geometri berwarna per jenis). Depan = -Z.
const GLASS = 0x1b2631, BLACK = 0x1c1c1e, TRIM = 0x3a3b3f, CHROME = 0xbfc3c8, HEAD = 0xfff6d8, TAIL = 0xb71c1c;
const wheelGeo = (r, w) => new THREE.CylinderGeometry(r, r, w, 12);
const wheels = (r, w, xs, zs) => xs.flatMap((x) => zs.flatMap((z) => [
  { geo: wheelGeo(r, w), color: BLACK, x, y: r, z, rz: Math.PI / 2 },
  { geo: wheelGeo(r * 0.55, w + 0.02), color: CHROME, x, y: r, z, rz: Math.PI / 2 },
]));
const lights = (W, L, y) => [-1, 1].flatMap((s) => [
  { geo: B(0.34, 0.14, 0.05), color: HEAD, x: s * (W / 2 - 0.25), y, z: -L / 2 - 0.01 },
  { geo: B(0.3, 0.14, 0.05), color: TAIL, x: s * (W / 2 - 0.22), y: y + 0.05, z: L / 2 + 0.01 },
]);
const mirrors = (W, y, z) => [-1, 1].map((s) => ({ geo: B(0.18, 0.12, 0.08), color: BLACK, x: s * (W / 2 + 0.08), y, z }));

// Sedan / MPV / SUV: bodi + kabin kaca + atap + bemper + lampu + roda.
function carGeo({ paint, L = 4.4, W = 1.74, bodyH = 0.55, cabinH = 0.55, cabinLen = 2.2, cabinZ = 0.15, lift = 0.32, r = 0.33 }) {
  const y0 = lift + bodyH / 2, y1 = lift + bodyH;
  return mergeParts([
    { geo: B(W, bodyH, L), color: paint, y: y0 },
    { geo: B(W - 0.14, cabinH, cabinLen), color: GLASS, y: y1 + cabinH / 2, z: cabinZ },
    { geo: B(W - 0.2, 0.08, cabinLen - 0.2), color: paint, y: y1 + cabinH + 0.04, z: cabinZ },
    ...[-1, 1].map((s) => ({ geo: B(0.05, cabinH, 0.1), color: paint, x: s * (W / 2 - 0.08), y: y1 + cabinH / 2, z: cabinZ })), // pilar B
    { geo: B(W + 0.04, 0.2, 0.18), color: TRIM, y: lift + 0.12, z: -L / 2 },
    { geo: B(W + 0.04, 0.2, 0.18), color: TRIM, y: lift + 0.12, z: L / 2 },
    { geo: B(W * 0.55, 0.16, 0.04), color: BLACK, y: y0 + 0.05, z: -L / 2 - 0.02 },        // gril
    { geo: B(0.5, 0.12, 0.02), color: 0xf5f5f5, y: lift + 0.22, z: L / 2 + 0.1 },          // pelat nomor
    ...lights(W, L, y0 + 0.08), ...mirrors(W, y1 + 0.15, cabinZ - cabinLen / 2 + 0.2),
    ...wheels(r, 0.24, [-W / 2 + 0.12, W / 2 - 0.12], [-L / 2 + 0.85, L / 2 - 0.85]),
  ]);
}

function pickupGeo(paint) {
  const L = 5.2, W = 1.82;
  return mergeParts([
    { geo: B(W, 0.5, L), color: paint, y: 0.83 },
    { geo: B(W - 0.16, 0.5, 2.0), color: GLASS, y: 1.33, z: -0.05 },
    { geo: B(W - 0.22, 0.08, 1.9), color: paint, y: 1.62, z: -0.05 },
    ...[-1, 1].map((s) => ({ geo: B(0.08, 0.4, 1.45), color: paint, x: s * 0.87, y: 1.28, z: 1.8 })),
    { geo: B(W, 0.4, 0.08), color: paint, y: 1.28, z: 2.56 },
    { geo: B(1.64, 0.04, 1.4), color: TRIM, y: 1.08, z: 1.8 },
    { geo: B(1.3, 0.3, 0.05), color: BLACK, y: 0.9, z: -2.62 },
    { geo: B(W + 0.06, 0.2, 0.2), color: TRIM, y: 0.55, z: -2.62 },
    { geo: B(W + 0.06, 0.18, 0.2), color: CHROME, y: 0.55, z: 2.66 },
    ...[-1, 1].flatMap((s) => [-1.6, 1.55].map((z) => ({ geo: B(0.12, 0.12, 1.0), color: BLACK, x: s * 0.96, y: 0.92, z }))),
    ...lights(W, 5.24, 0.98), ...mirrors(W, 1.3, -0.95),
    ...wheels(0.42, 0.3, [-0.86, 0.86], [-1.6, 1.55]),
  ]);
}

// Angkot / minibus: kotak tinggi, kaca keliling, garis warna.
function vanGeo(paint, stripe) {
  const L = 4.4, W = 1.72;
  return mergeParts([
    { geo: B(W, 0.9, L), color: paint, y: 0.8 },
    { geo: B(W - 0.06, 0.6, L - 0.9), color: GLASS, y: 1.55, z: 0.35 },
    { geo: B(W - 0.1, 0.5, 0.9), color: GLASS, y: 1.5, z: -1.6, rx: -0.35 },
    { geo: B(W, 0.12, L - 0.5), color: paint, y: 1.91, z: 0.2 },
    { geo: B(W + 0.02, 0.14, L + 0.02), color: stripe, y: 0.95 },
    { geo: B(W + 0.04, 0.2, 0.18), color: TRIM, y: 0.38, z: -L / 2 },
    { geo: B(W + 0.04, 0.2, 0.18), color: TRIM, y: 0.38, z: L / 2 },
    ...lights(W, L, 0.8), ...mirrors(W, 1.45, -1.7),
    ...wheels(0.33, 0.22, [-0.74, 0.74], [-1.35, 1.35]),
  ]);
}

// Truk engkel boks.
function truckGeo(cab, box) {
  return mergeParts([
    { geo: B(2.0, 1.4, 1.7), color: cab, y: 1.45, z: -2.35 },
    { geo: B(1.9, 0.6, 0.06), color: GLASS, y: 1.75, z: -3.21 },
    { geo: B(2.2, 2.3, 4.5), color: box, y: 2.1, z: 0.9 },
    { geo: B(2.0, 0.3, 6.6), color: TRIM, y: 0.65, z: -0.1 },
    { geo: B(2.06, 0.25, 0.2), color: TRIM, y: 0.75, z: -3.25 },
    ...lights(2.0, 6.5, 1.0), ...mirrors(2.0, 1.8, -2.9),
    ...wheels(0.45, 0.3, [-0.85, 0.85], [-2.4, 1.6, 2.5]),
  ]);
}

// Motor + pengendara berhelm (kepala polos tanpa wajah).
function motorGeo(paint, rider, helmet) {
  return mergeParts([
    ...[-0.68, 0.62].map((z) => ({ geo: wheelGeo(0.3, 0.1), color: BLACK, y: 0.3, z, rz: Math.PI / 2 })),
    { geo: B(0.3, 0.32, 1.1), color: paint, y: 0.62, z: -0.02 },
    { geo: B(0.28, 0.14, 0.62), color: BLACK, y: 0.84, z: 0.18 },
    { geo: B(0.22, 0.5, 0.12), color: paint, y: 0.75, z: -0.58, rx: 0.3 },
    { geo: B(0.62, 0.04, 0.04), color: BLACK, y: 1.05, z: -0.5 },
    { geo: B(0.12, 0.1, 0.06), color: HEAD, y: 0.92, z: -0.68 },
    ...personParts({ ...rider, hat: null, skirt: false, noken: null }, 0, 0.02, 0.12).filter((_, i) => i > 1), // badan tanpa 2 kaki berdiri
    ...[-1, 1].map((s) => ({ geo: B(0.14, 0.14, 0.52), color: rider.pants, x: s * 0.13, y: 0.88, z: -0.05 })), // paha
    { geo: new THREE.SphereGeometry(0.19, 10, 8), color: helmet, y: 1.71, z: 0.12 },
  ]);
}

// Sepeda + pengendara.
function bicycleGeo(frame, rider) {
  return mergeParts([
    ...[-0.55, 0.55].map((z) => ({ geo: new THREE.TorusGeometry(0.33, 0.035, 5, 14), color: BLACK, y: 0.35, z, ry: Math.PI / 2 })),
    { geo: B(0.05, 0.05, 1.0), color: frame, y: 0.62, z: 0, rx: 0.1 },
    { geo: B(0.05, 0.5, 0.05), color: frame, y: 0.6, z: 0.18 },
    { geo: B(0.05, 0.55, 0.05), color: frame, y: 0.62, z: -0.5, rx: 0.25 },
    { geo: B(0.5, 0.04, 0.04), color: BLACK, y: 0.92, z: -0.55 },
    { geo: B(0.16, 0.06, 0.24), color: BLACK, y: 0.88, z: 0.18 },
    ...personParts({ ...rider, skirt: false }, 0, 0.05, 0.12).filter((_, i) => i > 1),
    ...[-1, 1].map((s) => ({ geo: B(0.13, 0.6, 0.14), color: rider.pants, x: s * 0.1, y: 0.62, z: 0.05, rx: s * 0.3 })),
  ]);
}

const BIG = /^(trunk|primary|secondary|tertiary)/;
const PAINT = [0xf5f5f5, 0x263238, 0x1565c0, 0xc62828, 0x9e9e9e, 0x2e7d32, 0x6d4c41, 0xb0bec5, 0x37474f, 0xffffff];
// jenis: bentuk, kecepatan jelajah (m/s), jari-jari tabrakan, geser lajur dari tepi
const KINDS = [
  { n: 14, r: 1.8, cruise: [8, 12], make: (i) => carGeo({ paint: PAINT[i % PAINT.length] }) },                                               // sedan
  { n: 12, r: 1.8, cruise: [8, 11], make: (i) => carGeo({ paint: PAINT[(i + 3) % PAINT.length], L: 4.5, bodyH: 0.62, cabinH: 0.62, cabinLen: 2.9, cabinZ: 0.35 }) }, // MPV
  { n: 6, r: 2.2, cruise: [8, 12], make: (i) => pickupGeo(PAINT[(i + 5) % PAINT.length]) },
  { n: 7, r: 1.9, cruise: [7, 10], make: (i) => vanGeo(pick([0x29b6f6, 0xfdd835, 0x66bb6a]), 0xffffff) },                                 // angkot
  { n: 4, r: 2.8, cruise: [6, 9], make: () => truckGeo(pick([0xf9a825, 0x1565c0, 0xc62828]), 0xeceff1) },
  { n: 22, r: 1.0, cruise: [9, 13], bike: true, make: () => motorGeo(pick([0xe53935, 0x1e88e5, 0x212121, 0xfdd835, 0xffffff]), randomPersonOpts(), pick([0xffffff, 0x212121, 0xe53935, 0x1e88e5, 0xfdd835])) },
  { n: 7, r: 0.8, cruise: [4, 5.5], bike: true, edge: true, make: () => bicycleGeo(pick([0x1e88e5, 0xe53935, 0x43a047, 0x212121]), randomPersonOpts()) },
];

export function createTraffic(scene, net) {
  const okRoad = (r) => !/^(track|service)$/.test(r.t);
  const agents = [];
  for (const k of KINDS) for (let i = 0; i < k.n; i++) {
    const m = new THREE.Mesh(k.make(i), vertexMat);
    m.castShadow = true; m.visible = false; scene.add(m);
    agents.push({ m, kind: k, bike: !!k.bike, r: k.r, a: null, b: null, road: null, s: 0, len: 1, v: 0, cruise: 0, x: 0, z: 0, h: 0, blocked: 0, honkCd: 0, alive: false });
  }
  const setEdge = (ag, a, e) => { ag.a = a; ag.b = e.to; ag.road = e.road; ag.len = Math.max(0.1, e.len); ag.s = 0; };
  // Muncul di jalan dekat pemain: pilih titik acak 70–250 m, ambil ruas jalan terdekat.
  const isMain = (r) => okRoad(r) && net.nodes.get(`${r.p[0]},${r.p[1]}`)?.comp === net.mainComp;
  const spawn = (ag, car) => {
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading);
    for (let tries = 0; tries < 15; tries++) {
      const ang = Math.random() * 6.283, dist = 70 + Math.random() * 180;
      const hit = net.nearest(car.x + Math.cos(ang) * dist, car.z + Math.sin(ang) * dist, 60, isMain);
      if (!hit) continue;
      const d = Math.hypot(hit.px - car.x, hit.pz - car.z), ahead = (hit.px - car.x) * fx + (hit.pz - car.z) * fz;
      if (d < 70 || d > 260 || (d < 130 && ahead > d * 0.5)) continue; // jangan muncul tiba-tiba di depan mata
      if (!BIG.test(hit.road.t) && Math.random() < 0.5) continue;      // lebih sering di jalan besar
      const { a, b } = hit.seg, flip = Math.random() < 0.5, from = flip ? b : a, to = flip ? a : b;
      const e = from.edges.find((x) => x.to === to);
      if (!e) continue;
      setEdge(ag, from, e); ag.s = (flip ? 1 - hit.t : hit.t) * ag.len;
      const [c0, c1] = ag.kind.cruise; ag.cruise = c0 + Math.random() * (c1 - c0); ag.v = ag.cruise;
      ag.h = Math.atan2(-(ag.b.x - ag.a.x), -(ag.b.z - ag.a.z));
      ag.alive = true; ag.m.visible = true; ag.blocked = 0;
      return;
    }
  };
  const nextEdge = (ag) => {
    const opts = ag.b.edges.filter((e) => e.to !== ag.a && okRoad(e.road));
    const all = opts.length ? opts : ag.b.edges; // jalan buntu: putar balik
    setEdge(ag, ag.b, all[Math.floor(Math.random() * all.length)]);
  };

  return {
    agents,
    update(dt, car, audio) {
      for (const ag of agents) {
        if (!ag.alive) { spawn(ag, car); continue; }
        if (Math.hypot(ag.x - car.x, ag.z - car.z) > 290) { ag.alive = false; ag.m.visible = false; continue; }
        // rem bila ada kendaraan/pemain di depan dalam 12 m
        const fx = -Math.sin(ag.h), fz = -Math.cos(ag.h);
        const inFront = (o) => { const dx = o.x - ag.x, dz = o.z - ag.z, ahead = dx * fx + dz * fz; return ahead > 0 && ahead < 12 && Math.abs(dx * fz - dz * fx) < 2.6; };
        let blockedBy = inFront(car) ? car : null;
        for (let j = 0; !blockedBy && j < agents.length; j++) { const o = agents[j]; if (o !== ag && o.alive && inFront(o)) blockedBy = o; }
        const target = blockedBy ? 0 : ag.cruise;
        ag.v += Math.max(-10 * dt, Math.min(3 * dt, target - ag.v));
        ag.blocked = blockedBy === car ? ag.blocked + dt : 0;
        ag.honkCd -= dt;
        if (!ag.kind.edge && ag.blocked > 2 && ag.honkCd <= 0) { ag.honkCd = 5; if (Math.random() < 0.2) audio?.npcHorn(Math.hypot(ag.x - car.x, ag.z - car.z)); }
        ag.s += ag.v * dt;
        while (ag.s >= ag.len) { const extra = ag.s - ag.len; nextEdge(ag); ag.s = extra; }
        const off = ag.kind.edge ? Math.max(1.2, ag.road.w / 2 - 0.7) : Math.max(1.4, ag.road.w / 4); // sepeda di pinggir
        [ag.x, ag.z] = lanePoint(ag.a.x, ag.a.z, ag.b.x, ag.b.z, ag.s / ag.len, off);
        const th = Math.atan2(-(ag.b.x - ag.a.x), -(ag.b.z - ag.a.z));
        let dh = th - ag.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        ag.h += dh * Math.min(1, dt * 6);
        ag.m.position.set(ag.x, 0, ag.z); ag.m.rotation.y = ag.h;
      }
    },
  };
}
