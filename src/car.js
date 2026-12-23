// Kendaraan pemain: pikap double cabin (gaya Hilux), motor, atau truk boks. Depan = -Z.
import * as THREE from 'three';
import { mergeParts, surfMaterial, vertexMat, B } from './parts.js';
import { PICKUP, S, TRIM_COLOR, MOTOR_WHEELS, bodyParts, faceParts, bedParts, truckParts, motorParts, wheelParts, rbox } from './vehicles.js';
import { item } from './shop.js';
import { blobTex } from './surface.js';
import { createCockpit, EYE } from './cockpit.js';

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

const both = (geo, color, surf, x, y, z, extra = {}) => [-1, 1].map((s) => ({ geo, color, surf, x: s * x, y, z, ...extra }));
const K = 0x111113, C = 0xd4d7db, WHITE = 0xf6f6f4, RIDER = { skin: 0x5a3a26, shirt: 0x263238, pants: 0x37474f };
const noLamps = (parts) => parts.filter((p) => p.surf !== S.head && p.surf !== S.tail); // lampu pemain punya material sendiri

// Tiap kendaraan pemain (kunci = id di shop.js). Titik dalam koordinat lokal, depan = -Z.
// eye/look: mata pengemudi dan arah pandangnya; hide: kotak bodi yang tidak digambar saat melihat dari mata itu; cab: geser kabin dari pikap (tanpa cab = terbuka);
// dry: ruang kedap hujan [z depan, z belakang, tinggi]; cam: jarak ×, tinggi +, titik lihat; size: panjang, tinggi; roof: letak logo [x, y, z, putaran, lebar].
const MODELS = {
  pikap: {
    parts: (paint) => [
      ...bodyParts(PICKUP, paint).parts, ...bedParts(paint),
      ...faceParts(PICKUP, { grille: [0.86, 0.26], bumper: TRIM_COLOR, lamps: false, plateY: 0.86 }),
      ...both(rbox(0.12, 0.05, 2.0, 0.02), K, S.trim, 0.96, 0.43, -0.05),                 // tangga samping
      ...PICKUP.arches.flatMap((z) => both(new THREE.TorusGeometry(PICKUP.r + 0.1, 0.035, 6, 18, Math.PI), TRIM_COLOR, S.trim, 0.925, PICKUP.r, z, { ry: Math.PI / 2 })), // bibir fender hitam
      ...both(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), K, S.trim, 0.72, 1.52, 1.12, { rx: 0.25 }), // sport bar
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 1.44, 8), color: K, surf: S.trim, y: 1.76, z: 1.18, rz: Math.PI / 2 },
      ...both(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 6), K, S.trim, 0.66, 1.82, 0.15, { rx: Math.PI / 2 }), // rel atap
      { geo: rbox(1.3, 0.02, 0.5, 0.01), color: paint, surf: S.paint, y: 1.155, z: -1.6, rx: -0.05 },  // tonjolan kap
      { geo: new THREE.CylinderGeometry(0.004, 0.008, 0.7, 5), color: K, surf: S.trim, x: -0.62, y: 2.08, z: -0.2, rx: 0.4 }, // antena
      { geo: B(1.1, 0.02, 0.02), color: K, surf: S.trim, y: 1.2, z: -1.06, ry: 0.05 },     // wiper
      { geo: new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), color: C, surf: S.chrome, x: 0.6, y: 0.36, z: 2.6, rx: Math.PI / 2 }, // knalpot
      { geo: B(0.5, 0.03, 0.02), color: C, surf: S.chrome, y: 0.98, z: 2.625 },
      ...(new THREE.Color(paint).getHSL({}).l < 0.6 ? [{ geo: rbox(1.62, 0.43, 0.012, 0.03), color: WHITE, surf: S.plate, y: 1.29, z: 2.607 }] : []), // cat gelap: alas putih supaya logo terbaca
    ],
    heads: [...both(rbox(0.42, 0.17, 0.2, 0.06), 0, undefined, 0.64, 0.94, -2.55).map((p) => ({ ...p, ry: -Math.sign(p.x) * 0.24 })), ...both(new THREE.SphereGeometry(0.06, 14, 10), 0, undefined, 0.61, 0.94, -2.635)],
    tails: both(rbox(0.13, 0.46, 0.12, 0.035), 0, undefined, 0.845, 1.22, 2.575),
    beams: [[-0.64, 0.96, -2.7], [0.64, 0.96, -2.7]], r: PICKUP.r, wheels: PICKUP.arches.flatMap((z) => [[-0.8, z, 0.28], [0.8, z, 0.28]]),
    plate: [0, 0.86, 2.647, 0.5], logos: [[0, 1.29, 2.618, 0, 1.5]], shadow: [1.9, 5.2], size: [5.4, 1.9], cam: [1, 0, 1.2],
    eye: EYE, look: [EYE[0] * 0.75, 0.55, -12], hide: [[-0.9, -9, -1.04], [0.9, 9, 1.3]], cab: [0, 0, 0], dry: [-1.35, 1.4, 1.95],
  },
  motor: {
    parts: (paint) => [
      ...noLamps(motorParts(paint, RIDER, paint)),
      { geo: rbox(0.44, 0.36, 0.42, 0.04), color: WHITE, surf: S.plate, y: 1.05, z: 0.6 }, { geo: rbox(0.46, 0.05, 0.44, 0.02), color: 0xf2287a, surf: S.trim, y: 1.2, z: 0.6 }, // kotak antar
    ],
    heads: [{ geo: rbox(0.18, 0.11, 0.06, 0.025), y: 0.98, z: -0.6 }], tails: [{ geo: B(0.16, 0.06, 0.04), y: 0.74, z: 0.8 }, { geo: B(0.06, 0.04, 0.2), y: 0.74, z: 0.7 }],
    beams: [[-0.05, 0.98, -0.75], [0.05, 0.98, -0.75]], r: 0.29, wheels: MOTOR_WHEELS.map((z) => [0, z, 0.1]), lean: true,
    plate: [0, 0.63, 0.83, 0.26], logos: [[0, 1.02, 0.813, 0, 0.38], [0.223, 1.02, 0.6, Math.PI / 2, 0.36], [-0.223, 1.02, 0.6, -Math.PI / 2, 0.36]], shadow: [0.3, 1.7], size: [2.1, 1.9], cam: [0.72, -0.35, 1.2],
    eye: [0, 1.72, 0.32], look: [0, -0.6, -12], hide: [[-0.5, 0.95, -0.08], [0.5, 9, 0.5]],
  },
  truk: {
    parts: (paint) => [
      ...noLamps(truckParts(paint, WHITE)),
      { geo: B(0.02, 2.0, 0.02), color: 0x8d9296, surf: S.trim, y: 2.05, z: 3.21 }, ...both(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 6), 0x9aa0a4, S.chrome, 0.16, 2.05, 3.22), // pintu boks
      ...both(B(0.5, 0.36, 0.02), K, S.rubber, 0.86, 0.42, 2.45),                            // karet lumpur
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), color: C, surf: S.chrome, x: -0.7, y: 0.5, z: 2.95, rx: Math.PI / 2 },
      { geo: B(0.6, 0.2, 0.02), color: K, surf: S.trim, y: 0.86, z: 3.2 },
    ],
    heads: both(rbox(0.36, 0.2, 0.16, 0.05), 0, undefined, 0.68, 0.92, -3.335).map((p) => ({ ...p, ry: -Math.sign(p.x) * 0.22 })), tails: both(B(0.24, 0.14, 0.05), 0, undefined, 0.88, 0.8, 3.21),
    beams: [[-0.68, 0.95, -3.5], [0.68, 0.95, -3.5]], r: 0.45, wheels: [[-0.86, -2.6, 0.28], [0.86, -2.6, 0.28], [-0.8, 1.9, 0.46], [0.8, 1.9, 0.46]],
    plate: [0, 0.86, 3.215, 0.5], logos: [[0, 2.35, 3.235, 0, 1.9], [1.12, 2.15, 0.95, Math.PI / 2, 3.7], [-1.12, 2.15, 0.95, -Math.PI / 2, 3.7]], shadow: [2.2, 6.5], size: [6.7, 3.2], cam: [1.5, 1.7, 2],
    eye: [EYE[0], EYE[1] + 0.42, EYE[2] - 2.28], look: [EYE[0] * 0.75, 0.97, -14.3], hide: [[-0.97, -9, -3.7], [0.97, 9, -1.35]], cab: [0, 0.42, -2.28], dry: [-3.6, -1.3, 2.3],
  },
};

