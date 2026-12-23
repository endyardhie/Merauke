// Lalu lintas sederhana: mobil & motor mengikuti graf jalan di lajur kiri.
import * as THREE from 'three';
import { lanePoint, inFront, yields } from './lane.js';
import { mergeParts, vertexMat, B, pick, personParts, randomPersonOpts } from './parts.js';
import { S, PICKUP, TRIM_COLOR, bodyParts, faceParts, bedParts, wheelSet, wheelParts, rbox } from './vehicles.js';
import { contactShadow, ROAD_Y } from './car.js';
export { mergeParts };

// Bentuk kendaraan dari profil samping (vehicles.js), satu geometri per model. Depan = -Z.
const BLACK = 0x141416, HEAD = 0xf4f7ff, wheelGeo = (r, w) => new THREE.CylinderGeometry(r, r, w, 16);
const SEDAN = { L: 4.45, W: 1.76, y0: 0.2, r: 0.32, arches: [-1.36, 1.34], nose: 0.66, hood: 0.76, cowl: [-0.72, 0.93], deck: 0.97, tail: 0.86, belt: 0.92, posts: [0.22], cabin: [[-0.92, 0.88], [-0.1, 1.42], [0.86, 1.42], [1.66, 0.92]], tumble: 0.26 };
const MPV = { L: 4.4, W: 1.72, y0: 0.24, r: 0.32, arches: [-1.4, 1.32], nose: 0.78, hood: 0.92, cowl: [-1.12, 1.04], deck: 1.04, tail: 0.95, belt: 1.02, posts: [-0.12, 0.98], cabin: [[-1.32, 0.98], [-0.5, 1.68], [1.78, 1.66], [2.14, 0.98]], tumble: 0.18 };
const VAN = { L: 4.3, W: 1.68, y0: 0.26, r: 0.32, arches: [-1.42, 1.3], nose: 0.95, hood: 1.06, cowl: [-1.72, 1.13], deck: 1.12, tail: 1.02, belt: 1.12, posts: [-0.85, 0.2, 1.2], cabin: [[-1.98, 1.06], [-1.38, 1.9], [1.94, 1.9], [2.12, 1.06]], tumble: 0.1 };
const TRUCK = { L: 2.0, W: 1.96, y0: 0.55, r: 0.45, arches: [-0.2], nose: 1.25, hood: 1.38, cowl: [-0.72, 1.45], deck: 1.45, tail: 1.35, belt: 1.42, posts: [], cabin: [[-0.95, 1.36], [-0.62, 2.18], [0.9, 2.2], [0.98, 1.36]], tumble: 0.06 };

const sedanGeo = (paint) => mergeParts([...bodyParts(SEDAN, paint).parts, ...faceParts(SEDAN, { grille: [0.56, 0.12], bumper: paint, head: [0.66, 0.13], tail: [0.82, 0.13, 0.34], plateY: 0.62 }), ...wheelSet(0.32, 0.21, 0.77, SEDAN.arches)]);
const mpvGeo = (paint) => mergeParts([...bodyParts(MPV, paint).parts, ...faceParts(MPV, { grille: [0.68, 0.16], bumper: paint, head: [0.8, 0.16], tail: [1.0, 0.34, 0.16], plateY: 0.72 }), ...wheelSet(0.32, 0.21, 0.75, MPV.arches)]);
const pickupGeo = (paint) => mergeParts([...bodyParts(PICKUP, paint).parts, ...bedParts(paint), ...faceParts(PICKUP, { grille: [0.86, 0.26], bumper: TRIM_COLOR, head: [0.94, 0.17], tail: [1.22, 0.44, 0.13], plateY: 0.8 }), ...wheelSet(PICKUP.r, 0.28, 0.8, PICKUP.arches)]);
// Angkot: bodi tinggi dengan garis warna.
const vanGeo = (paint, stripe) => {
  const { parts, warp } = bodyParts(VAN, paint);
  return mergeParts([...parts, ...[-1, 1].map((s) => ({ geo: B(0.012, 0.12, 3.4), color: stripe, surf: S.paint, x: s * (warp(VAN.W / 2, 0.9, 0) + 0.004), y: 0.9 })),
    ...faceParts(VAN, { grille: [0.72, 0.12], bumper: TRIM_COLOR, head: [0.84, 0.17], tail: [0.95, 0.3, 0.13], plateY: 0.66 }), ...wheelSet(0.32, 0.2, 0.74, VAN.arches)]);
};
// Truk boks: kabin melengkung + boks bergaris.
function truckGeo(cab, box) {
  const at = (parts, z) => parts.map((p) => ({ ...p, z: (p.z || 0) + z }));
  return mergeParts([
    ...at(bodyParts(TRUCK, cab).parts, -2.4), ...at(faceParts(TRUCK, { grille: [1.0, 0.2], bumper: TRIM_COLOR, head: [0.92, 0.2], tail: [0.8, 0.01, 0.01], plateY: 0.8 }), -2.4),
    { geo: rbox(2.2, 2.2, 4.5, 0.04), color: box, surf: [0.55, 0.1, 0], y: 2.05, z: 0.95 },
    ...Array.from({ length: 9 }, (_, i) => ({ geo: B(2.23, 2.05, 0.05), color: box, surf: [0.55, 0.1, 0], y: 2.05, z: -1.05 + i * 0.5 })),
    { geo: B(0.9, 0.22, 6.4), color: 0x1a1a1c, surf: S.trim, y: 0.72, z: 0 },
    { geo: B(2.1, 0.12, 0.1), color: TRIM_COLOR, surf: S.trim, y: 0.62, z: 3.15 },
    ...[-1, 1].map((s) => ({ geo: B(0.22, 0.12, 0.04), color: 0xa80f12, surf: S.tail, x: s * 0.88, y: 0.8, z: 3.2 })),
    ...wheelSet(0.45, 0.28, 0.86, [-2.6, 1.9]),
  ]);
}

