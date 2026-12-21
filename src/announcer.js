// Pengumuman suara: nama jalan baru dan sapaan saat masuk area tempat terkenal (tanpa three).

// "Jl. Parakomando" → "Jalan Parakomando"; label keterangan ("dekat …", "Di luar jalan") tidak dibacakan.
export function spokenStreet(label) {
  if (!label || /^(dekat |Di luar|Jalan tanpa)/.test(label)) return null;
  return label.replace(/^Jl\. /, 'Jalan ');
}

// places: [{x, z, r, text}]. update() mengembalikan teks untuk dibacakan, atau null.
export function createAnnouncer(places, { gap = 5 } = {}) {
  const inside = places.map(() => false);
  let last = -Infinity, lastStreet = null, pending = null;
  return {
    update(t, x, z, label) {
      let say = null;
      places.forEach((p, i) => {
        const d = Math.hypot(x - p.x, z - p.z);
        if (!inside[i] && d < p.r) { inside[i] = true; say ??= p.text; }
        else if (inside[i] && d > p.r * 1.5) inside[i] = false;
      });
      const street = spokenStreet(label);
      if (street && street !== lastStreet) { lastStreet = street; pending = street; }
      if (say) { last = t; return say; }
      if (pending && t - last >= gap) { say = pending; pending = null; last = t; }
      return say;
    },
  };
}
