// Titik pada ruas a→b di parameter t, digeser `offset` m ke KIRI (lalu lintas Indonesia di kiri).
export function lanePoint(ax, az, bx, bz, t, offset) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
  return [ax + dx * t + dz / L * offset, az + dz * t - dx / L * offset];
}

// Apakah o ada di depan a (≤12 m, selebar lajur)?
export function inFront(a, o) {
  const fx = -Math.sin(a.h), fz = -Math.cos(a.h), dx = o.x - a.x, dz = o.z - a.z, ahead = dx * fx + dz * fz;
  return ahead > 0 && ahead < 12 && Math.abs(dx * fz - dz * fx) < 2.6;
}
// Ikuti yang searah, abaikan yang berlawanan (lajur lain). Di persilangan atau saat dua jalan menyatu,
// hanya satu pihak yang mengalah (first) supaya tidak saling tunggu selamanya.
export function yields(a, o, first) {
  const same = Math.cos(a.h - o.h);
  return same > -0.5 && inFront(a, o) && (first || (same > 0.5 && !inFront(o, a)));
}
