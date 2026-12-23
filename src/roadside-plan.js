// Letak tiang listrik, plang nama jalan, dan warung di tepi jalan (tanpa three; tetap per seed).
import { mulberry32, Grid } from './geometry.js';

const WIRED = /^(trunk|primary|secondary|tertiary|residential|unclassified|living_street)$/, BUSY = /^(trunk|primary|secondary|tertiary)$/;

// Jalan menyusuri r.p: visit(x, z, dx, dz) tiap `next()` meter; (dx, dz) = arah jalan.
function walk(p, first, next, visit) {
  let at = first;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz);
    for (; at < L; at += next()) visit(p[i] + dx * at / L, p[i + 1] + dz * at / L, dx / L, dz / L);
    at -= L;
  }
}
const spaced = (cell, min) => { // tolak titik yang terlalu dekat dengan yang sudah ada
  const g = new Grid(cell);
  return (x, z) => { for (const [a, b] of g.near(x, z, min)) if (Math.hypot(a - x, b - z) <= min) return false; g.add([x, z], x, z, x, z); return true; };
};

// → {poles: [[x, z, arah]], spans: [[i, j]]}
export function powerLines(roads, free) {
  const poles = [], spans = [], apart = spaced(30, 9);
  for (const r of roads) {
    if (!WIRED.test(r.t)) continue;
    const side = r.ow ? 1 : -1, off = (r.w / 2 + 2.5) * side; // jalan satu arah: sisi luar, bukan median
    let prev = -1;
    walk(r.p, 14, () => 40, (x, z, dx, dz) => {
      const px = x + dz * off, pz = z - dx * off;
      if (!free(px, pz) || !apart(px, pz)) return;
      poles.push([px, pz, Math.atan2(dx, dz)]);
      const i = poles.length - 1;
      if (prev >= 0 && Math.hypot(poles[prev][0] - px, poles[prev][1] - pz) < 75) spans.push([prev, i]);
      prev = i;
    });
  }
  return { poles, spans };
}

// → [{x, z, h, name}] ; papan sejajar jalannya, terbaca dari jalan yang memotong.
export function nameSigns(roads, free) {
  const out = [];
  for (const r of roads) {
    if (!r.n) continue;
    const p = r.p, n = p.length, name = r.n.replace(/^Jalan /, 'Jl. ');
    for (const [ax, az, bx, bz] of [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]]) {
      const L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L;
      if (out.some((s) => s.name === name && Math.hypot(s.x - ax, s.z - az) < 250)) continue;
      const spot = [9, 13, 18].flatMap((d) => [1, -1].map((k) => [ax + dx * d + dz * k * (r.w / 2 + 2), az + dz * d - dx * k * (r.w / 2 + 2)])).find(([x, z]) => free(x, z));
      if (spot) out.push({ x: spot[0], z: spot[1], h: Math.atan2(-dz, dx), name });
    }
  }
  return out;
}

// → [{x, z, h, kind 0..1}] ; menghadap ke jalan.
export function stalls(roads, free, seed) {
  const rnd = mulberry32(seed), out = [], apart = spaced(80, 60);
  for (const r of roads) {
    const busy = BUSY.test(r.t);
    if (!busy && r.t !== 'residential') continue;
    walk(r.p, 25 + rnd() * 60, () => 45 + rnd() * 70, (x, z, dx, dz) => {
      if (rnd() > (busy ? 0.55 : 0.1)) return;
      const k = r.ow || rnd() < 0.5 ? 1 : -1, off = (r.w / 2 + 4.6) * k, px = x + dz * off, pz = z - dx * off;
      if (free(px, pz) && apart(px, pz)) out.push({ x: px, z: pz, h: Math.atan2(dz * k, -dx * k), kind: rnd() });
    });
  }
  return out;
}
