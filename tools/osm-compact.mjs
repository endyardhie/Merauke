// Mengubah elemen Overpass (JSON) menjadi format ringkas data/merauke.json.
import { project, unproject, BOUNDS, LANDMARKS } from '../src/geo.js';

const BASE_WIDTH = {
  motorway: 14, trunk: 12, primary: 12, secondary: 10, tertiary: 8,
  residential: 6, unclassified: 6, living_street: 6, service: 4, track: 2.5,
};
const MAIN = new Set(['motorway', 'trunk', 'primary', 'secondary']);
const MARGIN = 200;
const r1 = (v) => Math.round(v * 10) / 10;

export function roadWidth(tags) {
  const hw = tags.highway || '';
  const link = hw.endsWith('_link');
  const base = BASE_WIDTH[link ? hw.slice(0, -5) : hw];
  if (base == null) return null;
  const lanes = parseInt(tags.lanes, 10);
  if (lanes > 0) return r1(lanes * 3.2);
  return link ? r1(base * 0.7) : base;
}

// Angka acak tetap per id OSM, supaya kota selalu sama setiap kali dimuat.
function seeded(id) {
  let t = (Number(id) * 2654435761) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function buildingHeight(tags, id, areaM2, nearMainRoad) {
  const h = parseFloat(tags.height);
  if (h > 0) return h;
  const lv = parseFloat(tags['building:levels']);
  if (lv > 0) return lv * 3.5;
  if (tags.building === 'mosque' || tags.building === 'church') return 9;
  const r = seeded(id);
  return nearMainRoad && areaM2 > 80 ? 7 + r * 3.5 : 3.5 + r * 3.5;
}

export function tiles(bounds, size = 2000) {
  const out = [];
  for (let x = bounds.minX; x < bounds.maxX; x += size)
    for (let z = bounds.minZ; z < bounds.maxZ; z += size) {
      const [n, w] = unproject(x, z), [s, e] = unproject(x + size, z + size);
      out.push({ s, w, n, e });
    }
  return out;
}



function area(p) {
  let a = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(a / 2);
}
function centroid(p) {
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return [x / (p.length / 2), z / (p.length / 2)];
}
function inBox(x, z, b, m = 0) { return x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m; }
function anyInBox(p, b, m) { for (let i = 0; i < p.length; i += 2) if (inBox(p[i], p[i + 1], b, m)) return true; return false; }
function pointInPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

const grow = (b, m) => ({ minX: b.minX - m, maxX: b.maxX + m, minZ: b.minZ - m, maxZ: b.maxZ + m });

// Menyambung potongan tepi (arah bebas) menjadi satu cincin tertutup, atau null bila ada yang putus.
function joinRing(lines) {
  const rest = lines.filter((l) => l.length >= 4), out = rest.shift()?.slice();
  if (!out) return null;
  while (rest.length) {
    const x = out.at(-2), z = out.at(-1);
    const i = rest.findIndex((l) => (l[0] === x && l[1] === z) || (l.at(-2) === x && l.at(-1) === z));
    if (i < 0) return null;
    const [l] = rest.splice(i, 1);
    if (l[0] === x && l[1] === z) out.push(...l.slice(2));
    else for (let k = l.length - 4; k >= 0; k -= 2) out.push(l[k], l[k + 1]);
  }
  return out[0] === out.at(-2) && out[1] === out.at(-1) ? out.slice(0, -2) : null;
}

// Potong poligon ke kotak (Sutherland–Hodgman).
function clipPoly(p, b) {
  for (const [ax, lim, sign] of [[0, b.minX, 1], [0, b.maxX, -1], [1, b.minZ, 1], [1, b.maxZ, -1]]) {
    const out = [], n = p.length;
    for (let i = 0; i < n; i += 2) {
      const A = [p[i], p[i + 1]], B = [p[(i + 2) % n], p[(i + 3) % n]], da = (A[ax] - lim) * sign, db = (B[ax] - lim) * sign;
      if (da >= 0) out.push(...A);
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); }
    }
    p = out;
  }
  return p;
}

// Menyambung potongan garis (array datar) yang ujungnya bertemu.
function chainLines(lines) {
  const key = (x, z) => x + ',' + z;
  const byStart = new Map();
  lines.forEach((l, i) => byStart.set(key(l[0], l[1]), i));
  const used = new Set(), out = [];
  const hasPred = new Set(lines.map((l) => key(l[l.length - 2], l[l.length - 1])));
  const order = [...lines.keys()].sort((a, b) => hasPred.has(key(lines[a][0], lines[a][1])) - hasPred.has(key(lines[b][0], lines[b][1])));
  for (const i of order) {
    if (used.has(i)) continue;
    used.add(i);
    let chain = [...lines[i]];
    for (;;) {
      const n = byStart.get(key(chain[chain.length - 2], chain[chain.length - 1]));
      if (n == null || used.has(n)) break;
      used.add(n);
      chain = chain.concat(lines[n].slice(2));
    }
    out.push(chain);
  }
  return out;
}

