// Papan peringkat (tanpa Firebase, bisa dites): urutkan 10 besar dan putuskan kapan skor dikirim.
import { cleanName } from './chat-filter.js';

// data: { uid: {name, score, ts} } dari database → 10 baris teratas.
export function topTen(data, myUid) {
  return Object.entries(data || {})
    .filter(([, v]) => v && Number.isFinite(v.score))
    .sort((a, b) => b[1].score - a[1].score || (a[1].ts ?? 0) - (b[1].ts ?? 0))
    .slice(0, 10)
    .map(([uid, v], i) => ({ rank: i + 1, name: cleanName(v.name) || 'Tamu', score: v.score, me: uid === myUid }));
}

// Kirim hanya bila pemain sudah ikut, uangnya bertambah, dan ≥15 detik sejak kiriman terakhir (sesuai aturan database 10 s).
export const shouldReport = ({ joined, score, sent, now, lastAt }) => joined && score > sent && now - lastAt >= 15000;
