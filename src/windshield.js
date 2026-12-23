// Kaca depan saat hujan, dilihat dari kursi sopir: butir air yang disapu dua wiper.
import * as THREE from 'three';
import { mergeParts, vertexMat, B } from './parts.js';

const W = 0.86, TOP = 0.77, H = 0.877, SWEEP = 1.72, WIPERS = [[0.7, 0.01, 0.66], [-0.02, 0.01, 0.62]]; // [x, y, panjang]; meter di bidang kaca

export function createWindshield() {
  const g = new THREE.Group(); g.position.set(0, 1.14, -1.06); g.rotation.x = Math.atan2(0.64, 0.6); g.visible = false;
  const U = { uT: { value: 0 }, uRain: { value: 0 }, uPhase: { value: 0 }, uPeriod: { value: 1.2 }, uLight: { value: new THREE.Color() } };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-W, 0, 0, W, 0, 0, -TOP, H, 0, TOP, H, 0], 3)); geo.setIndex([0, 1, 2, 2, 1, 3]);
  const glass = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uRain, uPhase, uPeriod; uniform vec3 uLight; varying vec2 vP;
      vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      // Detik sejak titik ini terakhir disapu (wiper bergerak seperti cosinus).
      float since(vec2 p, vec3 w){ vec2 q = p - w.xy; float r = length(q), a = atan(q.y, -q.x); if (r < 0.1 || r > w.z || a < 0.02 || a > ${SWEEP}) return 9.0;
        float k = acos(1.0 - 2.0 * a / ${SWEEP}) / 6.28318; return min(fract(uPhase - k), fract(uPhase + k)) * uPeriod; }
      vec2 drops(vec2 p, float s, float age, float salt){ // x = tutupan, y = tinggi dalam butir (-1..1)
        vec2 c = floor(p / s); vec3 r = h3(c + salt), r2 = h3(c * 1.7 + salt + 9.0); float R = s * (0.16 + 0.26 * r2.x), born = r.z * 3.4 / max(0.2, uRain);
        if (r2.y > 0.72 || age < born) return vec2(0.0);
        vec2 d = p - (c + 0.5 + (r.xy - 0.5) * 0.45) * s; d.x *= 1.15; float l = length(d) / (R * min(1.0, 0.5 + (age - born) * 4.0));
        return vec2(smoothstep(1.0, 0.8, l), d.y / R); }
      void main(){
        float age = min(since(vP, vec3(${WIPERS[0].join()})), since(vP, vec3(${WIPERS[1].join()})));
        if (age > 8.0) age = 8.0;
        vec2 a = drops(vP, 0.034, age, 3.0), b = drops(vP + 0.013, 0.017, age * 1.4, 41.0), d = a.x > b.x ? a : b;
        float film = 0.07 * smoothstep(0.35, 0.0, age); // lapisan tipis tepat di belakang karet wiper
        vec3 col = uLight * mix(1.7, 0.4, smoothstep(-0.7, 0.6, d.y)); // butir membalik pemandangan: terang di bawah, gelap di atas
        gl_FragColor = vec4(mix(uLight, col, d.x), (d.x * 0.62 + film) * smoothstep(0.0, 0.12, uRain));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  glass.renderOrder = 6;
  const arms = WIPERS.map(([x, y, len]) => {
    const a = new THREE.Mesh(mergeParts([{ geo: B(len * 0.62, 0.012, 0.01), color: 0x101113, surf: [0.5, 0.2, 0], x: -len * 0.31, z: -0.02 }, { geo: B(len * 0.86, 0.016, 0.014), color: 0x0b0b0c, surf: [0.8, 0, 0], x: -len * 0.55, z: -0.008 }]), vertexMat);
    a.position.set(x, y, 0); g.add(a); return a;
  });
  g.add(glass);
  let phase = 0;
  return {
    group: g,
    // Mengembalikan kecepatan sapuan 0..1 untuk suara wiper.
    update(dt, rain, light) {
      g.visible = rain > 0.01 || phase > 0; if (!g.visible) return 0;
      const period = rain > 0.7 ? 1.25 : 1.9, on = rain > 0.06;
      phase += dt / period; if (phase >= 1) phase = on ? phase % 1 : 0; // berhenti hanya di posisi parkir
      U.uPhase.value = phase; U.uPeriod.value = period; U.uRain.value = rain; U.uLight.value.copy(light);
      for (const a of arms) a.rotation.z = -SWEEP * (0.5 - 0.5 * Math.cos(phase * 6.28318));
      return Math.abs(Math.sin(phase * 6.28318));
    },
  };
}