// Laut ada di sisi KANAN garis pantai (konvensi OSM). Potong garis ke kotak,
// tutup lewat tepi kotak, lalu pilih penutupan yang berisi titik di kanan garis.
export function seaFromCoast(chains, box) {
  const polys = [];
  const perim = (x, z) => {
    const W = box.maxX - box.minX, H = box.maxZ - box.minZ, e = 1e-6;
    if (Math.abs(z - box.minZ) < e) return x - box.minX;
    if (Math.abs(x - box.maxX) < e) return W + (z - box.minZ);
    if (Math.abs(z - box.maxZ) < e) return W + H + (box.maxX - x);
    return 2 * W + H + (box.maxZ - z);
  };
  const corners = [[box.maxX, box.minZ], [box.maxX, box.maxZ], [box.minX, box.maxZ], [box.minX, box.minZ]];
  const W = box.maxX - box.minX, H = box.maxZ - box.minZ, P = 2 * (W + H);
  const cornerT = [W, W + H, 2 * W + H, P];
  // Liang–Barsky: potongan segmen a→b di dalam kotak, atau null.
  const clipSeg = (ax, az, bx, bz) => {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    for (const [p, q] of [[-dx, ax - box.minX], [dx, box.maxX - ax], [-dz, az - box.minZ], [dz, box.maxZ - az]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return [ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1, t0 > 0, t1 < 1];
  };
  for (const c of chains) {
    const n = c.length / 2;
    if (n < 2) continue;
    if (c[0] === c[c.length - 2] && c[1] === c[c.length - 1]) continue; // pulau tertutup: daratan
    // Ambil potongan terpanjang yang masuk lewat tepi kotak dan keluar lewat tepi kotak.
    let cur = null, best = null;
    for (let i = 0; i + 1 < n; i++) {
      const s = clipSeg(c[i * 2], c[i * 2 + 1], c[i * 2 + 2], c[i * 2 + 3]);
      if (!s) { cur = null; continue; }
      if (s[4] || !cur) cur = { pts: [s[0], s[1]], entered: s[4] };
      cur.pts.push(s[2], s[3]);
      if (s[5]) { if (cur.entered && (!best || cur.pts.length > best.length)) best = cur.pts; cur = null; }
    }
    if (!best) continue;
    const run = best;
    const tExit = perim(run[run.length - 2], run[run.length - 1]), tEntry = perim(run[0], run[1]);
    const walk = (dir) => {
      const pts = [...run];
      const ordered = cornerT.map((t, k) => ({ t, k }))
        .map(({ t, k }) => ({ k, d: dir > 0 ? (t - tExit + P) % P : (tExit - t + P) % P }))
        .sort((a, b) => a.d - b.d);
      const span = dir > 0 ? (tEntry - tExit + P) % P : (tExit - tEntry + P) % P;
      for (const { k, d } of ordered) if (d > 0 && d < span) pts.push(...corners[k]);
      return pts;
    };
    const ax = run[0], az = run[1], bx = run[2], bz = run[3];
    let dx = bx - ax, dz = bz - az; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const tx = (ax + bx) / 2 - dz, tz = (az + bz) / 2 + dx; // 1 m ke kanan
    const cand = [walk(1), walk(-1)];
    polys.push(cand.find((p) => pointInPoly(tx, tz, p)) || cand[0]);
  }
  return polys;
}

export function compact(elements, opts = {}) {
  const b = BOUNDS;
  const nodes = new Map(), ways = new Map();
  let tugu = null;
  for (const e of elements) {
    if (e.type === 'node') {
      const [x, z] = project(e.lat, e.lon);
      nodes.set(e.id, [r1(x), r1(z)]);
      if (e.tags?.name && /libra/i.test(e.tags.name)) tugu = [r1(x), r1(z)];
    } else if (e.type === 'way') ways.set(e.id, e);
  }
  const pts = (w) => {
    const p = [];
    for (const id of w.nodes || []) { const n = nodes.get(id); if (n) p.push(n[0], n[1]); }
    return p;
  };
  const closedPoly = (w) => {
    const p = pts(w);
    if (p.length < 8 || p[0] !== p[p.length - 2] || p[1] !== p[p.length - 1]) return null;
    return p.slice(0, -2);
  };

  const clearAreas = Object.values(LANDMARKS).filter((l) => l.clear > 0);
  const landmarkHit = (p) => { for (let i = 0; i < p.length; i += 2) if (clearAreas.some((l) => Math.hypot(p[i] - l.x, p[i + 1] - l.z) < l.clear)) return true; return false; };
  const roads = [], rawBuildings = [], water = [], beach = [], coastLines = [], aero = [], roundabouts = [];
  const addArea = (tags, poly, id) => {
    if (!poly || !anyInBox(poly, b, MARGIN)) return;
    if (tags.building) rawBuildings.push({ id, tags, p: poly });
    else if (tags.natural === 'water' || tags.waterway === 'riverbank' || tags.water) water.push({ p: poly });
    else if (tags.natural === 'beach') beach.push({ p: poly });
    else if (tags.aeroway === 'apron' || tags.aeroway === 'terminal') aero.push({ t: tags.aeroway, p: poly });
  };

  for (const w of ways.values()) {
    const t = w.tags;
    if (!t) continue;
    if (t.highway) {
      const width = roadWidth(t);
      const p = pts(w);
      if (width == null || p.length < 4 || !anyInBox(p, b, MARGIN)) continue;
      // jalan servis di dalam area landmark (mis. halaman masjid) diganti model landmark
      if (t.highway === 'service' && landmarkHit(p)) continue;
      roads.push({ id: w.id, t: t.highway, n: t.name || null, w: width, ow: t.oneway === 'yes' ? 1 : 0, p });
      if (t.junction === 'roundabout') roundabouts.push(centroid(closedPoly(w) || p));
    } else if (t.aeroway === 'runway') {
      const p = pts(w);
      if (p.length >= 4 && anyInBox(p, b, MARGIN)) aero.push({ t: 'runway', w: parseFloat(t.width) || 45, p });
    } else if (t.natural === 'coastline') {
      const p = pts(w);
      if (p.length >= 4) coastLines.push(p);
    } else addArea(t, closedPoly(w), w.id);
  }
  for (const e of elements) {
    if (e.type !== 'relation' || e.tags?.type !== 'multipolygon') continue;
    const pieces = [];
    for (const m of e.members || []) {
      if (m.type !== 'way' || m.role !== 'outer') continue;
      const w = ways.get(m.ref);
      if (!w) continue;
      const p = closedPoly(w);
      if (p) addArea(e.tags, p, e.id * 10 + (m.ref % 10)); else pieces.push(pts(w));
    }
    // Sungai besar: garis tepinya terpecah menjadi beberapa way.
    const ring = e.tags.natural === 'water' && joinRing(pieces);
    if (ring) water.push({ p: clipPoly(ring, grow(b, 600)).map(r1), river: 1 });
  }

  // Grid ruas jalan utama (sel 100 m) untuk menentukan bangunan "ruko".
  const grid = new Map();
  for (const r of roads) {
    if (!MAIN.has(r.t.replace('_link', ''))) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const k = Math.floor(r.p[i] / 100) + ',' + Math.floor(r.p[i + 1] / 100);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]]);
    }
  }
  const nearMain = (x, z) => {
    const gx = Math.floor(x / 100), gz = Math.floor(z / 100);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const s of grid.get(gx + i + ',' + (gz + j)) || []) if (segDist(x, z, ...s) <= 25) return true;
    return false;
  };
  const buildings = [];
  for (const rb of rawBuildings) {
    const a = area(rb.p);
    if (a < 12) continue;
    const [cx, cz] = centroid(rb.p);
    if (clearAreas.some((l) => Math.hypot(cx - l.x, cz - l.z) < l.clear)) continue;
    buildings.push({ id: rb.id, h: r1(buildingHeight(rb.tags, rb.id, a, nearMain(cx, cz))), p: rb.p });
  }

  if (!tugu && roundabouts.length) {
    const m = LANDMARKS.masjid;
    tugu = roundabouts.reduce((a, c) => (Math.hypot(c[0] - m.x, c[1] - m.z) < Math.hypot(a[0] - m.x, a[1] - m.z) ? c : a));
    tugu = [r1(tugu[0]), r1(tugu[1])];
  }

  const coast = chainLines(coastLines);
  const seaBox = grow(b, 600);
  const sea = opts.seaFallback ? opts.seaFallback.map((p) => ({ p })) : seaFromCoast(coast, seaBox).map((p) => ({ p: p.map(r1) }));

  return {
    v: 1, bounds: { ...b }, roads, buildings, water, beach,
    sea, coast: coast.filter((p) => anyInBox(p, b, MARGIN)).map((p) => ({ p })), aero,
    pois: { tuguLibra: tugu },
  };
}
