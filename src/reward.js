// Upah antar: dasar + per meter, bonus 30% bila cepat, bintang turun tiap 2 tabrakan.
export function reward(distanceM, timeS, hits) {
  let money = 5000 + distanceM * 4;
  if (timeS < distanceM / 11) money *= 1.3;
  return { money: Math.round(money / 500) * 500, stars: Math.max(1, 5 - Math.floor(hits / 2)) };
}

// Antar Paket NOKEN.ID: batas waktu dari jarak rute (8 m/s + 25 s), dibulatkan 5 s.
export const nokenDeadline = (distanceM) => Math.round((distanceM / 8 + 25) / 5) * 5;
// integrity 0..1 (turun tiap tabrakan); timeLeft = sisa detik saat tiba.
export function nokenReward(distanceM, timeLeftS, integrity) {
  const base = 6000 + distanceM * 5, bonus = Math.min(1, timeLeftS / 60) * 0.5;
  const money = Math.max(2000, base * (0.3 + 0.7 * integrity) * (1 + bonus));
  return { money: Math.round(money / 500) * 500, stars: Math.max(1, Math.min(5, Math.round(integrity * 5 - (timeLeftS < 10 ? 1 : 0)))) };
}
