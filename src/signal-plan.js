// Logika lampu merah tanpa three: arah masuk simpang, urutan warna, dan jarak ke garis henti.

// Detik tiap tahap: hijau A, kuning A, semua merah, hijau B, kuning B, semua merah.
const STAGES = [[10, 'green', 0], [2.5, 'yellow', 0], [1.5], [9, 'green', 1], [2.5, 'yellow', 1], [1.5]];
export const CYCLE = STAGES.reduce((s, [d]) => s + d, 0);
export function lightAt(t, group) {
  t %= CYCLE;
  for (const [d, color, g] of STAGES) { if (t < d) return g === group ? color : 'red'; t -= d; }
  return 'red';
}

// Titik henti tiap jalan yang masuk simpang: {x, z, dx, dz (arah masuk), w, ow, group}.
export function approaches(net, { x, z, r }) {
  const out = [];
  for (const { a, b, road } of net.grid.near(x, z, r)) {
    if (/^(service|track)$/.test(road.t)) continue;
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (!L) continue;
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, mid = (x - a.x) * dx + (z - a.z) * dz;
    const half = Math.sqrt(r * r - (x - a.x - dx * mid) ** 2 - (z - a.z - dz * mid) ** 2); // NaN bila tidak memotong lingkaran
    for (const [s, dir] of [[mid - half, 1], [mid + half, -1]]) {
      if (!(s >= 0 && s <= L) || (dir < 0 && road.ow)) continue;
      const p = { x: a.x + dx * s, z: a.z + dz * s, dx: dx * dir, dz: dz * dir, w: road.w, ow: road.ow };
      if ((x - p.x) * p.dx + (z - p.z) * p.dz > r * 0.6) out.push(p); // benar-benar menuju tengah simpang
    }
  }
  const main = out.reduce((m, p) => (!m || p.w > m.w ? p : m), null);
  const along = (p) => Math.abs(p.dx * main.dx + p.dz * main.dz);
  for (const p of out) p.group = along(p) > 0.7 ? 0 : 1;
  if (out.length && out.every((p) => !p.group)) out.reduce((m, p) => (along(p) < along(m) ? p : m)).group = 1; // simpang miring
  return out;
}

// Sisa jarak ke garis henti untuk kendaraan di (x, z) yang melaju ke (fx, fz), atau null bila lampu itu bukan untuknya.
export function stopDistance(p, x, z, fx, fz) {
  const ahead = (p.x - x) * p.dx + (p.z - z) * p.dz;
  if (ahead < 0 || ahead > 30 || fx * p.dx + fz * p.dz < 0.8) return null;
  return Math.abs((p.x - x) * p.dz - (p.z - z) * p.dx) < p.w / 2 + 1 ? ahead : null;
}
