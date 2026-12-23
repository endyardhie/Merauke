// Menahan mobil di tepi sungai: jalan dermaga dan geladak tetap bisa dilewati (tanpa three).
import { pointInPolygon } from './geometry.js';

export function createWaterGuard(data, net, decks = []) {
  const rivers = (data.water || []).filter((w) => w.river).map((w) => w.p);
  const wet = (x, z) => {
    if (!rivers.some((p) => pointInPolygon(x, z, p)) || decks.some((p) => pointInPolygon(x, z, p))) return false;
    const n = net.nearest(x, z, 10);
    return !n || n.dist > n.road.w / 2 + 1;
  };
  let dry = null;
  // true bila mobil baru saja dihentikan di tepi air
  return (car) => {
    if (!wet(car.x, car.z)) { dry = [car.x, car.z]; return false; }
    if (!dry) return false;
    const dx = dry[0] - car.x, dz = dry[1] - car.z, L = Math.hypot(dx, dz) || 1;
    [car.x, car.z] = dry; car.applyHit(dx / L, dz / L);
    return true;
  };
}
