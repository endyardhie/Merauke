// Bagian dalam kabin, hanya digambar saat kamera di kursi sopir (setir kanan). Koordinat = lokal mobil, depan = -Z.
import * as THREE from 'three';
import { mergeParts, vertexMat, B } from './parts.js';
import { rbox } from './vehicles.js';
import { canvasTex } from './landmark-kit.js';
import { REDLINE } from './gearbox.js';
import { createWindshield } from './windshield.js';

export const EYE = [0.37, 1.47, 0.1];
const DARK = 0x1b1c1f, SOFT = 0x2a2b2f, LIGHT = 0x9a978f, M = [0.75, 0, 0], GLOSS = [0.35, 0.1, 0], A0 = 0.75 * Math.PI, A1 = 2.25 * Math.PI;

function dials() {
  return canvasTex(512, 224, (g, W, H) => {
    g.fillStyle = '#08090b'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    const dial = (cx, max, step, unit, red) => {
      for (let v = 0; v <= max; v += step / 2) {
        const a = A0 + (A1 - A0) * v / max, big = v % step === 0; g.strokeStyle = v >= red ? '#ff453a' : '#f2f2f2'; g.lineWidth = big ? 4 : 2;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * 98, 112 + Math.sin(a) * 98); g.lineTo(cx + Math.cos(a) * (big ? 82 : 89), 112 + Math.sin(a) * (big ? 82 : 89)); g.stroke();
        if (big) { g.fillStyle = v >= red ? '#ff453a' : '#f2f2f2'; g.font = 'bold 20px sans-serif'; g.fillText(v, cx + Math.cos(a) * 64, 112 + Math.sin(a) * 64); }
      }
      g.fillStyle = '#8e8e93'; g.font = '15px sans-serif'; g.fillText(unit, cx, 178);
    };
    dial(128, REDLINE / 1000, 1, 'x1000 rpm', 3.5); dial(384, 120, 20, 'km/jam', 999);
  });
}
const bar = (a, b, r, color, surf = M) => { // batang antara dua titik
  const d = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r, r, d.length(), 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return { geo: g, color, surf, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 };
};