// Motor + pengendara berhelm (kepala polos tanpa wajah).
function motorGeo(paint, rider, helmet) {
  return mergeParts([
    ...[-0.66, 0.62].flatMap((z) => wheelParts(0.29, 0.1, 1, 12).map((p) => ({ ...p, y: 0.29, z }))),
    { geo: rbox(0.26, 0.26, 0.95, 0.08), color: paint, surf: S.paint, y: 0.6, z: 0.16, rx: -0.12 },   // bodi samping
    { geo: rbox(0.3, 0.1, 0.72, 0.045), color: BLACK, surf: S.trim, y: 0.8, z: 0.24 },                // jok
    { geo: rbox(0.34, 0.5, 0.12, 0.05), color: paint, surf: S.paint, y: 0.66, z: -0.42, rx: 0.32 },   // tameng depan
    { geo: rbox(0.14, 0.05, 0.42, 0.02), color: paint, surf: S.paint, y: 0.6, z: -0.66, rx: 0.1 },    // spakbor
    { geo: new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), color: 0xc9ccd1, surf: S.chrome, y: 0.5, z: -0.6, rx: 0.3 },
    { geo: rbox(0.3, 0.2, 0.18, 0.06), color: paint, surf: S.paint, y: 0.98, z: -0.5 },               // batok lampu
    { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.66, 6), color: BLACK, surf: S.trim, y: 1.04, z: -0.42, rz: Math.PI / 2 },
    { geo: B(0.17, 0.1, 0.05), color: HEAD, surf: S.head, y: 0.98, z: -0.6 },
    { geo: B(0.15, 0.06, 0.04), color: 0xa80f12, surf: S.tail, y: 0.72, z: 0.66 },
    { geo: new THREE.CylinderGeometry(0.04, 0.05, 0.5, 8), color: 0x8a8d91, surf: S.chrome, x: 0.16, y: 0.36, z: 0.5, rx: Math.PI / 2 },
    ...[-1, 1].map((s) => ({ geo: B(0.1, 0.07, 0.02), color: BLACK, surf: S.glass, x: s * 0.3, y: 1.2, z: -0.42 })),
    ...personParts({ ...rider, hat: null, skirt: false, noken: null }, 0, 0.02, 0.12).filter((_, i) => i > 1), // badan tanpa 2 kaki berdiri
    ...[-1, 1].map((s) => ({ geo: new THREE.CapsuleGeometry(0.08, 0.36, 3, 8), color: rider.pants, x: s * 0.15, y: 0.88, z: -0.08, rx: Math.PI / 2 })), // paha
    ...[-1, 1].map((s) => ({ geo: new THREE.CapsuleGeometry(0.06, 0.38, 3, 8), color: rider.pants, x: s * 0.17, y: 0.6, z: -0.26 })),   // betis
    { geo: new THREE.SphereGeometry(0.175, 14, 12), color: helmet, surf: S.paint, y: 1.71, z: 0.13 },
    { geo: new THREE.SphereGeometry(0.178, 12, 5, Math.PI * 1.2, Math.PI * 0.6, 1.25, 0.6), color: BLACK, surf: S.glass, y: 1.71, z: 0.128 }, // kaca helm gelap menutup wajah
  ]);
}

// Sepeda + pengendara.
function bicycleGeo(frame, rider) {
  return mergeParts([
    ...[-0.55, 0.55].map((z) => ({ geo: new THREE.TorusGeometry(0.33, 0.022, 6, 22), color: BLACK, y: 0.35, z, ry: Math.PI / 2 })),
    { geo: B(0.05, 0.05, 1.0), color: frame, y: 0.62, z: 0, rx: 0.1 },
    { geo: B(0.05, 0.5, 0.05), color: frame, y: 0.6, z: 0.18 },
    { geo: B(0.05, 0.55, 0.05), color: frame, y: 0.62, z: -0.5, rx: 0.25 },
    { geo: B(0.5, 0.04, 0.04), color: BLACK, y: 0.92, z: -0.55 },
    { geo: B(0.16, 0.06, 0.24), color: BLACK, y: 0.88, z: 0.18 },
    ...personParts({ ...rider, skirt: false }, 0, 0.05, 0.12).filter((_, i) => i > 1),
    ...[-1, 1].map((s) => ({ geo: new THREE.CapsuleGeometry(0.07, 0.5, 3, 8), color: rider.pants, x: s * 0.1, y: 0.62, z: 0.02, rx: s * 0.3 })),
  ]);
}

