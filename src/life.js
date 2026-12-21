// Kehidupan kota: rusa menyeberang di pinggiran, pejalan kaki di sekitar landmark. Semua tanpa wajah.
import * as THREE from 'three';
import { mergeParts } from './traffic.js';
import { personMesh } from './missions.js';
import { LANDMARKS } from './geo.js';

function deerGeo() {
  const brown = 0x8d5a34, dark = 0x5d3a20, leg = new THREE.CylinderGeometry(0.06, 0.05, 0.85, 6), B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const parts = [
    { geo: B(0.45, 0.5, 1.2), color: brown, y: 1.05 },
    { geo: B(0.22, 0.6, 0.22), color: brown, y: 1.45, z: -0.55, rx: -0.5 },
    { geo: B(0.24, 0.24, 0.42), color: brown, y: 1.78, z: -0.78 },             // kepala polos
    { geo: B(0.12, 0.15, 0.12), color: 0xf5f0e6, y: 1.05, z: 0.62 },            // ekor putih
  ];
  for (const [x, z] of [[-0.16, -0.45], [0.16, -0.45], [-0.16, 0.45], [0.16, 0.45]]) parts.push({ geo: leg, color: dark, x, y: 0.42, z });
  const ant = new THREE.CylinderGeometry(0.025, 0.035, 0.34, 4);
  for (const sx of [-1, 1]) {
    parts.push({ geo: ant, color: 0xcdb48c, x: sx * 0.12, y: 2.0, z: -0.72, rz: -sx * 0.55 });
    parts.push({ geo: ant, color: 0xcdb48c, x: sx * 0.24, y: 2.12, z: -0.68, rz: -sx * 1.2 });
  }
  return mergeParts(parts);
}

export function createLife(scene, net, data) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const deer = new THREE.Mesh(deerGeo(), mat); deer.castShadow = true; deer.visible = false; scene.add(deer);
  const d = { active: false, x: 0, z: 0, vx: 0, vz: 0, t: 0, cooldown: 15 };

  // Pejalan kaki: mondar-mandir pendek di tepi jalan dekat landmark.
  const spots = [LANDMARKS.masjid, LANDMARKS.lampuSatu, LANDMARKS.mopah, ...(data.pois.tuguLibra ? [{ x: data.pois.tuguLibra[0], z: data.pois.tuguLibra[1] }] : [])];
  const walkers = [];
  for (let i = 0; i < 9; i++) {
    const s = spots[i % spots.length];
    const n = net.nearest(s.x + (Math.random() - 0.5) * 120, s.z + (Math.random() - 0.5) * 120, 200);
    if (!n) continue;
    const fx = -Math.sin(n.heading), fz = -Math.cos(n.heading), off = n.road.w / 2 + 1.8;
    const p = personMesh(); scene.add(p);
    walkers.push({ p, cx: n.px - fz * off, cz: n.pz + fx * off, fx, fz, ph: Math.random() * 6, span: 6 + Math.random() * 8 });
  }

  return {
    update(dt, car) {
      for (const w of walkers) {
        w.ph += dt * 0.12;
        const k = Math.sin(w.ph) * w.span, dir = Math.cos(w.ph) >= 0 ? 1 : -1;
        w.p.position.set(w.cx + w.fx * k, Math.abs(Math.sin(w.ph * 40)) * 0.05, w.cz + w.fz * k);
        w.p.rotation.y = Math.atan2(-w.fx * dir, -w.fz * dir);
      }
      const fromCenter = Math.hypot(car.x, car.z);
      if (!d.active) {
        d.cooldown -= dt;
        if (d.cooldown > 0 || Math.abs(car.speed) < 5 || fromCenter < 1800) return;
        const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading), ahead = 60 + Math.random() * 30;
        const n = net.nearest(car.x + fx * ahead, car.z + fz * ahead, 25);
        if (!n) { d.cooldown = 3; return; }
        const side = Math.random() < 0.5 ? 1 : -1, rx = fz * side, rz = -fx * side; // rx,rz = arah samping
        d.x = n.px - rx * 12; d.z = n.pz - rz * 12; d.vx = rx * 3; d.vz = rz * 3; d.t = 0; d.active = true;
        deer.visible = true;
        return;
      }
      d.t += dt;
      const near = Math.hypot(car.x - d.x, car.z - d.z) < 10;
      const sp = near ? 2.2 : 1; // kaget, lari lebih cepat
      d.x += d.vx * dt * sp; d.z += d.vz * dt * sp;
      deer.position.set(d.x, Math.abs(Math.sin(d.t * 8)) * 0.08, d.z);
      deer.rotation.y = Math.atan2(-d.vx, -d.vz);
      if (d.t > 9) { d.active = false; deer.visible = false; d.cooldown = 25 + Math.random() * 30; }
    },
    get deer() { return d.active ? d : null; },
  };
}
