// Butir hujan dan cipratannya. Semua gerak dihitung di shader: 2 draw call, tanpa beban CPU.
import * as THREE from 'three';

const FALL = 11, BOX = [26, 16, 26];
const HEAD = `uniform vec3 uCam, uTint; uniform float uAmt;
  vec3 wrap(vec3 o, vec3 box){ return uCam + mod(o - uCam + box * 0.5, box) - box * 0.5; }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Pantulan lampu di aspal basah: tiap lampu dicerminkan ke titik pantulnya di jalan, lalu ditarik memanjang ke arah mata.
// lamps: Float32Array [x, y, z, ...] lampu jalan; sisanya (lampu mobil) diisi tiap frame.
const MOVING = 64;
export function createReflections(scene, lamps) {
  const n = lamps.length / 3, pos = new Float32Array((n + MOVING) * 3), col = new Float32Array((n + MOVING) * 3); pos.set(lamps);
  const U = { uStreet: { value: 0 }, uCars: { value: 0 } }, g = new THREE.InstancedBufferGeometry(), dyn = (a) => new THREE.InstancedBufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
  g.setAttribute('lamp', dyn(pos)); g.setAttribute('tint', dyn(col));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -60,
    vertexShader: `attribute vec3 lamp, tint; uniform float uStreet, uCars; varying vec2 vQ, vR; varying vec3 vC;
      void main(){
        bool street = gl_InstanceID < ${n}; vec2 to = lamp.xz - cameraPosition.xz; float far = length(to), h = cameraPosition.y, d = far * h / (h + lamp.y); vec2 f = to / max(far, 0.01);
        float len = min(d * 0.75, 0.6 + d * 0.5), wide = (street ? 0.2 : 0.17) + d * 0.009;
        vec2 p = cameraPosition.xz + f * (d + position.z * len) + vec2(f.y, -f.x) * position.x * wide;
        vQ = position.xz; vR = p * 9.0; vC = (street ? vec3(1.0, 0.72, 0.42) * uStreet : tint * uCars) * (1.0 - smoothstep(110.0, 190.0, far)) * smoothstep(1.0, 4.0, far);
        gl_Position = dot(vC, vC) < 1e-5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p.x, 0.175, p.y, 1.0);
      }`,
    fragmentShader: `varying vec2 vQ, vR; varying vec3 vC;
      void main(){ float a = (0.72 + 0.28 * sin(vR.x + sin(vR.y * 1.7)) * sin(vR.y - sin(vR.x * 1.3))) * exp(-vQ.x * vQ.x * 5.0) * (1.0 - vQ.x * vQ.x) * pow(1.0 - abs(vQ.y), 2.0); gl_FragColor = vec4(vC * a, 1.0); ${OUT} }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  return {
    // Lampu rem mobil pemain, lalu lampu kendaraan lain: merah bila kita di belakangnya, putih bila berpapasan.
    update(wet, rain, night, car, agents, brake, camera) {
      U.uStreet.value = wet * night * 0.55; U.uCars.value = wet * Math.max(night, rain * 0.32); mesh.visible = U.uCars.value > 0.02; if (!mesh.visible) return;
      let k = 0; const e = camera.position;
      const add = (x, z, h, side, back, y, r, gr, b) => { if (k >= MOVING) return; const s = Math.sin(h), c = Math.cos(h), i = (n + k++) * 3; pos.set([x + side * c + back * s, y, z - side * s + back * c], i); col.set([r, gr, b], i); };
      const glow = brake > 0 ? 1 : 0.5, [tx, ty, tz] = car.spec.tail; for (const s of [-tx, tx]) add(car.x, car.z, car.heading, s, tz, ty, glow, glow * 0.1, glow * 0.04);
      for (const a of agents) {
        if (!a.alive || a.kind.edge) continue; // sepeda tanpa lampu
        const behind = (a.x - e.x) * -Math.sin(a.h) + (a.z - e.z) * -Math.cos(a.h) > 0, len = a.bike ? 0.9 : a.r * 1.15;
        behind ? add(a.x, a.z, a.h, 0, len, 0.8, 0.6, 0.06, 0.03) : add(a.x, a.z, a.h, 0, -len, 0.75, 0.8, 0.75, 0.62);
      }
      col.fill(0, (n + k) * 3);
      g.attributes.lamp.needsUpdate = g.attributes.tint.needsUpdate = true;
    },
  };
}

