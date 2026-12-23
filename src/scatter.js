// Penempatan pohon, kelapa, dan musamus secara prosedural (tetap per seed).
import { mulberry32, Grid, bbox, pointInPolygon, segDist, distToPolyline } from './geometry.js';

export function scatter(data, seed) {
  const rnd = mulberry32(seed);
  const bGrid = new Grid(50), rGrid = new Grid(50);
  for (const b of data.buildings) bGrid.add(b, ...bbox(b.p));
  for (const r of data.roads)
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const s = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w];
      rGrid.add(s, Math.min(s[0], s[2]) - 10, Math.min(s[1], s[3]) - 10, Math.max(s[0], s[2]) + 10, Math.max(s[1], s[3]) + 10);
    }
  const coasts = (data.coast || []).map((c) => c.p);
  const nearCoast = (x, z) => coasts.some((p) => distToPolyline(x, z, p) < 150);
  const free = (x, z, buildingClear) => {
    for (const s of rGrid.near(x, z)) if (segDist(x, z, s[0], s[1], s[2], s[3]) <= s[4] / 2 + 1.5) return false;
    for (const b of bGrid.near(x, z, buildingClear)) {
      if (buildingClear > 0) { const [a, c, d, e] = bbox(b.p); if (x > a - buildingClear && x < d + buildingClear && z > c - buildingClear && z < e + buildingClear) return false; }
      else if (pointInPolygon(x, z, b.p)) return false;
    }
    return true;
  };
  const trees = [], palms = [], musamus = [];
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const inside = (x, z) => x > minX && x < maxX && z > minZ && z < maxZ;

  for (const r of data.roads) {
    const track = r.t === 'track';
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const nx = dz / L, nz = -dx / L;
      for (let s = rnd() * 18; s < L; s += 14 + rnd() * 10) {
        for (const side of [1, -1]) {
          if (rnd() < 0.35) continue;
          const off = r.w / 2 + 6 + rnd() * 8, t = s / L;
          const x = ax + dx * t + nx * off * side, z = az + dz * t + nz * off * side;
          if (!inside(x, z) || !free(x, z, 0)) continue;
          const sc = 0.75 + rnd() * 0.6;
          if (nearCoast(x, z)) palms.push([x, z, sc]);
          else if (track && rnd() < 0.5) {
            if (free(x, z, 60)) musamus.push([x, z, 0.7 + rnd() * 0.7]);
          } else trees.push([x, z, sc]);
        }
      }
    }
  }
  return { trees, palms, musamus, free };
}
