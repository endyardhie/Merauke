// Upah antar: dasar + per meter, bonus 30% bila cepat, bintang turun tiap 2 tabrakan.
export function reward(distanceM, timeS, hits) {
  let money = 5000 + distanceM * 4;
  if (timeS < distanceM / 11) money *= 1.3;
  return { money: Math.round(money / 500) * 500, stars: Math.max(1, 5 - Math.floor(hits / 2)) };
}