export function createRain(scene, renderer, camera, density = 1) {
  const U = { uCam: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() }, uAmt: { value: 0 }, uFall: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, -1, 0) }, uLen: { value: 0.3 }, uPx: { value: 0.002 }, uCar: { value: new THREE.Matrix4() }, uDry: { value: new THREE.Vector3() }, uBeam: { value: 0 }, uT: { value: 0 }, uScale: { value: 500 } };
  const n = Math.round(3800 * density), rnd = (k) => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * k }, Math.random), k);
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', rnd(4));
  const streaks = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `${HEAD} attribute vec4 seed; uniform vec3 uFall, uDir, uDry; uniform float uLen, uPx, uBeam; uniform mat4 uCar; varying float vA, vX, vLit;
      void main(){
        vec3 p = wrap(seed.xyz * vec3(${BOX.map((v) => v.toFixed(1))}) + uFall, vec3(${BOX.map((v) => v.toFixed(1))}));
        vec3 L = (uCar * vec4(p, 1.0)).xyz; // koordinat mobil: tidak hujan di dalam kabin
        bool gone = seed.w > uAmt || p.y < 0.1 || (abs(L.x) < 1.0 && L.z > uDry.x && L.z < uDry.y && L.y < uDry.z);
        vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p + uDir * uLen * (0.7 + 0.6 * fract(seed.w * 91.0)), 1.0);
        float d = -a.z; vec3 side = normalize(cross(b.xyz - a.xyz, a.xyz) + 1e-5);
        vec4 q = mix(a, b, position.y); q.xyz += side * position.x * max(0.0035, uPx * d * 0.6);
        vA = smoothstep(0.7, 2.0, d) * (1.0 - smoothstep(9.0, 13.0, d)); vX = position.x;
        float cone = 1.0 - smoothstep(0.6, 1.0, abs(L.x) / (1.0 - L.z * 0.4)); // butir di sorotan lampu depan berkilau
        vLit = uBeam * step(L.z, -2.4) * cone * smoothstep(3.0, 1.0, L.y) * exp(L.z * 0.09);
        gl_Position = gone || d < 0.3 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * q;
      }`,
    fragmentShader: `uniform vec3 uTint; varying float vA, vX, vLit;
      void main(){ gl_FragColor = vec4(uTint + vec3(1.0, 0.93, 0.8) * vLit, vA * (0.33 + 0.3 * min(1.0, vLit)) * (1.0 - vX * vX)); ${OUT} }`,
  }));
  const m = Math.round(520 * density), sg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: m * 3 }, Math.random), 3));
  const splashes = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `${HEAD} uniform float uT, uScale; varying float vK;
      void main(){
        float k = uT * (2.6 + position.z * 1.6) + position.z * 17.0, c = floor(k); vK = fract(k);
        vec3 p = wrap(vec3(fract(position.xy + c * vec2(0.754877, 0.56984)) * 28.0, 0.0).xzy, vec3(28.0, 1.0, 28.0)); p.y = 0.19;
        vec4 v = viewMatrix * vec4(p, 1.0); gl_PointSize = min(46.0, (0.07 + 0.26 * vK) * uScale / max(0.5, -v.z));
        gl_Position = fract(position.z * 91.0) > uAmt ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
      }`,
    fragmentShader: `uniform vec3 uTint; varying float vK;
      void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float ring = smoothstep(0.32, 0.0, abs(length(q * vec2(1.0, 2.6)) - 0.35 - 0.6 * vK));
        float jet = smoothstep(0.16, 0.0, abs(q.x)) * smoothstep(0.1, -0.1, q.y) * smoothstep(-0.95, -0.2, q.y) * (1.0 - smoothstep(0.0, 0.45, vK)); // pucuk air yang terpental
        gl_FragColor = vec4(uTint * 1.15, (ring * 0.4 + jet * 0.6) * (1.0 - vK)); ${OUT} }`,
  }));
  for (const o of [streaks, splashes]) { o.frustumCulled = false; o.renderOrder = 4; scene.add(o); }

  const last = new THREE.Vector3(), rel = new THREE.Vector3(), size = new THREE.Vector2(); let t = 0;
  return {
    // rain 0..1, night 0..1
    update(dt, rain, carMesh, night) {
      streaks.visible = splashes.visible = rain > 0.01; if (!streaks.visible || dt <= 0) { last.copy(camera.position); return; }
      t += dt; U.uT.value = t % 600; U.uAmt.value = rain; U.uCam.value.copy(camera.position);
      const wx = 1.6 + Math.sin(t * 0.31) * 1.3, wz = 0.8 + Math.sin(t * 0.23 + 1) * 1.1, f = U.uFall.value;
      f.set((f.x + wx * dt) % BOX[0], (f.y - FALL * dt) % BOX[1], (f.z + wz * dt) % BOX[2]);
      rel.subVectors(camera.position, last).divideScalar(dt); if (rel.length() > 40) rel.setLength(0); last.copy(camera.position);
      rel.set(wx - rel.x, -FALL - rel.y, wz - rel.z); // hujan tampak miring ke arah mobil saat melaju
      U.uLen.value = Math.min(0.75, rel.length() * 0.026); U.uDir.value.copy(rel).normalize();
      const H = renderer.getDrawingBufferSize(size).y, tan = Math.tan(camera.fov * Math.PI / 360); U.uPx.value = 2 * tan / H; U.uScale.value = H / (2 * tan);
      U.uCar.value.copy(carMesh.matrixWorld).invert(); U.uDry.value.fromArray(carMesh.userData.dry); U.uBeam.value = night > 0.3 ? 0.9 * night : 0;
      U.uTint.value.copy(scene.fog.color).multiplyScalar(1.5).addScalar(0.035);
    },
  };
}
