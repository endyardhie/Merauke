// Membangun mesh kota dari data/merauke.json.
import * as THREE from 'three';
import { ribbon, polygonArea, mulberry32, bbox, wallEdges } from './geometry.js';
import { scatter } from './scatter.js';
import { mergeParts } from './parts.js';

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

// Tekstur fasad 1 "petak" (lebar BAY m × tinggi 1 lantai): dinding putih (dikali warna verteks) + jendela berbingkai.
const BAY = 3, FLOOR = 3.5;
function facadeTextures() {
  const mk = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const map = mk((g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#cfcfcf'; g.fillRect(16, 13, 32, 28);          // bingkai
    g.fillStyle = '#34414d'; g.fillRect(19, 16, 26, 22);          // kaca
    g.fillStyle = '#5b6874'; g.fillRect(31, 16, 2, 22); g.fillRect(19, 26, 26, 2); // kusen
    g.fillStyle = '#b5b5b5'; g.fillRect(14, 41, 36, 3);           // ambang
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const glow = mk((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(19, 16, 12, 10); g.fillRect(33, 16, 12, 10); g.fillRect(19, 28, 12, 10); g.fillRect(33, 28, 12, 10); });
  return { map, glow };
}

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
  const lit = { pos: [], nor: [], col: [], uv: [] }, dark = { pos: [], nor: [], col: [], uv: [] }, plain = { pos: [], nor: [], col: [] };
  const c = new THREE.Color();
  const tri = (o, a, b, d, n, k) => { o.pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) { o.nor.push(...n); o.col.push(k.r, k.g, k.b); } };
  // segitiga dengan normal dari geometri, dibalik bila perlu agar menghadap `want` (+1 atas / -1 bawah)
  const triY = (o, a, b, d, k, want) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.sign(ny) !== want) { [b, d] = [d, b]; nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1; tri(o, a, b, d, [nx / l, ny / l, nz / l], k);
  };
  // quad vertikal a→b dari y0 ke y1, menghadap normal (nx, nz)
  const quad = (o, ax, az, bx, bz, y0, y1, nx, nz, k, uv) => {
    o.pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
    for (let i = 0; i < 6; i++) { o.nor.push(nx, 0, nz); o.col.push(k.r, k.g, k.b); }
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
    if (door && longest >= 3 && area < 400) {
      const [ax, az, bx, bz, nx, nz] = door, L = longest, ux = (bx - ax) / L, uz = (bz - az) / L, mx = (ax + bx) / 2 + nx * 0.05, mz = (az + bz) / 2 + nz * 0.05;
      quad(plain, mx - ux * 0.5, mz - uz * 0.5, mx + ux * 0.5, mz + uz * 0.5, 0.05, 2.15, nx, nz, c.setHex(0x6d4c33).clone());
    }
    if (house) {
      let rmax = 0; for (let i = 0; i < n; i++) rmax = Math.max(rmax, Math.hypot(p[i * 2] - cx, p[i * 2 + 1] - cz));
      const peak = [cx, h + Math.min(3.2, Math.max(1.3, rmax * 0.45)), cz], under = roof.clone().multiplyScalar(0.6);
      for (const [ax, az, bx, bz] of edges) {
        const ea = 0.55 / (Math.hypot(ax - cx, az - cz) || 1), eb = 0.55 / (Math.hypot(bx - cx, bz - cz) || 1); // tritisan
        const A = [ax + (ax - cx) * ea, h - 0.15, az + (az - cz) * ea], B = [bx + (bx - cx) * eb, h - 0.15, bz + (bz - cz) * eb];
        triY(plain, A, B, peak, roof, 1);
        triY(plain, [ax, h, az], [bx, h, bz], B, under, -1); triY(plain, [ax, h, az], B, A, under, -1); // bawah tritisan
      }
    } else {
      const f = fillPoly(p, h);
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
  return { lit: geo(lit), dark: geo(dark), plain: geo(plain) };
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
  const tex = facadeTextures();
  const plainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const darkMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex.map });
  const winMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex.map, emissive: 0xffd58a, emissiveMap: tex.glow, emissiveIntensity: 0 });
  for (const list of cells.values()) {
    const g = buildingGeometry(list, rnd);
    for (const [geo, mat] of [[g.lit, winMat], [g.dark, darkMat], [g.plain, plainMat]]) {
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; root.add(m);
    }
  }

  // Pohon, kelapa, musamus.
  const sc = scatter(data, 7);
  const clearOf = ([x, z]) => !clear.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 3); // jangan tumbuh menembus landmark
  sc.trees = sc.trees.filter(clearOf); sc.palms = sc.palms.filter(clearOf);
  // Variasi pohon (satu geometri berwarna per jenis, shading datar ala low-poly).
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const TRUNK = 0x6b4a2f, fr = mulberry32(31);
  const mix = (p, a, b) => () => (fr() < p ? a : b);
  const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
  const trunkG = (h, r0 = 0.32) => ({ geo: new THREE.CylinderGeometry(r0 * 0.7, r0, h, 5), color: TRUNK, y: h / 2 });
  const blobs = (n, R, y, color, size = 0.22) => Array.from({ length: n }, (_, i) => {
    const a = i / n * 6.283 + fr(), rr = R * (0.75 + fr() * 0.2);
    return { geo: new THREE.OctahedronGeometry(size), color, x: Math.cos(a) * rr, y: y + (fr() - 0.5) * 1.2, z: Math.sin(a) * rr };
  });
  const TREES = [
    { w: 30, geo: mergeParts([trunkG(3), { geo: ico(2.4), y: 4.4, faceColor: mix(0.5, 0x3f7a35, 0x4c8a3c) }]) },                       // rindang
    { w: 14, geo: mergeParts([trunkG(3.4, 0.36), { geo: ico(2.6, 1), y: 4.6, sy: 0.5, sx: 1.25, sz: 1.25, faceColor: mix(0.45, 0xd32f2f, 0x3d7a33) }]) }, // flamboyan bunga merah
    { w: 14, geo: mergeParts([trunkG(2.6), { geo: ico(2.3), y: 3.9, faceColor: mix(0.5, 0x2e6b2f, 0x255a27) }, ...blobs(8, 2.6, 3.5, 0xffa726, 0.24)]) }, // mangga berbuah
    { w: 10, geo: mergeParts([trunkG(3.2, 0.28), { geo: ico(2.1, 1), y: 4.6, faceColor: mix(0.55, 0xfdd835, 0x689f38) }]) },              // tabebuya kuning
    { w: 14, geo: mergeParts([{ geo: ico(1.4, 1), y: 1.1, sy: 0.8, faceColor: mix(0.5, 0xec407a, 0x43a047) }, ...blobs(6, 1.6, 1.2, 0xf8bbd0, 0.2)]) }, // bugenvil
    { w: 10, geo: mergeParts([trunkG(1.6, 0.22), { geo: new THREE.ConeGeometry(1.6, 3.2, 7), color: 0x2f6a3a, y: 3.0 }, { geo: new THREE.ConeGeometry(1.2, 2.4, 7), color: 0x36773f, y: 4.6 }]) }, // cemara
  ];
  const total = TREES.reduce((t, k) => t + k.w, 0), kindRnd = mulberry32(77), byKind = TREES.map(() => []);
  for (const t of sc.trees) { let r = kindRnd() * total, k = 0; while ((r -= TREES[k].w) > 0) k++; byKind[k].push(t); }
  const put = (o, [x, z, s]) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = x * 13.1 % 6.28; };
  TREES.forEach((k, i) => root.add(...instanced(k.geo, treeMat, byKind[i], put, 1000)));
  // kelapa dengan buah
  const palmGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.16, 0.26, 7, 5), color: 0x8a6d4e, y: 3.5 },
    { geo: new THREE.ConeGeometry(3.4, 1.6, 7, 1, true), color: 0x4f8a2c, y: 6.8, rx: Math.PI },
    ...blobs(4, 0.35, 6.7, 0x7a5a2a, 0.25),
  ]);
  root.add(...instanced(palmGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), sc.palms, put));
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

  // Laut ikut jadi penghalang: mobil berhenti di garis pantai.
  return { root, colliderPolys: [...data.buildings.map((b) => b.p), ...(data.sea || []).map((s) => s.p)], nightMaterials: [winMat], lampPositions };
}
