// Membangun mesh kota dari data/merauke.json.
import * as THREE from 'three';
import { ribbon, polygonArea, mulberry32, bbox } from './geometry.js';
import { scatter } from './scatter.js';

const Y = { beach: 0.04, sea: 0.06, water: 0.08, aero: 0.1, track: 0.12, service: 0.13, minor: 0.14, main: 0.15, mark: 0.17 };
const ROAD_BUCKET = (t) => {
  const b = t.replace('_link', '');
  if (['motorway', 'trunk', 'primary', 'secondary'].includes(b)) return 'main';
  if (b === 'service') return 'service';
  if (b === 'track') return 'track';
  return 'minor';
};
const ROAD_COLOR = { main: 0x3a3a3c, minor: 0x46464a, service: 0x525256, track: 0x8d6b47 };
const WALLS = [0xf2e6d0, 0xe9d8b4, 0xd9e4d2, 0xf0d2c0, 0xdfe7ee, 0xf4f0e6, 0xe8cfa0, 0xcfe0d8, 0xf1dcd4];
const ROOFS = [0x8e9aa3, 0x9c4a32, 0x7f8a90, 0xa95a3c, 0x6f7b82];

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
  return g;
}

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

function buildingGeometry(list, rnd) {
  const pos = [], col = [], nor = [], win = [];
  const c = new THREE.Color();
  const push = (arr, ...v) => { for (const x of v) arr.push(x); };
  for (const b of list) {
    const p = b.p, n = p.length / 2, h = b.h;
    // orientasi: dinding menghadap keluar
    let s = 0; for (let i = 0, j = n - 1; i < n; j = i++) s += (p[j * 2] - p[i * 2]) * (p[j * 2 + 1] + p[i * 2 + 1]);
    const ccw = s > 0;
    const wall = c.setHex(WALLS[Math.floor(rnd() * WALLS.length)]).clone();
    const shade = 0.88 + rnd() * 0.12; wall.multiplyScalar(shade);
    const roof = c.setHex(ROOFS[Math.floor(rnd() * ROOFS.length)]).clone();
    const lit = rnd() < 0.55;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1];
      if (!ccw) [ax, az, bx, bz] = [bx, bz, ax, az];
      const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez) || 1;
      const nx = ez / L, nz = -ex / L; // keluar untuk urutan berlawanan jarum jam di layar
      push(pos, ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az);
      for (let k = 0; k < 6; k++) { push(nor, nx, 0, nz); push(col, wall.r, wall.g, wall.b); }
      if (lit && L > 4) {
        const ox = nx * 0.06, oz = nz * 0.06, m = Math.min(1.2, L * 0.15);
        const sx = ax + ex / L * m + ox, sz = az + ez / L * m + oz, tx = bx - ex / L * m + ox, tz = bz - ez / L * m + oz;
        for (let f = 0; f * 3.5 + 2.2 < h; f++) {
          const y0 = f * 3.5 + 1.1, y1 = y0 + 1.1;
          push(win, sx, y0, sz, tx, y0, tz, tx, y1, tz, sx, y0, sz, tx, y1, tz, sx, y1, sz);
        }
      }
    }
    // atap: limas untuk bangunan kecil 4 sisi, datar untuk lainnya
    if (n === 4 && polygonArea(p) < 200) {
      let cx = 0, cz = 0; for (let i = 0; i < 4; i++) { cx += p[i * 2] / 4; cz += p[i * 2 + 1] / 4; }
      const top = h + 1.6;
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        let ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1];
        if (!ccw) [ax, az, bx, bz] = [bx, bz, ax, az];
        // normal = u × v dengan u = b−a (datar), v = puncak−a; balik urutan bila menghadap bawah
        const ux = bx - ax, uz = bz - az, vx = cx - ax, vy = top - h, vz = cz - az;
        let nx = -uz * vy, ny = uz * vx - ux * vz, nz = ux * vy;
        if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; push(pos, ax, h, az, cx, top, cz, bx, h, bz); }
        else push(pos, ax, h, az, bx, h, bz, cx, top, cz);
        const l = Math.hypot(nx, ny, nz) || 1;
        for (let k = 0; k < 3; k++) { push(nor, nx / l, ny / l, nz / l); push(col, roof.r, roof.g, roof.b); }
      }
    } else {
      const f = fillPoly(p, h);
      for (const k of f.indices) { push(pos, f.positions[k * 3], h, f.positions[k * 3 + 2]); push(nor, 0, 1, 0); push(col, roof.r, roof.g, roof.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  let w = null;
  if (win.length) { w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(win, 3)); w.computeVertexNormals(); }
  return [g, w];
}

// InstancedMesh dipecah per sel supaya yang di luar layar tidak digambar.
function instanced(geo, mat, items, place, cell = 500) {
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

export function buildWorld(data, scene, clear = []) {
  // Bangunan OSM di area landmark diganti model buatan tangan.
  const keep = (b) => { const [a, c, d, e] = bbox(b.p), x = (a + d) / 2, z = (c + e) / 2; return !clear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r); };
  data = { ...data, buildings: data.buildings.filter(keep) };
  const rnd = mulberry32(2026);
  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  const { minX, maxX, minZ, maxZ } = data.bounds;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX + 1000, maxZ - minZ + 1000),
    new THREE.MeshLambertMaterial({ color: 0x7d9752 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  ground.receiveShadow = true; root.add(ground);

  // Lapisan datar bertumpuk: polygonOffset mencegah kedip (z-fighting) dari jauh.
  const layer = (y) => ({ polygonOffset: true, polygonOffsetFactor: -Math.round(y * 50), polygonOffsetUnits: -Math.round(y * 200) });
  const flat = (parts, y, color, extra = {}) => {
    if (!parts.length) return null;
    const mesh = new THREE.Mesh(merge(parts, y), new THREE.MeshLambertMaterial({ color, ...layer(y), ...extra }));
    mesh.receiveShadow = true; root.add(mesh); return mesh;
  };
  const safeFill = (p) => { try { return fillPoly(p); } catch { return null; } };

  flat([...(data.beach || []).map((b) => safeFill(b.p)), ...(data.coast || []).map((c) => ribbon(c.p, 30))].filter(Boolean), Y.beach, 0xe6d3a3);
  const sea = flat((data.sea || []).map((s) => safeFill(s.p)).filter(Boolean), Y.sea, 0x2a6f9a);
  if (sea) sea.material = new THREE.MeshPhongMaterial({ color: 0x2a6f9a, shininess: 80, specular: 0x88aacc, ...layer(Y.sea) });
  flat((data.water || []).map((w) => safeFill(w.p)).filter(Boolean), Y.water, 0x3b7ea6);

  const aero = data.aero || [];
  flat(aero.filter((a) => a.t === 'apron').map((a) => safeFill(a.p)).filter(Boolean), Y.aero, 0x9a9a9c);
  const runways = aero.filter((a) => a.t === 'runway');
  flat(runways.map((a) => ribbon(a.p, a.w)), Y.aero + 0.01, 0x5f6062);
  flat(runways.flatMap((a) => dashes(a.p, 30, 20, 1)), Y.mark, 0xffffff);

  const buckets = { main: [], minor: [], service: [], track: [] };
  for (const r of data.roads) buckets[ROAD_BUCKET(r.t)].push(ribbon(r.p, r.w));
  for (const [k, parts] of Object.entries(buckets)) flat(parts, Y[k], ROAD_COLOR[k]);
  const mains = data.roads.filter((r) => ROAD_BUCKET(r.t) === 'main' && !r.t.endsWith('_link'));
  flat(mains.flatMap((r) => dashes(r.p)), Y.mark, 0xf2f2f2);

  // Bangunan dipecah per sel 1 km supaya bagian di luar layar dilewati.
  const cells = new Map();
  for (const b of data.buildings) {
    const [a, c] = bbox(b.p); const k = Math.floor(a / 1000) + ',' + Math.floor(c / 1000);
    if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b);
  }
  const bMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const winMat = new THREE.MeshLambertMaterial({ color: 0x34404c, emissive: 0xffd58a, emissiveIntensity: 0 });
  for (const list of cells.values()) {
    const [g, w] = buildingGeometry(list, rnd);
    const m = new THREE.Mesh(g, bMat); m.castShadow = true; m.receiveShadow = true; root.add(m);
    if (w) root.add(new THREE.Mesh(w, winMat));
  }

  // Pohon, kelapa, musamus.
  const sc = scatter(data, 7);
  const trunk = new THREE.MeshLambertMaterial({ color: 0x6b4a2f });
  const leaf = new THREE.MeshLambertMaterial({ color: 0x3f7a35, flatShading: true });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 3, 5); trunkGeo.translate(0, 1.5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(2.4, 0); crownGeo.translate(0, 4.4, 0);
  const put = (o, [x, z, s]) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 13.1 % 6.28; };
  root.add(...instanced(trunkGeo, trunk, sc.trees, put), ...instanced(crownGeo, leaf, sc.trees, put));
  const palmTrunk = new THREE.CylinderGeometry(0.16, 0.26, 7, 5); palmTrunk.translate(0, 3.5, 0);
  const palmCrown = new THREE.ConeGeometry(3.4, 1.6, 7, 1, true); palmCrown.rotateX(Math.PI); palmCrown.translate(0, 6.8, 0);
  const palmMat = new THREE.MeshLambertMaterial({ color: 0x4f8a2c, side: THREE.DoubleSide, flatShading: true });
  root.add(...instanced(palmTrunk, new THREE.MeshLambertMaterial({ color: 0x8a6d4e }), sc.palms, put), ...instanced(palmCrown, palmMat, sc.palms, put));
  const musGeo = new THREE.ConeGeometry(0.9, 3.2, 6); musGeo.translate(0, 1.6, 0);
  root.add(...instanced(musGeo, new THREE.MeshLambertMaterial({ color: 0x9a6342, flatShading: true }), sc.musamus, put));

  // Titik lampu jalan tiap ±40 m di jalan utama.
  const lampPositions = [];
  for (const r of mains) {
    let acc = 20;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, L = Math.hypot(dx, dz);
      for (; acc < L; acc += 40) {
        const off = r.w / 2 + 1;
        lampPositions.push([ax + dx * acc / L + dz / L * off, az + dz * acc / L - dx / L * off]);
      }
      acc -= L;
    }
  }

  return { root, colliderPolys: data.buildings.map((b) => b.p), nightMaterials: [winMat], lampPositions };
}
