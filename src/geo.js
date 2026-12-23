// Proyeksi equirectangular lokal: cukup akurat untuk area 6×6,8 km.
export const ORIGIN = { lat: -8.4932, lon: 140.4018 };
export const BOUNDS = { minX: -3200, maxX: 2800, minZ: -2000, maxZ: 4800 };
const KX = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);
const KZ = 110540;

export const project = (lat, lon) => [(lon - ORIGIN.lon) * KX, -(lat - ORIGIN.lat) * KZ];
export const unproject = (x, z) => [ORIGIN.lat - z / KZ, ORIGIN.lon + x / KX];

// clear = radius (m) bangunan OSM yang dihapus saat data dibuat; r = jarak (m) sapaan pemandu.
export const LANDMARKS = {
  masjid: { x: -94, z: 100, name: 'Masjid Raya Al-Aqsha', clear: 45, r: 120 },
  mopah: { x: 1444, z: 2805, name: 'Bandara Mopah', clear: 0, r: 260 },
  lampuSatu: { x: -2652, z: 1975, name: 'Pantai Lampu Satu', clear: 0, r: 260 },
  // titik Google Maps toko (-8.4917428, 140.3924476); model ditaruh di tepi Jl. Raya Mandala terdekat
  noken: { x: -1029.7, z: -161.1, name: 'Toko NOKEN.ID', clear: 0, r: 70 },
  // Titik Google Maps; bila bangunannya ada di OSM, model mengikuti letak bangunan itu.
  kapsul: { x: 1106, z: 1643, name: 'Kapsul Waktu', clear: 0, r: 110 },
  rsud: { x: -1352, z: -1241, name: 'RSUD Merauke', clear: 0, r: 80 },
  pelabuhan: { x: -1403, z: -1619, name: 'Pelabuhan Merauke', clear: 0, r: 150 },
  swissbel: { x: -339, z: 1194, name: 'Swiss-Belhotel', clear: 0, r: 80 },
  unmus: { x: 1693, z: 4167, name: 'Universitas Musamus', clear: 0, r: 140 },
  halimbar: { x: -431, z: 348, name: 'Halimbar Pet Shop', clear: 0, r: 45 },
};

// Simpang berlampu merah. OSM tidak mencatatnya; letak dari berita Dishub/Metro Merauke/InfoPublik dan nama tempat di Google Maps.
// r = jarak garis henti dari tengah simpang (m).
export const SIGNALS = [
  { x: 280.8, z: 2091.3, r: 15, name: 'Raya Mandala × Ahmad Yani' },
  { x: 976, z: 1801, r: 20, name: 'Brawijaya × Ahmad Yani' },
  { x: 5.9, z: 147.3, r: 27, name: 'Lingkaran Brawijaya (Tugu Libra)' },
  { x: -986.4, z: -33.7, r: 18, name: 'Raya Mandala × Aru (Toko Adil)' },
  { x: -692.6, z: 507.3, r: 18, name: 'Raya Mandala × Parakomando (Toko Mutiara)' },
  { x: -666.7, z: -182.3, r: 12, name: 'Simpang empat Ermasu' },
  { x: 814, z: 1223.8, r: 19, name: 'Brawijaya × Pemuda (SMP Negeri 2)' },
  { x: 1636.9, z: 1541.2, r: 15, name: 'Kios Biru' },
  { x: 1301.5, z: 2947, r: 12, name: 'PGT' },
];
