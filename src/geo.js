// Proyeksi equirectangular lokal: cukup akurat untuk area 6×6 km.
export const ORIGIN = { lat: -8.4932, lon: 140.4018 };
export const BOUNDS = { minX: -3200, maxX: 2800, minZ: -2000, maxZ: 4000 };
const KX = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);
const KZ = 110540;

export const project = (lat, lon) => [(lon - ORIGIN.lon) * KX, -(lat - ORIGIN.lat) * KZ];
export const unproject = (x, z) => [ORIGIN.lat - z / KZ, ORIGIN.lon + x / KX];

// clear = radius (m) bangunan OSM yang dihapus karena diganti model landmark.
export const LANDMARKS = {
  masjid: { x: -94, z: 100, name: 'Masjid Raya Al-Aqsha', clear: 45 },
  mopah: { x: 1444, z: 2805, name: 'Bandara Mopah', clear: 0 },
  lampuSatu: { x: -2652, z: 1975, name: 'Pantai Lampu Satu', clear: 0 },
  // titik Google Maps toko (-8.4917428, 140.3924476); model ditaruh di tepi Jl. Raya Mandala terdekat
  noken: { x: -1029.7, z: -161.1, name: 'Toko NOKEN.ID', clear: 0 },
};
