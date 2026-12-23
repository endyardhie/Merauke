// Mobil pemain: pikap double cabin (gaya Hilux). Depan = -Z.
import * as THREE from 'three';
import { mergeParts, surfMaterial, vertexMat, B } from './parts.js';
import { PICKUP, S, TRIM_COLOR, bodyParts, faceParts, bedParts, wheelParts, rbox } from './vehicles.js';
import { blobTex } from './surface.js';
import { createCockpit } from './cockpit.js';

const R = PICKUP.r;
export const ROAD_Y = 0.15; // tinggi permukaan jalan (lihat Y.main di world.js)

// Bayangan lembut di bawah kendaraan, menempel di jalan.
let blobMat;
export function contactShadow(w, l) {
  blobMat ??= new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -60 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.7, l + 0.7), blobMat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

function plateTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 76;
  const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 76); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 66);
  g.fillStyle = '#111'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PS 2026 MK', 128, 41, 236);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createCarMesh(color = 0xd6d8d8) {
  const g = new THREE.Group(), K = 0x111113, C = 0xd4d7db;
  const { parts } = bodyParts(PICKUP, color), both = (geo, c, surf, x, y, z, extra = {}) => [-1, 1].map((s) => ({ geo, color: c, surf, x: s * x, y, z, ...extra }));
  // Saat kamera di kabin, bagian bodi di dalam kabin tidak digambar supaya pandangan sopir bersih.
  const paint = surfMaterial(THREE.MeshPhysicalMaterial, { clearcoat: 1, clearcoatRoughness: 0.04 }), inCabin = { value: 0 }, base = paint.onBeforeCompile;
  paint.onBeforeCompile = (sh) => {
    base(sh); sh.uniforms.inCabin = inCabin;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar; uniform float inCabin;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (inCabin > 0.5 && vCar.z > -1.04 && vCar.z < 1.3 && abs(vCar.x) < 0.9) discard;');
  };
  paint.customProgramCacheKey = () => 'surf-car';
  const body = new THREE.Mesh(mergeParts([
    ...parts, ...bedParts(color),
    ...faceParts(PICKUP, { grille: [0.86, 0.26], bumper: TRIM_COLOR, lamps: false, plateY: 0.86 }),
    ...both(rbox(0.12, 0.05, 2.0, 0.02), K, S.trim, 0.96, 0.43, -0.05),                 // tangga samping
    ...PICKUP.arches.flatMap((z) => [-1, 1].map((s) => {                                 // bibir fender hitam
      const t = new THREE.TorusGeometry(R + 0.1, 0.035, 6, 18, Math.PI); return { geo: t, color: TRIM_COLOR, surf: S.trim, x: s * 0.925, y: R, z, ry: Math.PI / 2 };
    })),
    ...both(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), K, S.trim, 0.72, 1.52, 1.12, { rx: 0.25 }), // sport bar
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 1.44, 8), color: K, surf: S.trim, y: 1.76, z: 1.18, rz: Math.PI / 2 },
    ...both(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 6), K, S.trim, 0.66, 1.82, 0.15, { rx: Math.PI / 2 }), // rel atap
    { geo: rbox(1.3, 0.02, 0.5, 0.01), color: color, surf: S.paint, y: 1.155, z: -1.6, rx: -0.05 },  // tonjolan kap
    { geo: new THREE.CylinderGeometry(0.004, 0.008, 0.7, 5), color: K, surf: S.trim, x: -0.62, y: 2.08, z: -0.2, rx: 0.4 }, // antena
    { geo: B(1.1, 0.02, 0.02), color: K, surf: S.trim, y: 1.2, z: -1.06, ry: 0.05 },     // wiper
    { geo: new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), color: C, surf: S.chrome, x: 0.6, y: 0.36, z: 2.6, rx: Math.PI / 2 }, // knalpot
    { geo: B(0.5, 0.03, 0.02), color: C, surf: S.chrome, y: 0.98, z: 2.625 },
  ]), paint);
  body.castShadow = true; body.receiveShadow = true; g.add(body);

  // Lampu, stiker, dan pelat menempel di `body`, bukan di `g`: bodi mengangguk saat digas dan bisa menelan yang tidak ikut bergerak.
  // Lampu utama & rem punya material sendiri karena menyala menurut waktu dan rem.
  const headMat = new THREE.MeshStandardMaterial({ color: 0x222a31, roughness: 0.05, metalness: 0.7, emissive: 0xfff2d0, emissiveIntensity: 0.2 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x8c0c10, roughness: 0.15, emissive: 0xff1a12, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(rbox(0.42, 0.17, 0.2, 0.06), headMat); h.position.set(s * 0.64, 0.94, -2.55); h.rotation.y = -s * 0.24; body.add(h);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), headMat); lens.position.set(-s * 0.05, 0, -0.075); h.add(lens); // proyektor
    const t = new THREE.Mesh(rbox(0.13, 0.46, 0.12, 0.035), brakeMat); t.position.set(s * 0.845, 1.22, 2.575); body.add(t);
  }
  // Stiker logo NOKEN.ID di pintu bak dan pelat nomor.
  const logo = new THREE.TextureLoader().load('assets/noken-tailgate.png');
  logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 8;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.37), new THREE.MeshStandardMaterial({ map: logo, transparent: true, depthWrite: false, roughness: 0.4 }));
  decal.position.set(0, 1.29, 2.612); body.add(decal); // bidang menghadap +Z = ke belakang
  const plateMap = plateTex(), plateMat = new THREE.MeshStandardMaterial({ map: plateMap, roughness: 0.5, emissive: 0xfff3dc, emissiveMap: plateMap, emissiveIntensity: 0 }); // lampu pelat saat malam
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.15), plateMat);
  plate.position.set(0, 0.86, 2.647); body.add(plate);

  const wheels = [], frontPivots = [];
  for (const [s, z] of [[-1, PICKUP.arches[0]], [1, PICKUP.arches[0]], [-1, PICKUP.arches[1]], [1, PICKUP.arches[1]]]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.8, R, z); g.add(pivot);
    const w = new THREE.Mesh(mergeParts(wheelParts(R, 0.28, s, 28)), vertexMat); w.castShadow = true;
    pivot.add(w); wheels.push(w);
    if (z < 0) frontPivots.push(pivot);
  }
  const headlights = [-0.64, 0.64].map((x) => {
    const l = new THREE.SpotLight(0xfff1cf, 0, 120, 0.6, 0.6, 1.3);
    l.position.set(x, 0.96, -2.7); l.target.position.set(x * 2, -2, -22);
    g.add(l, l.target); return l;
  });
  g.add(contactShadow(1.9, 5.2));
  const cockpit = createCockpit(); body.add(cockpit.group);
  g.userData = { wheels, frontPivots, headlights, brakeMat, headMat, plateMat, body, cockpit, setCabin(on) { inCabin.value = +on; cockpit.group.visible = on; } };
  return g;
}

