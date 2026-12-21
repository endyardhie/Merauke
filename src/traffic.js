// Lalu lintas sederhana: mobil & motor mengikuti graf jalan di lajur kiri.
import * as THREE from 'three';
import { lanePoint } from './lane.js';

// Gabung beberapa kotak/silinder berwarna jadi satu geometri (1 draw call per kendaraan).
export function mergeParts(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const { geo, color, x = 0, y = 0, z = 0, rx = 0, rz = 0 } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    c.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const PAINT = [0xf5f5f5, 0x263238, 0x1565c0, 0xc62828, 0x9e9e9e, 0x2e7d32, 0xf9a825, 0x6d4c41];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 10);

function carGeo(paint) {
  const parts = [
    { geo: B(1.76, 0.6, 4.1), color: paint, y: 0.64 },
    { geo: B(1.58, 0.55, 2.0), color: 0x1d2a36, y: 1.2, z: 0.2 },
    { geo: B(1.5, 0.08, 1.85), color: paint, y: 1.5, z: 0.2 },
    { geo: B(0.4, 0.14, 0.05), color: 0xfff6d8, x: -0.6, y: 0.75, z: -2.06 },
    { geo: B(0.4, 0.14, 0.05), color: 0xfff6d8, x: 0.6, y: 0.75, z: -2.06 },
    { geo: B(0.4, 0.12, 0.05), color: 0xb71c1c, x: -0.6, y: 0.78, z: 2.06 },
    { geo: B(0.4, 0.12, 0.05), color: 0xb71c1c, x: 0.6, y: 0.78, z: 2.06 },
  ];
  for (const [x, z] of [[-0.85, -1.3], [0.85, -1.3], [-0.85, 1.3], [0.85, 1.3]]) parts.push({ geo: wheel, color: 0x202020, x, y: 0.34, z, rz: Math.PI / 2 });
  return mergeParts(parts);
}

// Motor dengan pengendara polos (kepala bulat berhelm, tanpa wajah).
function bikeGeo(shirt) {
  return mergeParts([
    { geo: wheel, color: 0x202020, y: 0.34, z: -0.7, rz: Math.PI / 2 },
    { geo: wheel, color: 0x202020, y: 0.34, z: 0.7, rz: Math.PI / 2 },
    { geo: B(0.3, 0.35, 1.3), color: 0x37474f, y: 0.7 },
    { geo: B(0.32, 0.2, 0.7), color: 0x212121, y: 0.95, z: 0.2 },
    { geo: B(0.42, 0.65, 0.3), color: shirt, y: 1.45, z: 0.1 },
    { geo: B(0.36, 0.25, 0.6), color: 0x37474f, y: 1.05, z: 0.05 },
    { geo: new THREE.SphereGeometry(0.2, 10, 8), color: 0xfafafa, y: 1.95, z: 0.05 },
  ]);
}

export function createTraffic(scene, net, count = 20) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geos = PAINT.map(carGeo), bikes = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047].map(bikeGeo);
  const okRoad = (r) => !/^(track|service)$/.test(r.t);
  const nodes = [...net.nodes.values()].filter((n) => n.comp === net.mainComp && n.edges.some((e) => okRoad(e.road)));
  const agents = [];
  for (let i = 0; i < count; i++) {
    const bike = i % 3 === 0;
    const m = new THREE.Mesh(bike ? bikes[i % bikes.length] : geos[i % geos.length], mat);
    m.castShadow = true; m.visible = false; scene.add(m);
    agents.push({ m, bike, a: null, b: null, road: null, s: 0, len: 1, v: 0, cruise: 0, x: 0, z: 0, h: 0, blocked: 0, honkCd: 0, alive: false });
  }
  const setEdge = (ag, a, e) => { ag.a = a; ag.b = e.to; ag.road = e.road; ag.len = Math.max(0.1, e.len); ag.s = 0; };
  const spawn = (ag, car) => {
    for (let tries = 0; tries < 30; tries++) {
      const n = nodes[Math.floor(Math.random() * nodes.length)];
      const d = Math.hypot(n.x - car.x, n.z - car.z);
      if (d < 150 || d > 400) continue;
      const opts = n.edges.filter((e) => okRoad(e.road));
      if (!opts.length) continue;
      setEdge(ag, n, opts[Math.floor(Math.random() * opts.length)]);
      ag.cruise = ag.bike ? 9 + Math.random() * 3 : 8 + Math.random() * 4; ag.v = ag.cruise;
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
        if (Math.hypot(ag.x - car.x, ag.z - car.z) > 450) { ag.alive = false; ag.m.visible = false; continue; }
        // rem bila ada kendaraan/pemain di depan dalam 12 m
        const fx = -Math.sin(ag.h), fz = -Math.cos(ag.h);
        const inFront = (o) => { const dx = o.x - ag.x, dz = o.z - ag.z, ahead = dx * fx + dz * fz; return ahead > 0 && ahead < 12 && Math.abs(dx * fz - dz * fx) < 2.6; };
        let blockedBy = inFront(car) ? car : null;
        for (let j = 0; !blockedBy && j < agents.length; j++) { const o = agents[j]; if (o !== ag && o.alive && inFront(o)) blockedBy = o; }
        const target = blockedBy ? 0 : ag.cruise;
        ag.v += Math.max(-10 * dt, Math.min(3 * dt, target - ag.v));
        ag.blocked = blockedBy === car ? ag.blocked + dt : 0;
        ag.honkCd -= dt;
        if (ag.blocked > 2 && ag.honkCd <= 0) { ag.honkCd = 5; if (Math.random() < 0.2) audio?.npcHorn(Math.hypot(ag.x - car.x, ag.z - car.z)); }
        ag.s += ag.v * dt;
        while (ag.s >= ag.len) { const extra = ag.s - ag.len; nextEdge(ag); ag.s = extra; }
        const off = Math.max(1.4, ag.road.w / 4);
        [ag.x, ag.z] = lanePoint(ag.a.x, ag.a.z, ag.b.x, ag.b.z, ag.s / ag.len, off);
        const th = Math.atan2(-(ag.b.x - ag.a.x), -(ag.b.z - ag.a.z));
        let dh = th - ag.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        ag.h += dh * Math.min(1, dt * 6);
        ag.m.position.set(ag.x, 0, ag.z); ag.m.rotation.y = ag.h;
      }
    },
  };
}
