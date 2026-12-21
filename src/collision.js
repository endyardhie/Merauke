// Tabrakan lingkaran lawan poligon/lingkaran di bidang xz (tanpa three).
import { Grid, bbox, pointInPolygon } from './geometry.js';

function closestOnEdges(x, z, p) {
  let best = Infinity, bx = 0, bz = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, L = dx * dx + dz * dz;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
    const cx = ax + t * dx, cz = az + t * dz, d = Math.hypot(x - cx, z - cz);
    if (d < best) { best = d; bx = cx; bz = cz; }
  }
  return [best, bx, bz];
}

export class Collider {
  constructor(polys, cell = 50) {
    this.grid = new Grid(cell);
    for (const p of polys) this.grid.add(p, ...bbox(p));
  }
  add(p) { this.grid.add(p, ...bbox(p)); }
  resolve(x, z, r) {
    let hit = false, nx = 0, nz = 0;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const p of this.grid.near(x, z, r)) {
        const inside = pointInPolygon(x, z, p);
        const [d, cx, cz] = closestOnEdges(x, z, p);
        if (!inside && d >= r) continue;
        let ux = x - cx, uz = z - cz; const L = Math.hypot(ux, uz) || 1;
        ux /= L; uz /= L;
        if (inside) { ux = -ux; uz = -uz; }
        x = cx + ux * r; z = cz + uz * r;
        nx = ux; nz = uz; hit = moved = true;
      }
      if (!moved) break;
    }
    return { x, z, hit, nx, nz };
  }
}

export function pushCircle(x, z, r, cx, cz, cr) {
  const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), min = r + cr;
  if (d >= min) return { x, z, hit: false, nx: 0, nz: 0 };
  const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
  return { x: cx + nx * min, z: cz + nz * min, hit: true, nx, nz };
}
