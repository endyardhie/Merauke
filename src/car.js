// Model mobil dari kotak: bodi, kabin, 4 roda, lampu.
import * as THREE from 'three';

export function createCarMesh(color = 0xd23b2f) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color, shininess: 60 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x1d2a36, shininess: 100 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const box = (w, h, l, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  box(1.8, 0.62, 4.2, paint, 0, 0.66, 0);                 // bodi
  box(1.62, 0.58, 2.1, glass, 0, 1.26, 0.25);            // kabin kaca
  box(1.5, 0.08, 1.9, paint, 0, 1.58, 0.25);             // atap
  box(1.84, 0.2, 0.25, dark, 0, 0.45, -2.12);            // bumper depan
  box(1.84, 0.2, 0.25, dark, 0, 0.45, 2.12);             // bumper belakang
  const headMat = new THREE.MeshLambertMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.2 });
  const brakeMat = new THREE.MeshLambertMaterial({ color: 0x7a0d0d, emissive: 0xff2020, emissiveIntensity: 0 });
  for (const s of [-1, 1]) { box(0.42, 0.16, 0.06, headMat, s * 0.62, 0.78, -2.11); box(0.42, 0.14, 0.06, brakeMat, s * 0.62, 0.8, 2.11); }

  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 14); wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
  const hubGeo = new THREE.BoxGeometry(0.32, 0.1, 0.5);
  const hubMat = new THREE.MeshLambertMaterial({ color: 0xbbbbbb });
  const wheels = [], frontPivots = [];
  for (const [x, z] of [[-0.86, -1.35], [0.86, -1.35], [-0.86, 1.35], [0.86, 1.35]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.36, z); g.add(pivot);
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat); w.add(hub); // jari-jari agar putaran terlihat
    pivot.add(w); wheels.push(w);
    if (z < 0) frontPivots.push(pivot);
  }
  const headlights = [-0.62, 0.62].map((x) => {
    const l = new THREE.SpotLight(0xfff1cf, 0, 120, 0.6, 0.45, 1.3);
    l.position.set(x, 0.8, -2.0); l.target.position.set(x * 2, -2, -22);
    g.add(l, l.target); return l;
  });
  g.userData = { wheels, frontPivots, headlights, brakeMat, headMat };
  return g;
}

// Sinkronkan mesh dengan fisika.
export function syncCar(mesh, car, steer, brake, dt) {
  mesh.position.set(car.x, 0, car.z);
  mesh.rotation.y = car.heading;
  const u = mesh.userData;
  for (const w of u.wheels) w.rotation.x -= car.speed * dt / 0.36;
  for (const p of u.frontPivots) p.rotation.y = steer * 0.5;
  u.brakeMat.emissiveIntensity = brake > 0 ? 2 : (u.night ? 0.6 : 0);
}
