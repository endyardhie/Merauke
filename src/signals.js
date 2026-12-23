// Lampu merah: tiang di kiri jalan dengan lengan di atas lajur, garis henti, dan zebra cross.
import * as THREE from 'three';
import { SIGNALS } from './geo.js';
import { approaches, lightAt, stopDistance, CYCLE } from './signal-plan.js';
import { mergeParts, vertexMat, B } from './parts.js';
import { instanced } from './world.js';

const ARM = 4.2, HEADS = [[0, 3.3], [ARM - 0.2, 5.6]]; // [geser ke kanan, tinggi tengah] kepala lampu di tiang dan di ujung lengan
const LAMPS = [['red', 0.36, 0xff2a1a], ['yellow', 0, 0xffb300], ['green', -0.36, 0x1fff7a]], OFF = 0.07;

// Tiang menghadap kendaraan yang datang (+Z lokal); arah laju = −Z lokal, kanan = +X.
function mastGeo() {
  const grey = 0x8f979c, black = 0x15171a, metal = [0.5, 0.4, 0];
  const cyl = (r, h) => new THREE.CylinderGeometry(r, r * 1.15, h, 8);
  return mergeParts([
    { geo: B(0.5, 0.25, 0.5), color: 0xb9b5aa, y: 0.12 },
    { geo: cyl(0.09, 5.9), color: grey, surf: metal, y: 2.95 },
    { geo: new THREE.CylinderGeometry(0.06, 0.06, ARM, 6), color: grey, surf: metal, x: ARM / 2, y: 5.85, rz: Math.PI / 2 },
    ...[0, 1, 2].map((i) => ({ geo: B(0.2, 0.3, 0.2), color: i % 2 ? 0xffffff : 0xd32f2f, y: 0.6 + i * 0.3 })), // cat merah-putih di pangkal
    ...HEADS.flatMap(([x, y]) => [
      { geo: B(0.42, 1.2, 0.24), color: black, x, y, z: 0.08 },
      { geo: B(0.62, 1.4, 0.03), color: black, x, y, z: -0.03 },
      ...LAMPS.map(([, dy]) => ({ geo: new THREE.CylinderGeometry(0.17, 0.17, 0.2, 10, 1, true, Math.PI / 2, Math.PI), color: black, x, y: y + dy, z: 0.28, rx: Math.PI / 2 })), // topi lampu
    ]),
  ]);
}

export function createSignals(scene, net) {
  const junctions = SIGNALS.map((s, i) => ({ ...s, offset: i * 7.3, list: approaches(net, s), shown: '' }));
  const all = junctions.flatMap((j) => j.list.map((p) => ({ ...p, j, a: Math.atan2(-p.dx, -p.dz) })));
  const masts = all.map((p) => { const off = p.w / 2 + 0.9; return [p.x + p.dx * 1.5 + p.dz * off, p.z + p.dz * 1.5 - p.dx * off, p.a]; });
  scene.add(...instanced(mastGeo(), vertexMat, masts, (o, [x, z, a]) => { o.position.set(x, 0, z); o.rotation.y = a; }));

  // Cat jalan: garis henti di jalur masuk + zebra cross selebar jalan.
  const paint = [];
  for (const p of all) {
    const at = (side, fwd, w, d) => paint.push([p.x + p.dx * fwd - p.dz * side, p.z + p.dz * fwd + p.dx * side, w, d, p.a]);
    at(p.ow ? 0 : -p.w / 4, 0, p.ow ? p.w - 0.8 : p.w / 2 - 0.5, 0.45);
    for (let s = -p.w / 2 + 0.7; s < p.w / 2 - 0.3; s += 1) at(s, 2.6, 0.5, 2.6);
  }
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const lines = new THREE.InstancedMesh(quad, new THREE.MeshStandardMaterial({ color: 0xd9d9d4, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40 }), paint.length);
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
  paint.forEach(([x, z, w, d, a], i) => { o.position.set(x, 0.175, z); o.rotation.y = a; o.scale.set(w, 1, d); o.updateMatrix(); lines.setMatrixAt(i, o.matrix); });
  lines.receiveShadow = true; scene.add(lines);

  // Satu InstancedMesh untuk semua lampu; warnanya hanya ditulis ulang saat berganti.
  const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.155, 14), new THREE.MeshBasicMaterial({ toneMapped: false }), masts.length * HEADS.length * LAMPS.length);
  const bulbs = [], color = new THREE.Color();
  o.scale.set(1, 1, 1);
  masts.forEach(([x, z, a], i) => HEADS.forEach(([hx, hy]) => LAMPS.forEach(([name, dy, hex]) => {
    const c = Math.cos(a), s = Math.sin(a), lz = 0.21;
    o.position.set(x + hx * c + lz * s, hy + dy, z - hx * s + lz * c); o.rotation.y = a; o.updateMatrix();
    lamps.setMatrixAt(bulbs.length, o.matrix); lamps.setColorAt(bulbs.length, color.setHex(hex).multiplyScalar(OFF));
    bulbs.push({ j: all[i].j, group: all[i].group, name, hex });
  })));
  lamps.computeBoundingSphere(); lines.computeBoundingSphere();
  scene.add(lamps);

  let t = 0;
  const colorOf = (j, group) => lightAt(t + j.offset, group);
  return {
    junctions,
    update(dt) {
      t = (t + dt) % (CYCLE * 1000);
      let dirty = false;
      for (const j of junctions) { const now = colorOf(j, 0) + colorOf(j, 1); j.dirty = now !== j.shown; j.shown = now; dirty ||= j.dirty; }
      if (!dirty) return;
      bulbs.forEach((b, i) => { if (b.j.dirty) lamps.setColorAt(i, color.setHex(b.hex).multiplyScalar(colorOf(b.j, b.group) === b.name ? 1 : OFF)); });
      lamps.instanceColor.needsUpdate = true;
    },
    // Jarak ke garis henti yang harus dipatuhi kendaraan ini, atau Infinity bila boleh jalan.
    stopAhead(x, z, fx, fz, v) {
      for (const j of junctions) {
        if (Math.abs(x - j.x) > 60 || Math.abs(z - j.z) > 60) continue;
        for (const p of j.list) {
          const d = stopDistance(p, x, z, fx, fz);
          if (d == null) continue;
          const c = colorOf(j, p.group);
          if (c === 'red' || (c === 'yellow' && d > v * v / 16)) return d; // kuning: berhenti bila masih sempat
        }
      }
      return Infinity;
    },
  };
}
