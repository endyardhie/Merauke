// Titik pada ruas a→b di parameter t, digeser `offset` m ke KIRI (lalu lintas Indonesia di kiri).
export function lanePoint(ax, az, bx, bz, t, offset) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
  return [ax + dx * t + dz / L * offset, az + dz * t - dx / L * offset];
}