// Sinkronkan mesh dengan fisika.
export function syncCar(mesh, car, steer, brake, dt, offRoad = false) {
  const y = offRoad ? 0.02 : ROAD_Y;
  mesh.position.set(car.x, mesh.position.y + (y - mesh.position.y) * Math.min(1, dt * 8), car.z);
  mesh.rotation.y = car.heading;
  const u = mesh.userData;
  for (const w of u.wheels) w.rotation.x -= car.speed * dt / R;
  for (const p of u.frontPivots) p.rotation.y = steer * 0.5;
  // Suspensi: bodi mengangguk saat rem/gas dan miring saat menikung.
  const acc = dt > 0 ? (car.speed - (u.v ?? car.speed)) / dt : 0; u.v = car.speed;
  const k = Math.min(1, dt * 6), pitch = Math.max(-0.03, Math.min(0.03, acc * 0.003)), roll = Math.max(-0.045, Math.min(0.045, steer * car.speed * 0.0022));
  u.body.rotation.x += (pitch - u.body.rotation.x) * k; u.body.rotation.z += (-roll - u.body.rotation.z) * k;
  u.cockpit.update(dt, car, steer);
  u.plateMat.emissiveIntensity = u.night ? 0.4 : 0;
  u.brakeMat.emissiveIntensity = brake > 0 ? 5 : (u.night ? 1.2 : 0);
}
