// Aturan Album Foto Merauke (tanpa three): tempat yang bisa difoto, kapan ia masuk bingkai, dan hadiahnya.
// Tempat baru di LANDMARKS otomatis masuk album.
import { LANDMARKS } from './geo.js';

export const PHOTO_PAY = 5000, ALBUM_BONUS = 25000;
// range = jarak terjauh kamera (m)
export const PLACES = [...Object.entries(LANDMARKS).map(([id, { x, z, name, r }]) => ({ id, x, z, name, range: r + 60 })), { id: 'tugu', x: 5.9, z: 147.3, name: 'Tugu Libra', range: 120 }];

// Tempat paling tengah di bingkai. cam: { x, z, fx, fz (arah pandang mendatar, panjang 1), half (setengah sudut pandang mendatar, rad) }
// shortcut: bangunan yang menghalangi tidak dihitung; pakai raycast bila pemain mengakalinya.
export function subject(cam) {
  let best = null, least = cam.half * 0.85;
  for (const p of PLACES) {
    const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz);
    if (d > p.range) continue;
    const off = Math.abs(Math.atan2(cam.fx * dz - cam.fz * dx, cam.fx * dx + cam.fz * dz));
    if (off < least) { least = off; best = p; }
  }
  return best;
}

// → { money, full } bila tempat ini baru pertama difoto, selain itu null.
export function addPhoto(save, id) {
  if (save.album.includes(id)) return null;
  save.album.push(id);
  const full = save.album.length === PLACES.length, money = PHOTO_PAY + (full ? ALBUM_BONUS : 0);
  save.money += money;
  return { money, full };
}
export const tidyAlbum = (list) => PLACES.map((p) => p.id).filter((id) => list.includes(id));