// look: { vehicle, paint, wheel } — id dari shop.js. userData.dress(look) mengganti kendaraan, cat, atau velg kapan saja.
export function createCarMesh(look) {
  const g = new THREE.Group(), u = g.userData;
  // Saat kamera di mata pengemudi, bagian bodi di sekitarnya tidak digambar supaya pandangan bersih.
  const paint = surfMaterial(THREE.MeshPhysicalMaterial, { clearcoat: 1, clearcoatRoughness: 0.04 }), hide = { inCabin: { value: 0 }, hideA: { value: new THREE.Vector3() }, hideB: { value: new THREE.Vector3() } }, base = paint.onBeforeCompile;
  paint.onBeforeCompile = (sh) => {
    base(sh); Object.assign(sh.uniforms, hide);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar; uniform float inCabin; uniform vec3 hideA, hideB;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (inCabin > 0.5 && all(greaterThan(vCar, hideA)) && all(lessThan(vCar, hideB))) discard;');
  };
  paint.customProgramCacheKey = () => 'surf-car';
  // Lampu, stiker, dan pelat menempel di `body`, bukan di `g`: bodi mengangguk saat digas dan bisa menelan yang tidak ikut bergerak.
  // Lampu utama & rem punya material sendiri karena menyala menurut waktu dan rem.
  const headMat = new THREE.MeshStandardMaterial({ color: 0x222a31, roughness: 0.05, metalness: 0.7, emissive: 0xfff2d0, emissiveIntensity: 0.2 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x8c0c10, roughness: 0.15, emissive: 0xff1a12, emissiveIntensity: 0 });
  const logo = new THREE.TextureLoader().load('assets/noken-tailgate.png'); logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 8;
  const logoMat = new THREE.MeshStandardMaterial({ map: logo, transparent: true, depthWrite: false, roughness: 0.4 });
  const plateMap = plateTex(), plateMat = new THREE.MeshStandardMaterial({ map: plateMap, roughness: 0.5, emissive: 0xfff3dc, emissiveMap: plateMap, emissiveIntensity: 0 }); // lampu pelat saat malam
  const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  const cockpit = createCockpit(), headlights = [0, 1].map(() => { const l = new THREE.SpotLight(0xfff1cf, 0, 120, 0.6, 0.6, 1.3); g.add(l, l.target); return l; }); // jumlah lampu tetap: shader tidak perlu disusun ulang
  let worn = null; // isi yang diganti saat ganti kendaraan
  const dress = ({ vehicle, paint: paintId, wheel }) => {
    if (worn) { worn.traverse((o) => { if (o !== cockpit.group && o.isMesh && !cockpitMeshes.has(o)) o.geometry.dispose(); }); g.remove(worn); }
    worn = new THREE.Group(); g.add(worn);
    const m = MODELS[vehicle], rim = item('wheel', wheel), body = mesh(worn, mergeParts(m.parts(item('paint', paintId).color)), paint);
    body.castShadow = true; body.receiveShadow = true;
    mesh(body, mergeParts(m.heads), headMat); mesh(body, mergeParts(m.tails), brakeMat);
    mesh(body, new THREE.PlaneGeometry(m.plate[3], m.plate[3] * 0.3), plateMat, ...m.plate.slice(0, 3));
    for (const [x, y, z, ry, w] of m.logos) mesh(body, new THREE.PlaneGeometry(w, w * 256 / 1040), logoMat, x, y, z).rotation.y = ry; // bidang menghadap +Z = ke belakang
    const wheels = [], frontPivots = [];
    for (const [x, z, w] of m.wheels) {
      const pivot = new THREE.Group(); pivot.position.set(x, m.r, z); (m.lean ? body : worn).add(pivot); // motor: roda ikut miring
      const tyre = mesh(pivot, mergeParts(wheelParts(m.r, w, Math.sign(x) || 1, 28, rim)), vertexMat); tyre.castShadow = true;
      if (!x) mesh(pivot, tyre.geometry, vertexMat).rotation.y = Math.PI; // velg motor terlihat dari dua sisi
      wheels.push(...pivot.children); if (z < 0) frontPivots.push(pivot);
    }
    headlights.forEach((l, i) => { const [x, y, z] = m.beams[i]; l.position.set(x, y, z); l.target.position.set(x * 2, -2, z - 19.3); });
    worn.add(contactShadow(...m.shadow));
    if (m.cab) cockpit.group.position.set(...m.cab);
    body.add(cockpit.group);
    hide.hideA.value.set(...m.hide[0]); hide.hideB.value.set(...m.hide[1]);
    Object.assign(u, { wheels, frontPivots, body, v: undefined, r: m.r, lean: !!m.lean, eye: m.eye, look: m.look, cam: m.cam, size: m.size, closed: !!m.cab, dry: m.dry || [0, 0, -1] });
    u.setCabin(!!hide.inCabin.value);
  };
  const cockpitMeshes = new Set(); cockpit.group.traverse((o) => cockpitMeshes.add(o));
  Object.assign(u, { headlights, brakeMat, headMat, plateMat, cockpit, dress, setCabin(on) { hide.inCabin.value = +on; cockpit.group.visible = on && u.closed; } });
  dress(look);
  return g;
}

