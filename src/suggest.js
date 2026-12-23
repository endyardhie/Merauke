// Pemeriksaan isian formulir usulan tempat (tanpa DOM/Firebase, bisa dites).
// Pola yang sama dipakai di firebase-rules.json; ubah keduanya bersamaan.
export const MAPS_RE = /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.(com|co\.id)\/|(www\.)?google\.(com|co\.id)\/maps)/;

// → { name, link } bila benar, atau { field, error } untuk isian yang perlu diperbaiki.
export function checkPlace(rawName, rawLink) {
  const name = String(rawName ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (name.length < 3) return { field: 'name', error: 'Isi nama tempatnya dulu, ya.' };
  const link = String(rawLink ?? '').split(/\s+|(?=https:\/\/)/).find((w) => MAPS_RE.test(w)); // aplikasi Maps sering menyertakan nama dan alamat
  if (!link) return { field: 'link', error: 'Link ini bukan dari Google Maps. Salin lewat tombol Bagikan di Google Maps.' };
  if (link.length > 1000) return { field: 'link', error: 'Link terlalu panjang. Pakai link pendek dari tombol Bagikan di Google Maps.' };
  return { name, link };
}
