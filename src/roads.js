// Graf jaringan jalan: jalan terdekat dan rute terpendek (tanpa three).
import { Grid } from './geometry.js';

const key = (x, z) => x + ',' + z;

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, pri) {
    const a = this.a; a.push([pri, item]);
    for (let i = a.length - 1; i > 0;) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top[1];
  }
}

export class RoadNet {
  constructor(roads) {
    this.nodes = new Map();
    this.grid = new Grid(50);
    this.segs = [];
    const node = (x, z) => {
      const k = key(x, z);
      let n = this.nodes.get(k); if (!n) this.nodes.set(k, (n = { x, z, k, edges: [] }));
      return n;
    };
    for (const road of roads) {
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const ax = road.p[i], az = road.p[i + 1], bx = road.p[i + 2], bz = road.p[i + 3];
        const a = node(ax, az), b = node(bx, bz), len = Math.hypot(bx - ax, bz - az);
        a.edges.push({ to: b, len, road }); b.edges.push({ to: a, len, road, wrong: !!road.ow }); // wrong = melawan arah
        const s = { a, b, road };
        this.segs.push(s);
        this.grid.add(s, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      }
    }
    // Komponen terhubung: rute selalu dimulai dan diakhiri di jaringan terbesar.
    let id = 0, bestSize = 0;
    for (const n of this.nodes.values()) {
      if (n.comp != null) continue;
      const stack = [n]; n.comp = id; let size = 0;
      while (stack.length) { const c = stack.pop(); size++; for (const e of c.edges) if (e.to.comp == null) { e.to.comp = id; stack.push(e.to); } }
      if (size > bestSize) { bestSize = size; this.mainComp = id; }
      id++;
    }
  }

  // Label papan jalan yang selalu tampil: nama jalan, "dekat <nama>" (≤200 m), atau keterangan umum.
  streetLabel(x, z) {
    const short = (n) => n.replace(/^Jalan /, 'Jl. ');
    const on = this.nearest(x, z, 15);
    const here = on && on.dist <= on.road.w / 2 + 2 ? on : null;
    if (here?.road.n) return short(here.road.n);
    const named = this.nearest(x, z, 200, (r) => !!r.n);
    if (named) return 'dekat ' + short(named.road.n);
    return here ? 'Jalan tanpa nama' : 'Di luar jalan';
  }

  // Titik reset/spawn: jalan biasa di jaringan utama terdekat; bila tak ada, jalan apa pun.
  snap(x, z) {
    const ok = (r) => !/^(service|track)$/.test(r.t) && this.nodes.get(key(r.p[0], r.p[1]))?.comp === this.mainComp;
    return this.nearest(x, z, 500, ok) || this.nearest(x, z, 4000, ok) || this.nearest(x, z, 4000);
  }

  nearest(x, z, maxDist = 30, filter = null) {
    let best = null;
    for (const s of this.grid.near(x, z, maxDist)) {
      if (filter && !filter(s.road)) continue;
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, L = dx * dx + dz * dz;
      const t = L ? Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / L)) : 0;
      const px = s.a.x + t * dx, pz = s.a.z + t * dz, d = Math.hypot(x - px, z - pz);
      if (d <= maxDist && (!best || d < best.dist)) best = { road: s.road, dist: d, px, pz, t, seg: s, heading: Math.atan2(-dx, -dz) };
    }
    return best;
  }

  // Rute dari proyeksi A ke proyeksi B; bila B tak terhubung, berakhir di simpul terdekat B yang terjangkau.
  route(ax, az, bx, bz) {
    const onMain = (r) => this.nodes.get(key(r.p[0], r.p[1]))?.comp === this.mainComp;
    const s = this.nearest(ax, az, 300, onMain) || this.nearest(ax, az, 3000, onMain), g = this.nearest(bx, bz, 300, onMain) || this.nearest(bx, bz, 3000, onMain);
    if (!s || !g) return [[ax, az], [bx, bz]];
    const S = [s.px, s.pz], G = [g.px, g.pz];
    if (s.seg === g.seg) return [S, G];
    const dist = new Map(), prev = new Map(), heap = new Heap();
    const h = (n) => Math.hypot(n.x - G[0], n.z - G[1]);
    for (const n of [s.seg.a, s.seg.b]) {
      const d = Math.hypot(n.x - S[0], n.z - S[1]);
      if (!dist.has(n.k) || d < dist.get(n.k)) { dist.set(n.k, d); prev.set(n.k, null); heap.push(n, d + h(n)); }
    }
    const goalEnds = new Map([[g.seg.a.k, Math.hypot(g.seg.a.x - G[0], g.seg.a.z - G[1])], [g.seg.b.k, Math.hypot(g.seg.b.x - G[0], g.seg.b.z - G[1])]]);
    let bestEnd = null, bestCost = Infinity, closest = null, closestD = Infinity;
    const done = new Set();
    while (heap.size) {
      const n = heap.pop();
      if (done.has(n.k)) continue;
      done.add(n.k);
      const d = dist.get(n.k);
      if (d >= bestCost) break;
      if (goalEnds.has(n.k) && d + goalEnds.get(n.k) < bestCost) { bestCost = d + goalEnds.get(n.k); bestEnd = n; }
      const hd = Math.hypot(n.x - bx, n.z - bz);
      if (hd < closestD) { closestD = hd; closest = n; }
      for (const e of n.edges) {
        const nd = d + e.len;
        if (nd < (dist.get(e.to.k) ?? Infinity)) { dist.set(e.to.k, nd); prev.set(e.to.k, n); heap.push(e.to, nd + h(e.to)); }
      }
    }
    const end = bestEnd || closest;
    const path = [];
    for (let n = end; n; n = prev.get(n.k)) path.push([n.x, n.z]);
    path.reverse();
    const out = [S];
    for (const p of path) if (p[0] !== out.at(-1)[0] || p[1] !== out.at(-1)[1]) out.push(p);
    if (bestEnd && (G[0] !== out.at(-1)[0] || G[1] !== out.at(-1)[1])) out.push(G);
    return out.length >= 2 ? out : [S, out.at(-1)];
  }
}