// Sinkronkan mesh dengan fisika.
export function syncCar(mesh, car, steer, brake, dt, offRoad = false) {
  const y = offRoad ? 0.02 : ROAD_Y;
  mesh.position.set(car.x, mesh.position.y + (y - mesh.position.y) * Math.min(1, dt * 8), car.z);
  mesh.rotation.y = car.heading;
  const u = mesh.userData;
  for (const w of u.wheels) w.rotation.x += (w.rotation.y ? 1 : -1) * car.speed * dt / u.r;
  for (const p of u.frontPivots) p.rotation.y = steer * 0.5;
  // Suspensi: bodi mengangguk saat rem/gas dan miring ke luar saat menikung; motor rebah ke dalam.
  const acc = dt > 0 ? (car.speed - (u.v ?? car.speed)) / dt : 0; u.v = car.speed;
  const k = Math.min(1, dt * 6), pitch = Math.max(-0.03, Math.min(0.03, acc * 0.003)), roll = u.lean ? -Math.max(-0.5, Math.min(0.5, steer * car.speed * 0.035)) : Math.max(-0.045, Math.min(0.045, steer * car.speed * 0.0022));
  u.body.rotation.x += (pitch - u.body.rotation.x) * k; u.body.rotation.z += (-roll - u.body.rotation.z) * k;
  u.cockpit.update(dt, car, steer);
  u.plateMat.emissiveIntensity = u.night ? 0.4 : 0;
  u.brakeMat.emissiveIntensity = brake > 0 ? 5 : (u.night ? 1.2 : 0);
}
