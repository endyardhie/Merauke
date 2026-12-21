// Berburu noken tersembunyi: pilih titik tersebar (jarak minimal minGap) dari kandidat, deterministik per seed.
export function pickHiddenSpots(cands, n, minGap, rnd) {
  const pool = cands.map((p, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => cands[i]);
  const out = [];
  for (const p of pool) {
    if (out.length >= n) break;
    if (out.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= minGap)) out.push(p);
  }
  return out;
}