const BIG = /^(trunk|primary|secondary|tertiary)/;
const PAINT = [0xf5f5f5, 0x263238, 0x1565c0, 0xc62828, 0x9e9e9e, 0x2e7d32, 0x6d4c41, 0xb0bec5, 0x37474f, 0xffffff];
// jenis: bentuk, kecepatan jelajah (m/s), jari-jari tabrakan, geser lajur dari tepi
const KINDS = [
  { n: 14, r: 1.8, cruise: [8, 12], make: (i) => sedanGeo(PAINT[i % PAINT.length]) },                                               // sedan
  { n: 12, r: 1.8, cruise: [8, 11], make: (i) => mpvGeo(PAINT[(i + 3) % PAINT.length]) }, // MPV
  { n: 6, r: 2.2, cruise: [8, 12], make: (i) => pickupGeo(PAINT[(i + 5) % PAINT.length]) },
  { n: 7, r: 1.9, cruise: [7, 10], make: (i) => vanGeo(pick([0x29b6f6, 0xfdd835, 0x66bb6a]), 0xffffff) },                                 // angkot
  { n: 4, r: 2.8, cruise: [6, 9], make: () => truckGeo(pick([0xf9a825, 0x1565c0, 0xc62828]), 0xeceff1) },
  { n: 22, r: 1.0, cruise: [9, 13], bike: true, make: () => motorGeo(pick([0xe53935, 0x1e88e5, 0x212121, 0xfdd835, 0xffffff]), randomPersonOpts(), pick([0xffffff, 0x212121, 0xe53935, 0x1e88e5, 0xfdd835])) },
  { n: 7, r: 0.8, cruise: [4, 5.5], bike: true, edge: true, make: () => bicycleGeo(pick([0x1e88e5, 0xe53935, 0x43a047, 0x212121]), randomPersonOpts()) },
];

export function createTraffic(scene, net, signals = null) {
  const okRoad = (r) => !/^(track|service)$/.test(r.t);
  const agents = [];
  for (const k of KINDS) for (let i = 0, models = []; i < k.n; i++) {
    const m = new THREE.Mesh(models[i % 7] ??= k.make(i), vertexMat); // paling banyak 7 model per jenis (hemat memori & waktu muat)
    if (!k.bike) m.add(contactShadow(1.8, k.r > 2.5 ? 6.4 : 4.4));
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
      const { a, b } = hit.seg, flip = !hit.road.ow && Math.random() < 0.5, from = flip ? b : a, to = flip ? a : b;
      const e = from.edges.find((x) => x.to === to);
      if (!e) continue;
      setEdge(ag, from, e); ag.s = (flip ? 1 - hit.t : hit.t) * ag.len;
      const [c0, c1] = ag.kind.cruise; ag.cruise = c0 + Math.random() * (c1 - c0); ag.v = ag.cruise;
      ag.h = Math.atan2(-(ag.b.x - ag.a.x), -(ag.b.z - ag.a.z));
      ag.x = hit.px; ag.z = hit.pz; // posisi lama bisa jauh: tanpa ini langsung dianggap di luar jangkauan
      ag.alive = true; ag.m.visible = true; ag.blocked = 0;
      return;
    }
  };
  const nextEdge = (ag) => {
    const opts = ag.b.edges.filter((e) => e.to !== ag.a && okRoad(e.road) && !e.wrong);
    const all = opts.length ? opts : ag.b.edges; // jalan buntu: putar balik
    setEdge(ag, ag.b, all[Math.floor(Math.random() * all.length)]);
  };

  return {
    agents,
    update(dt, car, audio) {
      let spawns = 4; // dicicil supaya frame tidak tersendat di tempat yang jalannya jarang
      for (let i = 0; i < agents.length; i++) {
        const ag = agents[i];
        if (!ag.alive) { if (spawns-- > 0) spawn(ag, car); continue; }
        if (Math.hypot(ag.x - car.x, ag.z - car.z) > 290) { ag.alive = false; ag.m.visible = false; continue; }
        // rem bila ada kendaraan/pemain di depan dalam 12 m
        const fx = -Math.sin(ag.h), fz = -Math.cos(ag.h);
        let blockedBy = inFront(ag, car) ? car : null;
        for (let j = 0; !blockedBy && j < agents.length; j++) { const o = agents[j]; if (o !== ag && o.alive && yields(ag, o, i > j)) blockedBy = o; }
        const line = signals ? signals.stopAhead(ag.x, ag.z, fx, fz, ag.v) : Infinity; // lampu merah: melambat lalu berhenti di garis
        const target = blockedBy ? 0 : Math.min(ag.cruise, line < 1.5 ? 0 : Math.sqrt(8 * (line - 1)));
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
        ag.m.position.set(ag.x, ROAD_Y, ag.z); ag.m.rotation.y = ag.h;
      }
    },
  };
}
