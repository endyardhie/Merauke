// Suasana waktu: pagi, senja, malam — langit, matahari/bulan, kabut, dan lampu malam.
import * as THREE from 'three';
import { glowTex } from './surface.js';
import { instanced } from './world.js';
import { mergeParts } from './parts.js';

const ORDER = ['pagi', 'senja', 'malam'];
export const TIME_LABEL = { pagi: 'Pagi cerah', senja: 'Senja di pesisir', malam: 'Malam' };
const PRESETS = {
  pagi: { top: 0x2f6fb8, hor: 0xb9d3e6, sun: 0xfff0d6, int: 3.6, dir: [0.6, 0.62, 0.35], fog: 0xb9cfde, near: 180, far: 950, ground: 0x6f7350, env: 0.8, night: 0, cloud: 0xffffff, shade: 0x93a3b5, cover: 0.5, exp: 1.05 },
  senja: { top: 0x2a3f78, hor: 0xf0935a, sun: 0xff8a45, int: 3.0, dir: [-0.85, 0.16, 0.5], fog: 0xcf8f70, near: 120, far: 850, ground: 0x4a3c34, env: 0.8, night: 0.4, cloud: 0xffb98a, shade: 0x5a4a6a, cover: 0.42, exp: 1.0 },
  malam: { top: 0x03060f, hor: 0x141d33, sun: 0x9db4ff, int: 0.35, dir: [0.3, 0.75, -0.5], fog: 0x0c1222, near: 80, far: 650, ground: 0x0a0c12, env: 1.2, night: 1, cloud: 0x2a3348, shade: 0x0a0e1a, cover: 0.55, exp: 1.15 },
};
const COLOR_KEYS = ['top', 'hor', 'sun', 'fog', 'ground', 'cloud', 'shade'];
const NUM_KEYS = ['int', 'near', 'far', 'env', 'night', 'cover', 'exp'];

function toState(p) {
  const s = { dir: new THREE.Vector3(...p.dir).normalize() };
  for (const k of COLOR_KEYS) s[k] = new THREE.Color(p[k]);
  for (const k of NUM_KEYS) s[k] = p[k];
  return s;
}

