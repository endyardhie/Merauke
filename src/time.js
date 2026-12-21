// Suasana waktu: pagi, senja, malam — langit, matahari/bulan, kabut, dan lampu malam.
import * as THREE from 'three';

const ORDER = ['pagi', 'senja', 'malam'];
export const TIME_LABEL = { pagi: 'Pagi cerah', senja: 'Senja di pesisir', malam: 'Malam' };
const PRESETS = {
  pagi: { top: 0x5aa7e6, hor: 0xcfe8f7, sun: 0xfff3df, int: 2.6, dir: [0.55, 0.8, 0.2], fog: 0xcfe0ea, near: 250, far: 900, hemiSky: 0xdcefff, hemiGround: 0x6b5a3a, hemiInt: 1.4, night: 0, disc: 0xfff6d0 },
  senja: { top: 0x2c3e78, hor: 0xf08a3c, sun: 0xff9a4d, int: 1.6, dir: [-0.85, 0.14, 0.5], fog: 0xe39a6a, near: 200, far: 750, hemiSky: 0xf2a679, hemiGround: 0x4a3a40, hemiInt: 0.9, night: 0.4, disc: 0xffb36b },
  malam: { top: 0x05070f, hor: 0x1a2238, sun: 0x8aa4ff, int: 0.25, dir: [0.3, 0.75, -0.5], fog: 0x0b1020, near: 120, far: 600, hemiSky: 0x3a4a78, hemiGround: 0x101018, hemiInt: 0.35, night: 1, disc: 0xe8eeff },
};
const COLOR_KEYS = ['top', 'hor', 'sun', 'fog', 'hemiSky', 'hemiGround', 'disc'];
const NUM_KEYS = ['int', 'near', 'far', 'hemiInt', 'night'];

function toState(p) {
  const s = { dir: new THREE.Vector3(...p.dir).normalize() };
  for (const k of COLOR_KEYS) s[k] = new THREE.Color(p[k]);
  for (const k of NUM_KEYS) s[k] = p[k];
  return s;
}

export function createTimeOfDay(scene, sun, hemi, refs) {
  const { nightMaterials = [], lampPositions = [], carMesh, camera } = refs;
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(hor, top, pow(h, 0.55)), 1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 24, 12), skyMat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  const discMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(28, 24), discMat);
  scene.add(sky, disc);
  scene.background = null;

  // Lampu jalan: tiang + bohlam (instanced) dan 6 PointLight terdekat yang benar-benar menyala.
  const n = lampPositions.length;
  const pole = new THREE.CylinderGeometry(0.1, 0.14, 7, 5); pole.translate(0, 3.5, 0);
  const bulbGeo = new THREE.SphereGeometry(0.35, 8, 6); bulbGeo.translate(0, 7.1, 0);
  const bulbMat = new THREE.MeshLambertMaterial({ color: 0xdddddd, emissive: 0xffd9a0, emissiveIntensity: 0 });
  const poles = new THREE.InstancedMesh(pole, new THREE.MeshLambertMaterial({ color: 0x6d7378 }), Math.max(1, n));
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, Math.max(1, n));
  const o = new THREE.Object3D();
  lampPositions.forEach(([x, z], i) => { o.position.set(x, 0, z); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); bulbs.setMatrixAt(i, o.matrix); });
  poles.count = bulbs.count = n;
  poles.computeBoundingSphere(); bulbs.computeBoundingSphere();
  scene.add(poles, bulbs);
  const lamps = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffc98a, 0, 28, 1.6); scene.add(l); return l; });
  const lampAt = [Infinity, Infinity];
  let lampTimer = 0;

  let name = 'pagi', from = toState(PRESETS.pagi), to = from, cur = toState(PRESETS.pagi), t = 1;
  const apply = () => {
    skyMat.uniforms.top.value.copy(cur.top); skyMat.uniforms.hor.value.copy(cur.hor);
    sun.color.copy(cur.sun); sun.intensity = cur.int;
    scene.fog.color.copy(cur.fog); scene.fog.near = cur.near; scene.fog.far = cur.far;
    hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiInt;
    discMat.color.copy(cur.disc);
    const nl = cur.night;
    for (const m of nightMaterials) m.emissiveIntensity = nl * 1.2;
    bulbMat.emissiveIntensity = nl * 1.5;
    for (const l of lamps) l.intensity = nl * 14;
    if (carMesh) {
      const on = nl >= 0.3;
      for (const h of carMesh.userData.headlights) h.intensity = on ? 250 + nl * 250 : 0;
      carMesh.userData.headMat.emissiveIntensity = on ? 1.5 : 0.2;
      carMesh.userData.night = on;
    }
  };
  apply();

  return {
    get current() { return name; },
    get nightLevel() { return cur.night; },
    set(next, instant = false) {
      if (!PRESETS[next]) return;
      name = next; from = cur; to = toState(PRESETS[next]); t = instant ? 1 : 0;
      cur = { dir: from.dir.clone() };
      for (const k of COLOR_KEYS) cur[k] = from[k].clone();
      for (const k of NUM_KEYS) cur[k] = from[k];
      if (instant) { cur = toState(PRESETS[next]); apply(); }
    },
    next() { const n2 = ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]; this.set(n2); return n2; },
    update(dt, fx, fz) {
      if (t < 1) {
        t = Math.min(1, t + dt / 2);
        const e = t * t * (3 - 2 * t);
        for (const k of COLOR_KEYS) cur[k].copy(from[k]).lerp(to[k], e);
        for (const k of NUM_KEYS) cur[k] = from[k] + (to[k] - from[k]) * e;
        cur.dir.copy(from.dir).lerp(to.dir, e).normalize();
        apply();
      }
      sun.position.set(fx + cur.dir.x * 300, cur.dir.y * 300, fz + cur.dir.z * 300);
      sun.target.position.set(fx, 0, fz);
      sky.position.copy(camera.position);
      disc.position.copy(camera.position).addScaledVector(cur.dir, 800);
      disc.lookAt(camera.position);
      if (cur.night > 0 && (lampTimer -= dt) <= 0 && n && Math.hypot(fx - lampAt[0], fz - lampAt[1]) > 15) {
        lampTimer = 0.5; lampAt[0] = fx; lampAt[1] = fz;
        const near = lampPositions.map((p, i) => [Math.hypot(p[0] - fx, p[1] - fz), i]).sort((a, b) => a[0] - b[0]).slice(0, lamps.length);
        near.forEach(([, i], k) => lamps[k].position.set(lampPositions[i][0], 6.8, lampPositions[i][1]));
      }
    },
  };
}
