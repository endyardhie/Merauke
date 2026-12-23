// Membangun mesh kota dari data/merauke.json.
import * as THREE from 'three';
import { ribbon, polygonArea, mulberry32, bbox, wallEdges, pointInPolygon } from './geometry.js';
import { scatter } from './scatter.js';
import { mergeParts, vertexMat } from './parts.js';
import { createVegetation } from './vegetation.js';
import { buildRoadside } from './roadside.js';
import * as T from './surface.js';
import { WET } from './weather.js';

const Y = { beach: 0.04, sea: 0.06, water: 0.08, shoulder: 0.09, aero: 0.1, track: 0.12, service: 0.13, minor: 0.14, main: 0.15, mark: 0.17 };
const ROAD_BUCKET = (t) => {
  const b = t.replace('_link', '');
  if (['motorway', 'trunk', 'primary', 'secondary'].includes(b)) return 'main';
  if (b === 'service') return 'service';
  if (b === 'track') return 'track';
  return 'minor';
};
const ROAD_COLOR = { main: 0x6a6b6e, minor: 0x77767a, service: 0x827f7c, track: 0xa58258 };
const WALLS = [0xe8dfcd, 0xdccda9, 0xc3d0b8, 0xdcb8a0, 0xc4d2dc, 0xeeebe2, 0xd9bb84, 0xaecabd, 0xe2c9bd, 0xf1efe9, 0x9fb9c9];
const ROOFS = [0x9aa3a8, 0x8a3b28, 0x7f888c, 0x99503a, 0x5f7f74, 0x46617e, 0xa8adae];

// Gabungkan banyak {positions, indices} jadi satu BufferGeometry.
function merge(parts, y) {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.positions.length; ni += p.indices.length; }
  const pos = new Float32Array(nv), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const p of parts) {
    pos.set(p.positions, ov);
    for (let k = 0; k < p.indices.length; k++) idx[oi + k] = p.indices[k] + ov / 3;
    ov += p.positions.length; oi += p.indices.length;
  }
  if (y) for (let k = 1; k < pos.length; k += 3) pos[k] = y;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const n = new Float32Array(nv); for (let k = 1; k < n.length; k += 3) n[k] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const uv = new Float32Array(nv / 3 * 2); for (let k = 0; k < nv / 3; k++) { uv[k * 2] = pos[k * 3]; uv[k * 2 + 1] = pos[k * 3 + 2]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); // uv = meter dunia; skala diatur lewat texture.repeat
  if (parts[0].road) { const road = new Float32Array(nv); let o = 0; for (const p of parts) { road.set(p.road, o); o += p.road.length; } g.setAttribute('road', new THREE.BufferAttribute(road, 3)); }
  return g;
}

// Permukaan basah: lapisan air meratakan tekstur, dan tetes hujan membuat riak lingkaran di genangan.
const WET_HEAD = `uniform float uWet, uRain, uTime;
  vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }`;
const WET_NORMAL = `
  normal = normalize(mix(normal, nonPerturbedNormal, uWet * (0.5 + 0.5 * pud)));
  if (uRain > 0.02 && vViewPosition.z < 30.0) {
    vec2 rp = vec2(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 g = vW * 2.2 + float(i) * vec2(0.37, 0.71), c = floor(g); vec3 r = h3(c + float(i) * 57.0); vec2 d = fract(g) - 0.5 - (r.xy - 0.5) * 0.5;
      float t = fract(uTime * 1.3 + r.z), l = length(d), w = l - t * 0.42; rp += d / max(l, 0.01) * sin(w * 60.0) * smoothstep(0.09, 0.0, abs(w)) * (1.0 - t);
    }
    normal = normalize(normal + (viewMatrix * vec4(rp.x, 0.0, rp.y, 0.0)).xyz * 0.3 * uRain * (0.15 + 0.85 * pud) * smoothstep(30.0, 12.0, vViewPosition.z));
  }`;
