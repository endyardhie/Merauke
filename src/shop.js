// Isi garasi dan aturan belinya (tanpa three). Barang yang sudah dibeli jadi milik selamanya.
// Kendaraan: max m/s, r = jari-jari tabrakan (m); track/rear/tail/pipe = letak ban belakang, lampu, dan knalpot (m, belakang = +z).
export const SHOP = {
  vehicle: [
    { id: 'pikap', name: 'Pikap', price: 0, info: '90 km/jam · serbabisa', max: 25, accel: 9, brake: 9, turn: 1.9, r: 1.6, track: 0.8, rear: 1.55, tail: [0.84, 1.2, 2.6], pipe: [0.6, 0.42, 2.72], top: 1.8, pay: 1, sound: { pitch: 1, knock: 1, turbo: 1 } },
    { id: 'motor', name: 'Motor', price: 40000, info: '100 km/jam · lincah', max: 28, accel: 11, brake: 10, turn: 2.2, r: 0.8, track: 0, rear: 0.62, tail: [0.04, 0.74, 0.7], pipe: [0.16, 0.36, 0.8], top: 1.9, pay: 1, sound: { pitch: 2.1, knock: 0.3, turbo: 0 } },
    { id: 'truk', name: 'Truk', price: 120000, info: '72 km/jam · upah +50%', max: 20, accel: 5.5, brake: 7.5, turn: 1.5, r: 2.1, track: 0.86, rear: 1.9, tail: [0.88, 0.8, 3.24], pipe: [-0.7, 0.5, 3.1], top: 3.1, pay: 1.5, sound: { pitch: 0.72, knock: 1.25, turbo: 1.3 } },
  ],
  paint: [
    { id: 'perak', name: 'Perak', price: 0, color: 0xd6d8d8 }, { id: 'putih', name: 'Putih', price: 5000, color: 0xf7f7f4 }, { id: 'hitam', name: 'Hitam', price: 8000, color: 0x15171a }, { id: 'merah', name: 'Merah', price: 8000, color: 0xb3161b },
    { id: 'biru', name: 'Biru laut', price: 8000, color: 0x0f4fa8 }, { id: 'hijau', name: 'Hijau rimba', price: 8000, color: 0x1f5a36 }, { id: 'kuning', name: 'Kuning', price: 8000, color: 0xf2b807 }, { id: 'jingga', name: 'Jingga senja', price: 10000, color: 0xe85a12 }, { id: 'pink', name: 'Pink NOKEN', price: 10000, color: 0xe8267a },
  ],
  // Velg: jumlah jari-jari, lebar jari (kali jari-jari ban), warna jari dan bibir.
  wheel: [
    { id: 'standar', name: 'Standar', price: 0, spokes: 6, fat: 0.17, color: 0xd4d7db, lip: 0xd4d7db }, { id: 'bintang', name: 'Bintang 5', price: 15000, spokes: 5, fat: 0.34, color: 0xe4e7ea, lip: 0xe4e7ea },
    { id: 'hitam', name: 'Petualang', price: 20000, spokes: 8, fat: 0.2, color: 0x2b2d30, lip: 0xc2c6ca }, { id: 'emas', name: 'Emas', price: 30000, spokes: 10, fat: 0.1, color: 0xd9a72c, lip: 0xe8c25a },
  ],
};
export const item = (kind, id) => SHOP[kind].find((i) => i.id === id);
export const owns = (save, kind, id) => !item(kind, id).price || save.owned.includes(`${kind}:${id}`);

// Pakai barang; dibeli dulu bila belum punya. Hasil: 'beli', 'pakai', atau 'kurang' (tidak ada yang berubah).
export function take(save, kind, id) {
  const got = owns(save, kind, id), { price } = item(kind, id);
  if (!got) { if (save.money < price) return 'kurang'; save.money -= price; save.owned.push(`${kind}:${id}`); }
  save[kind] = id;
  return got ? 'pakai' : 'beli';
}
// Kekayaan untuk papan peringkat: uang + isi garasi, jadi belanja tidak menurunkan peringkat.
export const wealth = (save) => save.money + save.owned.reduce((s, k) => s + item(...k.split(':')).price, 0);

// Rapikan data simpanan: buang barang yang tidak dikenal atau ganda, dan yang dipakai harus milik sendiri.
export function tidyGarage(s) {
  s.owned = [...new Set(Array.isArray(s.owned) ? s.owned : [])].filter((k) => typeof k === 'string' && SHOP[k.split(':')[0]]?.some((i) => i.price && `${k.split(':')[0]}:${i.id}` === k));
  for (const [kind, list] of Object.entries(SHOP)) if (!list.some((i) => i.id === s[kind]) || !owns(s, kind, s[kind])) s[kind] = list.find((i) => !i.price).id;
}