export function createTimeOfDay(renderer, scene, sun, refs) {
  const { nightMaterials = [], lampPositions = [], carMesh, camera, nightUniform } = refs;
  // Langit: gradasi atmosfer, cahaya sekitar matahari, awan bergerak, dan bintang di malam hari.
  const U = Object.fromEntries([...['top', 'hor', 'sun', 'ground', 'cloud', 'shade'].map((k) => [k, { value: new THREE.Color() }]), ['dir', { value: new THREE.Vector3() }], ['night', { value: 0 }], ['cover', { value: 0.5 }], ['time', { value: 0 }], ['disc', { value: 1 }]]);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top, hor, sun, ground, cloud, shade, dir; uniform float night, cover, time, disc; varying vec3 vP;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= 0.5; } return s; }
      void main(){
        vec3 v = normalize(vP); float h = max(v.y, 0.0), s = max(dot(v, dir), 0.0);
        vec3 c = mix(hor, top, pow(h, 0.48));
        c += sun * (0.28 * pow(s, 6.0) + 0.5 * pow(s, 60.0)) * (1.0 - 0.85 * night);
        if (v.y > 0.02) {
          vec2 q = v.xz / (v.y + 0.12) * 1.5 + time * 0.004;
          float n = fbm(q), d = smoothstep(1.0 - cover, 1.18 - cover * 0.8, n + 0.12 * fbm(q * 3.0)) * smoothstep(0.02, 0.18, v.y);
          float lit = clamp(0.55 + 1.6 * (n - fbm(q + dir.xz * 0.22)), 0.0, 1.0); // sisi awan yang menghadap matahari lebih terang
          if (night > 0.3) { vec2 g = v.xz / (v.y + 0.3) * 90.0; float st = step(0.985, h21(floor(g))) * smoothstep(0.45, 0.0, length(fract(g) - 0.5)); c += st * (night - 0.3) * (1.0 - d) * disc; }
          c = mix(c, mix(shade, cloud + sun * 0.12 * pow(s, 4.0), lit), d * 0.88);
          c += disc * sun * smoothstep(0.9993, 0.9997, s) * 12.0 * (1.0 - d * 0.8);
        }
        c = mix(c, ground, smoothstep(0.0, -0.12, v.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 16), skyMat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);
  // Cahaya sekitar & pantulan diambil dari langit yang sama (peta lingkungan).
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat); envScene.add(envSky);
  let env = null;
  const bakeEnv = () => { const d = U.disc.value; U.disc.value = 0; const next = pmrem.fromScene(envScene, 0.01, 0.1, 100); U.disc.value = d; scene.environment = next.texture; env?.dispose(); env = next; };

  // Lampu jalan: tiang + bohlam (instanced) dan 4 PointLight terdekat yang benar-benar menyala.
  const n = lampPositions.length;
  const metal = new THREE.MeshStandardMaterial({ color: 0x8b9196, roughness: 0.5, metalness: 0.7 });
  const pole = mergeParts([
    { geo: new THREE.CylinderGeometry(0.07, 0.13, 7.4, 8), y: 3.7 },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 0.5, 8), y: 0.25 },
    { geo: new THREE.CylinderGeometry(0.045, 0.06, 2.1, 6), y: 7.6, z: -0.98, rx: Math.PI / 2 + 0.2 },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.8), y: 7.8, z: -2.15, rx: 0.08 },
  ]);
  const bulbGeo = new THREE.BoxGeometry(0.22, 0.04, 0.6); bulbGeo.translate(0, 7.73, -2.15);
  const bulbMat = new THREE.MeshLambertMaterial({ color: 0xdddddd, emissive: 0xffd9a0, emissiveIntensity: 0 });
  const glowPos = new Float32Array(n * 3);
  lampPositions.forEach(([x, z, a], i) => glowPos.set([x - Math.sin(a) * 2.15, 7.7, z - Math.cos(a) * 2.15], i * 3));
  const place = (o, [x, z, a]) => { o.position.set(x, 0, z); o.rotation.y = a; };
  const bulbs = instanced(bulbGeo, bulbMat, lampPositions, place); for (const b of bulbs) b.castShadow = false;
  const glowMat = new THREE.PointsMaterial({ map: glowTex(), color: 0xffcf8f, size: 5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const glows = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(glowPos, 3)), glowMat);
  scene.add(...instanced(pole, metal, lampPositions, place), ...bulbs, glows);
  const lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffc98a, 0, 34, 1.5); scene.add(l); return l; });
  const lampAt = [Infinity, Infinity];
  let lampTimer = 0, bakeTimer = 0;

  let name = 'pagi', from = toState(PRESETS.pagi), to = from, cur = toState(PRESETS.pagi), t = 1;
  // Hujan: warna langit memudar ke abu-abu mendung, matahari tertutup, kabut mendekat.
  let rain = 0, rainBaked = 0; const gray = new THREE.Color();
  const dull = (c, dark) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(gray.setRGB(l * 0.94, l, l * 1.08), 0.82 * rain).multiplyScalar(1 - dark * rain); };
  const mix = (a, b) => a + (b - a) * rain;
  const apply = () => {
    for (const [k, dark] of [['top', 0.1], ['hor', 0.22], ['sun', 0], ['ground', 0.3], ['cloud', 0.5], ['shade', 0.25]]) dull(U[k].value.copy(cur[k]), dark);
    U.night.value = cur.night; U.cover.value = mix(cur.cover, 1.15); U.dir.value.copy(cur.dir); U.disc.value = 1 - rain;
    dull(sun.color.copy(cur.sun), 0); sun.intensity = cur.int * mix(1, 0.22);
    dull(scene.fog.color.copy(cur.fog), 0.24); scene.fog.near = mix(cur.near, 25); scene.fog.far = mix(cur.far, 430);
    scene.environmentIntensity = cur.env * mix(1, 1.45);
    const nl = Math.max(cur.night, rain * 0.35); // mendung: lampu warung, rumah, dan mobil mulai menyala
    for (const m of nightMaterials) m.emissiveIntensity = nl * 1.2;
    bulbMat.emissiveIntensity = cur.night * 6; glowMat.opacity = cur.night * 0.8; glows.visible = cur.night > 0.05;
    for (const l of lamps) { l.intensity = cur.night * 90; l.visible = nl > 0.02; } // siang: lampu mati tidak ikut dihitung shader
    if (nightUniform) nightUniform.value = nl;
    if (carMesh) {
      const on = nl >= 0.2;
      for (const h of carMesh.userData.headlights) { h.intensity = on ? 250 + nl * 250 : 0; h.visible = nl > 0.02; }
      carMesh.userData.headMat.emissiveIntensity = on ? 1.5 : 0.2;
      carMesh.userData.night = on;
    }
  };
  apply(); bakeEnv();

  return {
    get current() { return name; },
    get nightLevel() { return cur.night; },
    set(next, instant = false) {
      if (!PRESETS[next]) return;
      name = next; from = cur; to = toState(PRESETS[next]); t = instant ? 1 : 0;
      cur = { dir: from.dir.clone() };
      for (const k of COLOR_KEYS) cur[k] = from[k].clone();
      for (const k of NUM_KEYS) cur[k] = from[k];
      if (instant) { cur = toState(PRESETS[next]); apply(); bakeEnv(); }
    },
    // r 0..1: derasnya hujan; flash 0..1: kilat menerangi seluruh pemandangan sesaat.
    setRain(r, flash = 0) {
      if (Math.abs(r - rain) > 0.004 || (r !== rain && (r === 0 || r === 1))) { rain = r; apply(); if (Math.abs(rain - rainBaked) > 0.16 || rain === 0) { rainBaked = rain; bakeEnv(); } }
      renderer.toneMappingExposure = cur.exp * (1 + flash * 1.1);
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
        if ((bakeTimer -= dt) <= 0 || t === 1) { bakeTimer = 0.25; bakeEnv(); }
      }
      U.time.value += dt;
      sun.position.set(fx + cur.dir.x * 300, cur.dir.y * 300, fz + cur.dir.z * 300);
      sun.target.position.set(fx, 0, fz);
      sky.position.copy(camera.position);
      if (cur.night > 0 && (lampTimer -= dt) <= 0 && n && Math.hypot(fx - lampAt[0], fz - lampAt[1]) > 15) {
        lampTimer = 0.5; lampAt[0] = fx; lampAt[1] = fz;
        const near = lampPositions.map((p, i) => [Math.hypot(p[0] - fx, p[1] - fz), i]).sort((a, b) => a[0] - b[0]).slice(0, lamps.length);
        near.forEach(([, i], k) => lamps[k].position.fromArray(glowPos, i * 3).setY(7.2));
      }
    },
  };
}
