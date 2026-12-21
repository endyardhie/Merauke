// Model pikap double cabin (gaya Hilux) dari kotak-kotak. Depan = -Z.
import * as THREE from 'three';

const R = 0.43; // jari-jari roda

export function createCarMesh(color = 0xf3f3f0) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x777777 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x18222c, shininess: 120, specular: 0x99aabb });
  const black = new THREE.MeshLambertMaterial({ color: 0x1b1b1d });
  const trim = new THREE.MeshLambertMaterial({ color: 0x2c2d30 });
  const chrome = new THREE.MeshPhongMaterial({ color: 0xc9ccd1, shininess: 90 });
  const box = (w, h, l, m, x, y, z, rx = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m);
    b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = true; g.add(b); return b;
  };
  // bodi bawah (pintu & sisi bak), kap mesin, kabin
  box(1.84, 0.5, 5.2, paint, 0, 0.83, 0);                    // bodi utama y 0.58–1.08
  box(1.8, 0.12, 1.75, paint, 0, 1.11, -1.72, -0.05);         // kap mesin agak menurun ke depan
  box(1.66, 0.52, 2.05, glass, 0, 1.36, -0.02);               // kaca samping kabin
  box(1.6, 0.62, 0.08, glass, 0, 1.36, -1.18, 0.55);           // kaca depan miring ke belakang
  box(1.6, 0.42, 0.06, glass, 0, 1.36, 1.0);                  // kaca belakang
  box(1.62, 0.1, 1.95, paint, 0, 1.66, 0.02);                 // atap
  for (const s of [-1, 1]) {
    box(0.06, 0.52, 0.12, paint, s * 0.82, 1.36, 0.02);       // pilar B: tanda 4 pintu
    box(0.06, 0.52, 0.1, paint, s * 0.82, 1.36, 0.98);        // pilar C
    box(0.02, 0.42, 0.02, trim, s * 0.925, 0.86, 0.0);        // garis pintu
    box(0.02, 0.42, 0.02, trim, s * 0.925, 0.86, -1.02);
    box(0.02, 0.42, 0.02, trim, s * 0.925, 0.86, 1.0);
    box(0.05, 0.03, 0.2, chrome, s * 0.93, 0.98, -0.62);      // gagang pintu
    box(0.05, 0.03, 0.2, chrome, s * 0.93, 0.98, 0.4);
    box(0.22, 0.14, 0.1, black, s * 1.0, 1.28, -0.98);        // spion
    box(0.12, 0.07, 3.0, black, s * 0.98, 0.5, -0.05);        // tangga samping
    box(0.1, 0.42, 0.08, black, s * 0.84, 1.29, 1.12);        // tiang sport bar
    for (const z of [-1.62, 1.55]) box(0.14, 0.12, 1.0, black, s * 0.97, 0.92, z); // spakbor di atas roda
  }
  // bak belakang terbuka
  box(1.62, 0.04, 1.4, trim, 0, 1.06, 1.78);                  // lantai bak
  for (const s of [-1, 1]) box(0.08, 0.42, 1.5, paint, s * 0.88, 1.29, 1.82); // dinding bak
  box(1.84, 0.42, 0.08, paint, 0, 1.29, 2.56);                // pintu bak (tailgate)
  // stiker logo NOKEN.ID di pintu bak (sisi belakang)
  const logo = new THREE.TextureLoader().load('assets/noken-tailgate.png');
  logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 4;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.384), new THREE.MeshLambertMaterial({ map: logo, transparent: true, alphaTest: 0.1 }));
  decal.position.set(0, 1.29, 2.602); g.add(decal); // bidang menghadap +Z = ke belakang
  box(1.6, 0.06, 0.08, black, 0, 1.5, 1.12);                  // palang sport bar
  // depan: gril, lampu, bemper
  box(1.3, 0.34, 0.06, black, 0, 0.88, -2.6);
  box(1.3, 0.05, 0.07, chrome, 0, 0.98, -2.61);
  box(1.3, 0.05, 0.07, chrome, 0, 0.8, -2.61);
  box(1.92, 0.22, 0.2, trim, 0, 0.55, -2.62);                 // bemper depan
  box(1.1, 0.06, 0.5, black, 0, 0.38, -2.45);                 // pelindung bawah
  // belakang: bemper bertangga
  box(1.92, 0.18, 0.22, chrome, 0, 0.55, 2.66);
  const headMat = new THREE.MeshLambertMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.2 });
  const brakeMat = new THREE.MeshLambertMaterial({ color: 0x7a0d0d, emissive: 0xff2020, emissiveIntensity: 0 });
  for (const s of [-1, 1]) {
    box(0.3, 0.16, 0.08, headMat, s * 0.76, 0.96, -2.6);      // lampu depan
    box(0.08, 0.46, 0.06, brakeMat, s * 0.86, 1.1, 2.6);      // lampu belakang tegak
  }
  // roda besar, velg perak
  const wheelGeo = new THREE.CylinderGeometry(R, R, 0.34, 16); wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1e1e1e });
  const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.36, 10); rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.37, 0.06, 0.44);
  const wheels = [], frontPivots = [];
  for (const [x, z] of [[-0.86, -1.62], [0.86, -1.62], [-0.86, 1.55], [0.86, 1.55]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, R, z); g.add(pivot);
    const w = new THREE.Mesh(wheelGeo, wheelMat); w.castShadow = true;
    w.add(new THREE.Mesh(rimGeo, chrome));
    const spoke = new THREE.Mesh(spokeGeo, trim); w.add(spoke);   // jari-jari agar putaran terlihat
    const spoke2 = spoke.clone(); spoke2.rotation.x = Math.PI / 2; w.add(spoke2);
    pivot.add(w); wheels.push(w);
    if (z < 0) frontPivots.push(pivot);
  }
  const headlights = [-0.76, 0.76].map((x) => {
    const l = new THREE.SpotLight(0xfff1cf, 0, 120, 0.6, 0.45, 1.3);
    l.position.set(x, 0.96, -2.55); l.target.position.set(x * 2, -2, -22);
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
  for (const w of u.wheels) w.rotation.x -= car.speed * dt / R;
  for (const p of u.frontPivots) p.rotation.y = steer * 0.5;
  u.brakeMat.emissiveIntensity = brake > 0 ? 2 : (u.night ? 0.6 : 0);
}