export function createCockpit() {
  const g = new THREE.Group(), both = (f) => [-1, 1].flatMap(f), mesh = (parts, m = vertexMat) => new THREE.Mesh(mergeParts(parts), m);
  g.add(mesh([
    { geo: rbox(1.74, 0.09, 0.5, 0.04), color: DARK, surf: M, y: 1.13, z: -0.92, rx: 0.06 },          // atas dasbor
    { geo: rbox(1.7, 0.36, 0.3, 0.06), color: SOFT, surf: M, y: 0.93, z: -0.76 },
    { geo: rbox(0.46, 0.05, 0.2, 0.025), color: DARK, surf: M, x: EYE[0], y: 1.285, z: -0.66 },          // tudung panel jarum
    ...both((s) => [{ geo: B(0.03, 0.17, 0.16), color: DARK, surf: M, x: EYE[0] + s * 0.215, y: 1.2, z: -0.67 }]),
    { geo: rbox(0.3, 0.17, 0.04, 0.015), color: 0x0c0d10, surf: GLOSS, y: 1.09, z: -0.585, rx: -0.12 },   // layar tengah
    ...both((s) => [{ geo: B(0.12, 0.05, 0.02), color: 0x0e0e10, surf: M, x: s * 0.23, y: 1.09, z: -0.59 }, { geo: B(0.13, 0.06, 0.02), color: 0x0e0e10, surf: M, x: s * 0.74, y: 1.08, z: -0.59 }]), // kisi AC
    { geo: rbox(0.26, 0.3, 0.8, 0.04), color: SOFT, surf: M, y: 0.72, z: -0.35 },                         // konsol tengah
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), color: 0xc8cbd0, surf: [0.25, 0.9, 0], y: 0.94, z: -0.4, rx: 0.15 }, { geo: new THREE.SphereGeometry(0.032, 12, 8), color: DARK, surf: GLOSS, y: 1.03, z: -0.39 }, // tuas transmisi
    { geo: B(1.56, 0.03, 1.5), color: LIGHT, surf: [0.95, 0, 0], y: 1.745, z: 0.32 },                    // plafon
    { geo: rbox(1.56, 0.06, 0.1, 0.02), color: LIGHT, surf: [0.95, 0, 0], y: 1.72, z: -0.42 },
    ...both((s) => [bar([s * 0.86, 1.13, -1.06], [s * 0.77, 1.73, -0.42], 0.035, LIGHT, [0.95, 0, 0]), bar([s * 0.86, 1.12, 0.02], [s * 0.78, 1.73, 0.06], 0.045, LIGHT, [0.95, 0, 0]), // pilar
      { geo: rbox(0.09, 0.62, 1.5, 0.03), color: SOFT, surf: M, x: s * 0.87, y: 0.84, z: -0.3 }, { geo: rbox(0.12, 0.05, 1.5, 0.02), color: DARK, surf: M, x: s * 0.86, y: 1.15, z: -0.3 },
      { geo: rbox(0.36, 0.1, 0.14, 0.03), color: LIGHT, surf: [0.95, 0, 0], x: s * 0.4, y: 1.71, z: -0.33, rx: 0.5 }]), // pelindung silau
    { geo: rbox(0.25, 0.075, 0.03, 0.02), color: DARK, surf: M, y: 1.6, z: -0.45 }, { geo: B(0.23, 0.058, 0.004), color: 0xb9c4cc, surf: [0.03, 1, 0], y: 1.6, z: -0.432 }, // spion tengah
    bar([0, 1.63, -0.46], [0, 1.72, -0.44], 0.01, DARK),
  ]));
  // Panel jarum: menyala sendiri supaya terbaca siang dan malam.
  const panel = new THREE.Group(); panel.position.set(EYE[0], 1.19, -0.585); panel.rotation.x = -0.3; g.add(panel);
  panel.add(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.175), new THREE.MeshBasicMaterial({ map: dials(), color: 0xc8c8c8 })));
  const needles = [-0.1, 0.1].map((x) => {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.0045).translate(0.026, 0, 0), new THREE.MeshBasicMaterial({ color: 0xff6a2b })); n.position.set(x, 0, 0.004); panel.add(n); return n;
  });
  const wheel = new THREE.Group(); wheel.position.set(EYE[0], 1.12, -0.43); wheel.rotation.x = -0.42; g.add(wheel);
  const rim = mesh([
    { geo: new THREE.TorusGeometry(0.19, 0.016, 10, 40), color: DARK, surf: [0.55, 0, 0] }, { geo: rbox(0.15, 0.11, 0.05, 0.03), color: SOFT, surf: M },
    ...[0, Math.PI, -Math.PI / 2].map((a) => ({ geo: B(0.13, 0.03, 0.018).translate(0.12, 0, 0), color: SOFT, surf: M, rz: a })), { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.008, 16), color: 0xc8cbd0, surf: [0.2, 1, 0], rx: Math.PI / 2, z: 0.027 },
  ]); wheel.add(rim);
  // Noken kecil tergantung di spion, berayun mengikuti gerak mobil.
  const noken = new THREE.Group(); noken.position.set(0, 1.57, -0.44); g.add(noken);
  noken.add(mesh([bar([0, 0, 0], [0, -0.07, 0], 0.002, 0xd9c08a), ...[0xc62828, 0xf9a825, 0x2e7d32, 0xf9a825].map((color, i) => ({ geo: new THREE.CylinderGeometry(0.021 + i * 0.003, 0.024 + i * 0.003, 0.014, 10), color, surf: [1, 0, 0], y: -0.078 - i * 0.014, sz: 0.5 })),
    ...[-1, 0, 1].map((k) => ({ geo: B(0.003, 0.022, 0.003), color: 0xd9c08a, surf: [1, 0, 0], x: k * 0.014, y: -0.137 }))]));
  const shield = createWindshield(); g.add(shield.group);
  const sw = { x: 0, z: 0, vx: 0, vz: 0 }; let v0 = 0, h0 = null;
  g.visible = false;
  return {
    group: g, wipe: 0,
    // Hujan di kaca depan; light = warna cahaya sekitar.
    rain(dt, rain, light) { this.wipe = g.visible ? shield.update(dt, rain, light) : 0; },
    update(dt, car, steer) {
      if (!g.visible || dt <= 0) { h0 = null; return; }
      rim.rotation.z = steer * 1.9;
      needles[0].rotation.z = -(A0 + (A1 - A0) * Math.min(1, car.box.rpm / REDLINE)); needles[1].rotation.z = -(A0 + (A1 - A0) * Math.min(1, Math.abs(car.speed) * 3.6 / 120));
      const turn = h0 === null ? 0 : Math.atan2(Math.sin(car.heading - h0), Math.cos(car.heading - h0)) / dt, ax = h0 === null ? 0 : (car.speed - v0) / dt; h0 = car.heading; v0 = car.speed;
      const h = Math.min(dt, 0.05); // bandul: ditarik gravitasi, didorong percepatan
      sw.vx += (-ax * 1.6 - 60 * sw.x - 2.2 * sw.vx) * h; sw.vz += (turn * car.speed * 1.6 - 60 * sw.z - 2.2 * sw.vz) * h; sw.x += sw.vx * h; sw.z += sw.vz * h;
      noken.rotation.set(Math.max(-0.8, Math.min(0.8, sw.x)), 0, Math.max(-0.8, Math.min(0.8, sw.z)));
    },
  };
}