const tiled = (t, meters) => { t.repeat.set(1 / meters, 1 / meters); return t; };
// Material permukaan tanah: ubin dipecah dengan sampel kedua + variasi warna skala besar. `extra` = potongan shader tambahan.
// wet = [seberapa gelap, kekasaran, genangan] saat basah kuyup.
function groundMat(params, macro, { uniforms = {}, extra = '', key = '', road = false, wet = [0.3, 0.5, 0.3] } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...params });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMacro: { value: macro } }, WET, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;' + (road ? 'attribute vec3 road; varying vec3 vRoad;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = uv;' + (road ? 'vRoad = road;' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uMacro;' + WET_HEAD + (road ? 'varying vec3 vRoad;' : '') + (extra.head || ''))
      .replace('#include <map_fragment>', `
        vec3 mac = texture2D(uMacro, vW / 170.0).rgb, mic = texture2D(uMacro, vW / 23.0).rgb;
        vec3 tex = mix(texture2D(map, vMapUv).rgb, texture2D(map, mat2(0.8,-0.6,0.6,0.8) * vMapUv * 0.31).rgb, 0.42);
        diffuseColor.rgb *= tex * (0.62 + 0.42 * mac.r + 0.36 * mic.g);
        ${extra.body || ''}
        float pud = smoothstep(0.49, 0.64, 0.5 * mac.r + 0.5 * mic.g${extra.pool || ''}) * uWet * ${wet[2].toFixed(2)};
        diffuseColor.rgb *= (1.0 - ${wet[0].toFixed(2)} * uWet) * (1.0 - 0.4 * pud);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${extra.rough || ''}\nroughnessFactor = mix(roughnessFactor, mix(${wet[1].toFixed(2)}, 0.03, pud), uWet);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + WET_NORMAL);
  };
  m.customProgramCacheKey = () => 'ground' + key;
  return m;
}
// Aspal: debu di tepi, jejak ban mengilap, tetes oli, garis tepi & putus-putus (jalan utama) yang memudar.
const roadShader = (main) => ({
  pool: ' + 0.035 * track + 0.07 * smoothstep(1.3, 0.2, e)', // air berkumpul di alur roda dan tepi jalan
  body: `
    float hw = vRoad.z, side = abs(vRoad.x) * hw, e = hw - side, lane = abs(side - hw * 0.5);
    float track = exp(-pow((lane - 0.74) / 0.27, 2.0)), oil = exp(-pow(lane / 0.42, 2.0));
    diffuseColor.rgb *= 1.0 - 0.17 * track - 0.12 * oil * mic.r;
    float dust = smoothstep(0.75, 0.0, e + (mic.g - 0.5) * 1.1);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.27, 0.18) * tex * 1.3, dust * 0.6);
    ${main ? `
    float aa = fwidth(side) + 0.004, wear = smoothstep(0.25, 0.55, tex.r + (mic.r - 0.5) * 0.7);
    float edge = 1.0 - smoothstep(0.06, 0.06 + aa, abs(e - 0.42));
    float dashA = fwidth(vRoad.y) + 0.02, m9 = mod(vRoad.y, 9.0);
    float dash = (1.0 - smoothstep(0.065, 0.065 + aa, side)) * smoothstep(0.0, dashA, m9) * (1.0 - smoothstep(3.0, 3.0 + dashA, m9));
    float paint = max(edge, dash) * (0.35 + 0.6 * wear);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78), paint);` : 'float paint = 0.0;'}`,
  rough: 'roughnessFactor = mix(0.93 - 0.24 * track * (0.5 + mic.r), 0.55, paint);',
});
// Bahu jalan: jalan utama = kanstin hitam-putih + trotoar; lainnya = tanah yang memudar ke rumput.
const SHOULDER = { main: 2.6, minor: 1.7, service: 1.1, track: 0.9 };
const shoulderShader = (main) => ({
  head: 'uniform float uPad;',
  body: `
    float hw = vRoad.z, x = abs(vRoad.x) * hw - (hw - uPad);
    ${main ? `
    vec2 tile = abs(fract(vec2(vRoad.y, x) / 0.6) - 0.5); float grout = smoothstep(0.5, 0.46, max(tile.x, tile.y));
    vec3 pave = vec3(0.47, 0.44, 0.4) * (0.55 + 0.6 * mic.r) * (0.7 + 0.3 * grout) * (0.7 + 0.5 * tex.r);
    vec3 kerb = mix(vec3(0.05), vec3(0.76), step(0.5, fract(vRoad.y / 1.6))) * (0.65 + 0.5 * tex.r);
    diffuseColor.rgb = x < 0.3 ? kerb * (x < 0.05 ? 0.4 : 1.0) : (x < 0.36 ? pave * 0.45 : pave);
    diffuseColor.a = 1.0 - smoothstep(uPad - 0.75, uPad - 0.5, x + (mic.g - 0.5) * 0.35);` : `
    diffuseColor.a = 1.0 - smoothstep(0.2, 1.0, (x / uPad) + (mic.g - 0.5) * 1.3 + (tex.r - 0.5) * 0.5);`}`,
});

// Triangulasi poligon datar → {positions, indices} menghadap ke atas.
export function fillPoly(p, y = 0) {
  const pts = [];
  for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const positions = new Float32Array(pts.length * 3);
  pts.forEach((v, i) => { positions[i * 3] = v.x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = v.y; });
  const indices = new Uint32Array(tris.length * 3);
  tris.forEach(([a, b, c], i) => {
    // normal-y = (b-a)×(c-a) pada bidang xz; positif bila menghadap atas
    const cy = (pts[c].x - pts[a].x) * (pts[b].y - pts[a].y) - (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y);
    indices.set(cy >= 0 ? [a, b, c] : [a, c, b], i * 3);
  });
  return { positions, indices };
}

function dashes(p, len = 3, gap = 6, width = 0.25) {
  const out = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, L = Math.hypot(dx, dz);
    for (let s = 2; s + len < L - 2; s += len + gap)
      out.push(ribbon([ax + dx * s / L, az + dz * s / L, ax + dx * (s + len) / L, az + dz * (s + len) / L], width));
  }
  return out;
}

const BAY = 3, FLOOR = 3.5;

// Bentuk bintang dari titik tengah: atap limas aman dipasang.
function starShaped(p, cx, cz) {
  let sign = 0;
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n, cr = (p[i * 2] - cx) * (p[j * 2 + 1] - cz) - (p[i * 2 + 1] - cz) * (p[j * 2] - cx);
    if (Math.abs(cr) < 1e-6) continue;
    if (!sign) sign = Math.sign(cr); else if (Math.sign(cr) !== sign) return false;
  }
  return true;
}

function buildingGeometry(list, rnd) {
  const lit = { pos: [], nor: [], col: [], uv: [] }, dark = { pos: [], nor: [], col: [], uv: [] }, plain = { pos: [], nor: [], col: [] }, roofs = { pos: [], nor: [], col: [], uv: [] }, tanks = [];
  const c = new THREE.Color();
  const tri = (o, a, b, d, n, k) => { o.pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { o.nor.push(...n); o.col.push(k.r, k.g, k.b); } };
  // segitiga dengan normal dari geometri, dibalik bila perlu agar menghadap `want` (+1 atas / -1 bawah)
  const triY = (o, a, b, d, k, want, uv) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.sign(ny) !== want) { [b, d] = [d, b]; if (uv) uv = [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]]; nx = -nx; ny = -ny; nz = -nz; }
    if (uv) o.uv.push(...uv);
    const l = Math.hypot(nx, ny, nz) || 1; tri(o, a, b, d, [nx / l, ny / l, nz / l], k);
  };
  // quad vertikal a→b dari y0 ke y1, menghadap normal (nx, nz)
  const quad = (o, ax, az, bx, bz, y0, y1, nx, nz, k, uv) => {
    o.pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
    // dinding lebih gelap di dekat tanah (cipratan & bayangan sekitar)
    for (const f of [0.68, 0.68, 1, 0.68, 1, 1]) { o.nor.push(nx, 0, nz); const q = y0 ? 1 : f; o.col.push(k.r * q, k.g * q, k.b * q); }
    if (uv) { const [u, v] = uv; o.uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v); }
  };
  for (const b of list) {
    const p = b.p, n = p.length / 2, h = b.h;
    if (n < 3) continue;
    const area = polygonArea(p);
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2] / n; cz += p[i * 2 + 1] / n; }
    const wall = c.setHex(WALLS[Math.floor(rnd() * WALLS.length)]).clone().multiplyScalar(0.88 + rnd() * 0.12);
    const plinth = wall.clone().multiplyScalar(0.55), inner = wall.clone().multiplyScalar(0.7);
    const house = area < 260 && starShaped(p, cx, cz);
    const roof = house ? c.setHex(ROOFS[Math.floor(rnd() * ROOFS.length)]).clone() : c.setHex(0x9b9b95).clone().multiplyScalar(0.9 + rnd() * 0.15);
    const out = rnd() < 0.55 ? lit : dark;
    const top = house ? h : h + 0.6; // bangunan beratap datar: dinding pembatas 0,6 m
    const floors = Math.max(1, Math.round(h / FLOOR)), edges = wallEdges(p);
    let door = null, longest = 0;
    for (const e of edges) { const L = Math.hypot(e[2] - e[0], e[3] - e[1]); if (L > longest) { longest = L; door = e; } }
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const L = Math.hypot(bx - ax, bz - az);
      quad(out, ax, az, bx, bz, 0, top, nx, nz, wall, [Math.max(1, Math.round(L / BAY)), floors * top / h]);
      quad(plain, ax + nx * 0.03, az + nz * 0.03, bx + nx * 0.03, bz + nz * 0.03, 0, 0.45, nx, nz, plinth);
      if (!house) quad(plain, bx, bz, ax, az, h, top, -nx, -nz, inner); // sisi dalam pembatas atap
    }
    const bays = Math.max(1, Math.round(longest / BAY));
    if (door && bays >= 2 && area < 400) {
      // Pintu di sela dua jendela, berkusen, dengan kanopi seng bertiang di atasnya.
      const [ax, az, bx, bz, nx, nz] = door, L = longest, ux = (bx - ax) / L, uz = (bz - az) / L, m = Math.floor(bays / 2) / bays * L;
      const at = (s, d) => [ax + ux * (m + s) + nx * d, az + uz * (m + s) + nz * d];
      const panel = (w, y1, d, hex) => { const [x0, z0] = at(-w, d), [x1, z1] = at(w, d); quad(plain, x0, z0, x1, z1, 0.02, y1, nx, nz, c.setHex(hex).clone()); };
      panel(0.56, 2.22, 0.05, 0xd8d4c8); panel(0.46, 2.12, 0.07, 0x5d3c24);
      if (house) {
        const p3 = ([x, z], y) => [x, y, z], A = p3(at(-1.5, 0), 2.75), B2 = p3(at(1.5, 0), 2.75), C = p3(at(1.5, 1.5), 2.45), D = p3(at(-1.5, 1.5), 2.45), k = 1 / 1.6;
        triY(roofs, D, C, B2, roof, 1, [0, 0, 3 * k, 0, 3 * k, 1.5 * k]); triY(roofs, D, B2, A, roof, 1, [0, 0, 3 * k, 1.5 * k, 0, 1.5 * k]);
        const under = roof.clone().multiplyScalar(0.5); triY(plain, D, C, B2, under, -1); triY(plain, D, B2, A, under, -1);
        for (const s of [-1.4, 1.4]) for (const [d0, n2] of [[1.45, 1], [1.35, -1]]) { const [x0, z0] = at(s - 0.05, d0), [x1, z1] = at(s + 0.05, d0); if (n2 > 0) quad(plain, x0, z0, x1, z1, 0, 2.47, nx, nz, c.setHex(0xe4e2da).clone()); else quad(plain, x1, z1, x0, z0, 0, 2.47, -nx, -nz, c.setHex(0xc4c2ba).clone()); }
      }
    }
    if (house) {
      let rmax = 0; for (let i = 0; i < n; i++) rmax = Math.max(rmax, Math.hypot(p[i * 2] - cx, p[i * 2 + 1] - cz));
      const peak = [cx, h + Math.min(3.2, Math.max(1.3, rmax * 0.45)), cz], under = roof.clone().multiplyScalar(0.6);
      for (const [ax, az, bx, bz] of edges) {
        const ea = 0.55 / (Math.hypot(ax - cx, az - cz) || 1), eb = 0.55 / (Math.hypot(bx - cx, bz - cz) || 1); // tritisan
        const A = [ax + (ax - cx) * ea, h - 0.15, az + (az - cz) * ea], B = [bx + (bx - cx) * eb, h - 0.15, bz + (bz - cz) * eb];
        const wAB = Math.hypot(B[0] - A[0], B[2] - A[2]), sl = ((peak[0] - A[0]) * (B[0] - A[0]) + (peak[2] - A[2]) * (B[2] - A[2])) / (wAB || 1), rise = Math.sqrt(Math.max(0, (peak[0] - A[0]) ** 2 + (peak[1] - A[1]) ** 2 + (peak[2] - A[2]) ** 2 - sl * sl));
        triY(roofs, A, B, peak, roof, 1, [0, 0, wAB / 1.6, 0, sl / 1.6, rise / 1.6]);
        triY(plain, [ax, h, az], [bx, h, bz], B, under, -1); triY(plain, [ax, h, az], B, A, under, -1); // bawah tritisan
      }
    } else {
      const f = fillPoly(p, h);
      if (area > 60 && rnd() < 0.5) tanks.push([cx, cz, h, rnd()]);
      for (let i = 0; i < f.indices.length; i += 3) {
        const v = (k) => [f.positions[f.indices[k] * 3], h, f.positions[f.indices[k] * 3 + 2]];
        triY(plain, v(i), v(i + 1), v(i + 2), roof, 1);
      }
    }
  }
  const geo = (o) => {
    if (!o.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
    if (o.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    return g;
  };
  return { lit: geo(lit), dark: geo(dark), plain: geo(plain), roofs: geo(roofs), tanks };
}

// InstancedMesh dipecah per sel supaya yang di luar layar tidak digambar.
export function instanced(geo, mat, items, place, cell = 500) {
  const cells = new Map();
  for (const it of items) {
    const k = Math.floor(it[0] / cell) + ',' + Math.floor(it[1] / cell);
    if (!cells.has(k)) cells.set(k, []); cells.get(k).push(it);
  }
  const o = new THREE.Object3D(), out = [];
  for (const list of cells.values()) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { place(o, it); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.computeBoundingSphere();
    m.castShadow = true;
    out.push(m);
  }
  return out;
}

export function buildWorld(data, scene, { clear = [], palms = [] } = {}, quality = 1) {
  // Bangunan OSM di area landmark diganti model buatan tangan.
  const keep = (b) => { const [a, c, d, e] = bbox(b.p), x = (a + d) / 2, z = (c + e) / 2; return !clear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r); };
  data = { ...data, buildings: data.buildings.filter(keep) };
  const rnd = mulberry32(2026);
  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  const { minX, maxX, minZ, maxZ } = data.bounds;

  const macro = T.macroTex(), grass = tiled(T.grassTex(), 3.2), asphalt = T.asphaltTex(), dirt = tiled(T.dirtTex(), 4), concrete = tiled(T.concreteTex(), 5);
  tiled(asphalt.map, 3); tiled(asphalt.normalMap, 3);
  const planeGeo = new THREE.PlaneGeometry(maxX - minX + 1000, maxZ - minZ + 1000), gp = planeGeo.attributes.position, gu = planeGeo.attributes.uv;
  for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) + (minX + maxX) / 2, -gp.getY(i) + (minZ + maxZ) / 2); // uv = meter dunia
  const ground = new THREE.Mesh(planeGeo, groundMat({ color: 0xffffff, map: grass }, macro, { key: 'grass', wet: [0.3, 0.72, 0], extra: {
    body: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.33, 0.2) * tex.g * 2.6, 0.55 * smoothstep(0.56, 0.72, mac.g * 0.55 + mic.r * 0.5));' } }));
  ground.rotation.x = -Math.PI / 2; ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  ground.receiveShadow = true; root.add(ground);

  // Lapisan datar bertumpuk: polygonOffset mencegah kedip (z-fighting) dari jauh.
  const layer = (y) => ({ polygonOffset: true, polygonOffsetFactor: -Math.round(y * 50), polygonOffsetUnits: -Math.round(y * 200) });
  const flat = (parts, y, color, mat = groundMat({ color, map: concrete }, macro, { key: 'flat' })) => {
    if (!parts.length) return null;
    const mesh = new THREE.Mesh(merge(parts, y), Object.assign(mat, layer(y)));
    mesh.receiveShadow = true; root.add(mesh); return mesh;
  };
  const safeFill = (p) => { try { return fillPoly(p); } catch { return null; } };

  flat([...(data.beach || []).map((b) => safeFill(b.p)), ...(data.coast || []).map((c) => ribbon(c.p, 30))].filter(Boolean), Y.beach, 0, groundMat({ color: 0xffeecb, map: dirt }, macro, { key: 'flat' }));
  // Air: riak bergerak yang memantulkan langit.
  const ripple = T.waterNormal(); ripple.repeat.set(1 / 9, 1 / 9);
  const waterMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.1, normalMap: ripple, normalScale: new THREE.Vector2(0.55, 0.55) });
  flat((data.sea || []).map((s) => safeFill(s.p)).filter(Boolean), Y.sea, 0, waterMat(0x1f4f5e));
  flat((data.water || []).map((w) => safeFill(w.p)).filter(Boolean), Y.water, 0, waterMat(0x3b5a4c));

  const aero = data.aero || [];
  flat(aero.filter((a) => a.t === 'apron').map((a) => safeFill(a.p)).filter(Boolean), Y.aero, 0xb5b5b2);
  const runways = aero.filter((a) => a.t === 'runway');
  const asphaltMat = (color, key, extra) => groundMat({ color, map: asphalt.map, normalMap: asphalt.normalMap, normalScale: new THREE.Vector2(0.7, 0.7) }, macro, { key, extra, road: !!extra, wet: [0.42, 0.2, 1] });
  flat(runways.map((a) => ribbon(a.p, a.w)), Y.aero + 0.01, 0, asphaltMat(0x8a8b8e, 'runway'));
  flat(runways.flatMap((a) => dashes(a.p, 30, 20, 1)), Y.mark, 0xffffff);

  const buckets = { main: [], minor: [], service: [], track: [] }, pads = { main: [], minor: [], service: [], track: [] };
  for (const r of data.roads) { const k = ROAD_BUCKET(r.t); buckets[k].push(ribbon(r.p, r.w)); pads[k].push(ribbon(r.p, r.w + SHOULDER[k] * 2)); }
  for (const k of ['track', 'service', 'minor', 'main']) {
    const isMain = k === 'main';
    const pad = flat(pads[k], Y.shoulder, 0, groundMat({ color: 0xb59a72, map: dirt, transparent: true, depthWrite: false }, macro, { key: 'pad' + isMain, road: true, wet: [0.32, 0.4, 0.4], extra: shoulderShader(isMain), uniforms: { uPad: { value: SHOULDER[k] } } }));
    if (pad) pad.renderOrder = isMain ? 2 : 1;
    if (k === 'track') flat(buckets[k], Y[k], 0, groundMat({ color: ROAD_COLOR[k], map: dirt }, macro, { key: 'flat' }));
    else flat(buckets[k], Y[k], 0, asphaltMat(ROAD_COLOR[k], 'road' + isMain, roadShader(isMain)));
  }
  const mains = data.roads.filter((r) => ROAD_BUCKET(r.t) === 'main' && !r.t.endsWith('_link'));

  // Bangunan dipecah per sel 1 km supaya bagian di luar layar dilewati.
  const cells = new Map();
  for (const b of data.buildings) {
    const [a, c] = bbox(b.p); const k = Math.floor(a / 1000) + ',' + Math.floor(c / 1000);
    if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b);
  }
  const winA = T.facadeTex(0), winB = T.facadeTex(1), zinc = T.zincTex();
  const plainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const facade = (t, extra) => new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, roughnessMap: t.rough, roughness: 1, ...extra });
  const darkMat = facade(winB), winMat = facade(winA, { emissive: 0xffc877, emissiveMap: winA.glow, emissiveIntensity: 0 });
  const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: zinc.map, normalMap: zinc.normalMap, roughness: 0.55, metalness: 0.25 });
  const tanks = [];
  for (const list of cells.values()) {
    const g = buildingGeometry(list, rnd); tanks.push(...g.tanks);
    for (const [geo, mat] of [[g.lit, winMat], [g.dark, darkMat], [g.plain, plainMat], [g.roofs, roofMat]]) {
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; root.add(m);
    }
  }
  // Tandon air di atap datar.
  const tankGeo = (color) => mergeParts([{ geo: new THREE.CylinderGeometry(0.62, 0.62, 1.25, 9), color, surf: [0.5, 0, 0], y: 1.25 }, { geo: new THREE.CylinderGeometry(0.2, 0.62, 0.25, 9), color, surf: [0.5, 0, 0], y: 2.0 },
    ...[-0.45, 0.45].flatMap((x) => [-0.45, 0.45].map((z) => ({ geo: new THREE.BoxGeometry(0.07, 0.62, 0.07), color: 0x55585c, x, y: 0.31, z })))]);
  [[0xd9702a, 0, 0.55], [0x2f6fa8, 0.55, 0.8], [0xb9bec2, 0.8, 1]].forEach(([hex, lo, hi]) => root.add(...instanced(tankGeo(hex), vertexMat, tanks.filter((t) => t[3] >= lo && t[3] < hi).map(([x, z, h]) => [x, z, h]), (o, [x, z, h]) => o.position.set(x, h, z), 700)));

  // Pohon, kelapa, musamus.
  const sc = scatter(data, 7);
  const clearOf = ([x, z]) => !clear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 3); // jangan tumbuh menembus landmark
  const wet = [...(data.sea || []), ...(data.water || []), ...(data.beach || [])].map((w) => ({ p: w.p, b: bbox(w.p) }));
  const inWater = (x, z) => wet.some(({ p, b }) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && pointInPolygon(x, z, p));
  const dryLand = (t) => clearOf(t) && !inWater(t[0], t[1]);
  sc.trees = sc.trees.filter(dryLand); sc.palms = [...sc.palms.filter(dryLand), ...palms];
  const side = buildRoadside(data.roads, (x, z, room = 0) => sc.free(x, z, room) && dryLand([x, z])); root.add(...side.meshes);
  const roomy = ([x, z]) => !side.stalls.some((s) => Math.hypot(s.x - x, s.z - z) < 4.5); // warung tidak tertembus pohon
  sc.trees = sc.trees.filter(roomy); sc.palms = sc.palms.filter(roomy);
  const blocked = (x, z) => inWater(x, z) || clear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 5);
  const vegetation = createVegetation(root, sc, { quality, blocked });
  const musGeo = new THREE.LatheGeometry([[0.01, 3.3], [0.22, 3.1], [0.34, 2.4], [0.55, 1.7], [0.6, 1.0], [0.85, 0.35], [1.0, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 11);
  root.add(...instanced(musGeo, new THREE.MeshStandardMaterial({ color: 0xb5764c, map: T.dirtTex(), roughness: 1 }), sc.musamus, (o, [x, z, s]) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 13.1 % 6.28; }));

  // Titik lampu jalan tiap ±40 m di jalan utama.
  const lampPositions = [];
  for (const r of mains) {
    let acc = 20;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, L = Math.hypot(dx, dz);
      for (; acc < L; acc += 40) {
        const off = r.w / 2 + 0.75;
        lampPositions.push([ax + dx * acc / L + dz / L * off, az + dz * acc / L - dx / L * off, Math.atan2(dz, -dx)]); // [x, z, arah lengan lampu ke jalan]
      }
      acc -= L;
    }
  }

  // Yang sudah tertelan kabut tidak perlu digambar.
  let cullX = Infinity, cullZ = 0;
  const cullable = root.children.filter((m) => (m.isInstancedMesh && m.boundingSphere || m.isLineSegments) && m.frustumCulled).map((m) => ({ m, s: m.boundingSphere || m.geometry.boundingSphere, far: m.isLineSegments ? 260 : 700 }));
  // Laut ikut jadi penghalang: mobil berhenti di garis pantai.
  return { root, colliderPolys: [...data.buildings.map((b) => b.p), ...side.polys, ...(data.sea || []).map((s) => s.p)], nightMaterials: [winMat], lampPositions: lampPositions.filter(clearOf), update(dt, x, z) {
    if (Math.hypot(x - cullX, z - cullZ) > 30) { cullX = x; cullZ = z; for (const { m, s, far } of cullable) m.visible = Math.hypot(s.center.x - x, s.center.z - z) - s.radius < far; }
    ripple.offset.x += dt * 0.012; ripple.offset.y += dt * 0.007; vegetation.update(dt, x, z); } };
}
