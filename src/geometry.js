// Fungsi geometri murni (tanpa three) untuk polyline/poligon datar [x0,z0,x1,z1,...].

// Pita selebar `width` di bidang y=0. Vertex genap = sisi kiri, ganjil = kanan.
// road = [sisi -1..1, jarak sepanjang jalan (m), setengah lebar] per verteks, untuk shader aspal.
export function ribbon(p, width) {
  const n = p.length / 2, hw = width / 2, cap = width * 2;
  const positions = new Float32Array(n * 6), road = new Float32Array(n * 6), indices = new Uint32Array((n - 1) * 6);
  const nrm = (i) => { // normal kiri segmen i→i+1: (dz, -dx)
    const dx = p[i * 2 + 2] - p[i * 2], dz = p[i * 2 + 3] - p[i * 2 + 1], L = Math.hypot(dx, dz) || 1;
    return [dz / L, -dx / L];
  };
  let along = 0;
  for (let i = 0; i < n; i++) {
    if (i) along += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    road.set([-1, along, hw, 1, along, hw], i * 6);
    const a = nrm(Math.max(0, i - 1)), b = nrm(Math.min(n - 2, i));
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz);
    let len = hw;
    if (ml < 1e-6) { mx = b[0]; mz = b[1]; }
    else { mx /= ml; mz /= ml; len = Math.min(hw / Math.max(1e-6, mx * b[0] + mz * b[1]), cap); }
    const x = p[i * 2], z = p[i * 2 + 1], o = i * 6;
    positions[o] = x + mx * len; positions[o + 2] = z + mz * len;
    positions[o + 3] = x - mx * len; positions[o + 5] = z - mz * len;
  }
  for (let i = 0; i < n - 1; i++) indices.set([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2], i * 6);
  return { positions, indices, road };
}

export function polygonArea(p) {
  let a = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(a / 2);
}

export function pointInPolygon(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

export function distToPolyline(x, z, p) {
  let d = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) d = Math.min(d, segDist(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return d;
}

export function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Grid spasial sederhana: item → sel berdasarkan kotak batasnya.
export class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  add(item, minX, minZ, maxX, maxZ) {
    const c = this.cell;
    for (let x = Math.floor(minX / c); x <= Math.floor(maxX / c); x++)
      for (let z = Math.floor(minZ / c); z <= Math.floor(maxZ / c); z++) {
        const k = x * 100003 + z;
        let a = this.map.get(k); if (!a) this.map.set(k, (a = []));
        a.push(item);
      }
  }
  near(x, z, r = 0) {
    const c = this.cell, out = new Set();
    for (let gx = Math.floor((x - r) / c); gx <= Math.floor((x + r) / c); gx++)
      for (let gz = Math.floor((z - r) / c); gz <= Math.floor((z + r) / c); gz++)
        for (const it of this.map.get(gx * 100003 + gz) || []) out.add(it);
    return out;
  }
}

export function bbox(p) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]); }
  return [a, b, c, d];
}

// Sisi-sisi dinding [ax, az, bx, bz, nx, nz] yang urutannya membuat segitiga (a, b, b+tinggi)
// menghadap KELUAR, dengan normal (nx, nz) keluar. Tidak bergantung arah putaran poligon.
export function wallEdges(p) {
  const n = p.length / 2, out = [];
  let s = 0; for (let i = 0, j = n - 1; i < n; j = i++) s += (p[j * 2] - p[i * 2]) * (p[j * 2 + 1] + p[i * 2 + 1]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    let ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1];
    if (s > 0) [ax, az, bx, bz] = [bx, bz, ax, az];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez) || 1;
    out.push([ax, az, bx, bz, -ez / L, ex / L]);
  }
  return out;
}
