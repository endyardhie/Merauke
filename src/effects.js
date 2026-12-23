// Efek berkendara: debu di tanah, asap ban, asap knalpot diesel, dan jejak ban di aspal.
import * as THREE from 'three';
import { ROAD_Y } from './car.js';

const MAX = 90, MARKS = 360;
export function createEffects(scene, renderer, camera) {
  // Gumpalan: satu Points untuk semuanya (1 draw call), ukuran dan kepekatan per titik.
  const pos = new Float32Array(MAX * 3), look = new Float32Array(MAX * 2), col = new Float32Array(MAX * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('look', new THREE.BufferAttribute(look, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const U = { scale: { value: 500 }, light: { value: new THREE.Color(1, 1, 1) } };
  const puffs = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: true, uniforms: U,
    vertexShader: 'attribute vec2 look; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC = color; vA = look.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(220.0, look.x * scale / max(0.5, -p.z)); }',
    fragmentShader: `varying vec3 vC; varying float vA; uniform vec3 light;
      void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0, n = 0.8 + 0.2 * sin(q.x * 17.0 + vA * 40.0) * cos(q.y * 15.0 - vA * 30.0);
        gl_FragColor = vec4(vC * light, vA * smoothstep(1.0, 0.1, r) * n);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  puffs.frustumCulled = false; puffs.renderOrder = 3; scene.add(puffs);
  const p = Array.from({ length: MAX }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 0, s1: 0, a: 0 }));
  let head = 0;
  const puff = (x, y, z, vx, vy, vz, s0, s1, a, max, c) => {
    const i = head; head = (head + 1) % MAX;
    Object.assign(p[i], { life: max, max, vx, vy, vz, s0, s1, a }); pos.set([x, y, z], i * 3); col.set(c, i * 3);
  };

  // Jejak ban: pita segi empat dalam penyangga melingkar; yang terlama ditimpa.
  const mp = new Float32Array(MARKS * 12), mc = new Float32Array(MARKS * 16), idx = [];
  for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  const mg = new THREE.BufferGeometry(); mg.setIndex(idx); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('color', new THREE.BufferAttribute(mc, 4));
  const marks = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -11, polygonOffsetUnits: -55 }));
  marks.frustumCulled = false; marks.renderOrder = 1; scene.add(marks);
  let mh = 0; const lastM = [null, null];
  const mark = (w, x, z, rx, rz, a) => {
    const l = lastM[w], now = [x - rx * 0.11, z - rz * 0.11, x + rx * 0.11, z + rz * 0.11, a];
    if (l && Math.hypot(now[0] - l[0], now[1] - l[1]) < 0.25) return;
    if (l && Math.hypot(now[0] - l[0], now[1] - l[1]) < 3) {
      const y = ROAD_Y + 0.012; mp.set([l[0], y, l[1], l[2], y, l[3], now[0], y, now[1], now[2], y, now[3]], mh * 12);
      mc.set([0, 0, 0, l[4], 0, 0, 0, l[4], 0, 0, 0, a, 0, 0, 0, a], mh * 16); mh = (mh + 1) % MARKS;
      mg.attributes.position.needsUpdate = mg.attributes.color.needsUpdate = true;
    }
    lastM[w] = now;
  };

  const size = new THREE.Vector2(), R = () => Math.random() - 0.5, DUST = [0.62, 0.5, 0.34], SMOKE = [0.8, 0.8, 0.82], SOOT = [0.2, 0.2, 0.21], SPRAY = [0.72, 0.76, 0.8];
  let dust = 0, smoke = 0, soot = 0, spray = 0;
  return {
    update(dt, car, offRoad, sun, night) { // car.wet: basahnya jalan 0..1
      const v = Math.abs(car.speed), s = Math.sin(car.heading), c = Math.cos(car.heading), at = (x, z) => [car.x + x * c + z * s, car.z - x * s + z * c];
      const { track: tr, rear, pipe: [px, py, pz], sound: { turbo: diesel } } = car.spec;
      const slip = v > 8 && car.slip > 0.35 ? car.slip : 0;
      const dry = 1 - car.wet; dust += offRoad && v > 3 ? dt * Math.min(34, v * 2.6) * dry : 0; smoke += !offRoad && slip ? dt * 38 * slip * dry : 0; spray += v > 5 ? dt * Math.min(42, v * 2.4) * car.wet : 0; soot += dt * (3 + 26 * car.box.load * (car.box.shifting ? 0 : 1) * Math.max(0.15, 1 - v / 16)) * diesel;
      const y = offRoad ? 0.15 : ROAD_Y + 0.12, bx = s * car.speed, bz = c * car.speed; // b = arah belakang mobil
      for (; dust > 1; dust--) { const [x, z] = at(Math.random() < 0.5 ? -tr : tr, rear + 0.35 + R()); puff(x, y, z, bx * 0.12 + R() * 1.6, 0.7 + Math.random() * 0.8, bz * 0.12 + R() * 1.6, 0.5, 2.6 + v * 0.07, 0.3, 1.1 + Math.random() * 0.8, DUST); }
      for (; spray > 1; spray--) { const [x, z] = at((Math.random() < 0.5 ? -tr : tr) + R() * 0.3, rear + 0.35 + R() * 0.5); puff(x, y, z, bx * 0.2 + R() * 1.3, 0.9 + Math.random() * 0.9, bz * 0.2 + R() * 1.3, 0.3, 1.3 + v * 0.05, 0.13, 0.45 + Math.random() * 0.4, SPRAY); }
      for (; smoke > 1; smoke--) { const [x, z] = at(Math.random() < 0.5 ? -tr : tr, rear); puff(x, y, z, R() * 1.2, 0.5 + Math.random() * 0.5, R() * 1.2, 0.4, 2.3, 0.26, 0.9 + Math.random() * 0.6, SMOKE); }
      for (; soot > 1; soot--) { const [x, z] = at(px, pz); puff(x, py, z, bx * 0.05 + s * 0.9 + R() * 0.3, 0.35, bz * 0.05 + c * 0.9 + R() * 0.3, 0.12, 0.75, 0.05 + 0.13 * car.box.load, 0.55 + Math.random() * 0.4, SOOT); }
      for (const w of tr ? [0, 1] : [0]) { if (!offRoad && slip && dry > 0.5) mark(w, ...at(w ? tr : -tr, rear), c, -s, Math.min(0.6, slip * 0.7)); else lastM[w] = null; }

      for (let i = 0; i < MAX; i++) {
        const q = p[i]; if (q.life <= 0) { look[i * 2 + 1] = 0; continue; }
        q.life -= dt; const t = Math.max(0, q.life / q.max), drag = Math.exp(-dt * 1.6); q.vx *= drag; q.vy *= drag; q.vz *= drag;
        pos[i * 3] += q.vx * dt; pos[i * 3 + 1] += q.vy * dt; pos[i * 3 + 2] += q.vz * dt;
        look[i * 2] = q.s0 + (q.s1 - q.s0) * (1 - t * t); look[i * 2 + 1] = q.a * t * Math.min(1, (1 - t) * 8 + 0.3);
      }
      geo.attributes.position.needsUpdate = geo.attributes.look.needsUpdate = geo.attributes.color.needsUpdate = true;
      U.scale.value = renderer.getDrawingBufferSize(size).y / (2 * Math.tan(camera.fov * Math.PI / 360));
      U.light.value.copy(sun.color).lerp(U.light.value.clone().setRGB(1, 1, 1), 0.4).multiplyScalar(1 - 0.88 * night);
    },
  };
}
