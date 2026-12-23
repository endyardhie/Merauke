// Semua kalimat yang diucapkan game. Rekamannya dibuat oleh tools/make-voices.py (suara AI alami),
// jadi setiap kalimat baru harus ditambahkan di sini lalu direkam ulang.
export const GUIDE = 'pandu', PASSENGERS = ['pria', 'wanita'];

export const LINES = {
  hello: 'Selamat datang di Merauke, Pace! Selamat jalan-jalan.',
  masjid: 'Anda melewati Masjid Raya Al-Aqsha Merauke',
  mopah: 'Selamat datang di Bandara Mopah',
  lampuSatu: 'Selamat datang di Pantai Lampu Satu',
  noken: 'Selamat datang di Toko NOKEN.ID, pasarnya Pace Mace!',
  kapsul: 'Ini Kapsul Waktu, tempat mimpi anak-anak Indonesia disimpan',
  rsud: 'Anda melewati RSUD Merauke. Pelan-pelan, ya.',
  pelabuhan: 'Selamat datang di Pelabuhan Merauke, di tepi Sungai Maro',
  swissbel: 'Anda melewati Swiss-Belhotel Merauke',
  unmus: 'Selamat datang di Universitas Musamus',
  halimbar: 'Ini Halimbar Pet Shop, tempat belanja sahabat berbulu',
  tugu: 'Ini Tugu Libra, ikon Kota Merauke',
  nokenFirst: 'Wah, dapat noken! Masih ada sembilan belas lagi tersembunyi di kota.',
  nokenAll: 'Hebat sekali, Pace! Semua noken sudah ditemukan. Ini bonus lima puluh ribu rupiah!',
  paketReady: 'Paket siap diantar, Pace! Pembeli sudah menunggu. Hati-hati, jangan sampai penyok.',
  hujan: 'Hujan turun, Pace! Jalannya licin, pelan-pelan saja, ya.',
  reda: 'Hujan sudah reda. Hati-hati, jalannya masih basah.',
  paketLate: 'Waktu habis. Pembeli kecewa, paket dikembalikan ke toko.',
};
export const GREET = { pagi: 'Selamat pagi, Pace Sopir!', senja: 'Selamat sore, Pace Sopir!', malam: 'Selamat malam, Pace Sopir!' };
export const THANKS = ['Aduh, tadi banyak tabrak-tabrak. Tapi terima kasih sudah antar.', 'Terima kasih, sudah sampai. Hati-hati di jalan, ya.', 'Terima kasih banyak, Pace! Nyetirnya enak sekali.'];
export const BUYER = ['Aduh, paketnya penyok sekali. Tapi terima kasih sudah antar.', 'Paketnya sampai, terima kasih. Agak penyok sedikit, tapi tidak apa-apa.', 'Wah, paket NOKEN.ID sudah sampai, masih mulus! Terima kasih, Pace!'];

const ASK = [(p) => `Tolong antar saya ke ${p}, ya.`, (p) => `Saya mau ke ${p}. Santai saja, tidak usah buru-buru.`, (p) => `Bisa antar ke ${p}? Terima kasih.`];
const NEAR = [(p) => `Sudah dekat, ya. ${p} di depan.`, (p) => `Nah, itu ${p} sudah kelihatan.`];
// Tiap tujuan punya satu gaya kalimat tetap, supaya jumlah rekaman tetap kecil.
const style = (place, n) => [...place].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % n;
export const askLine = (place) => ASK[style(place, ASK.length)](place);
export const nearLine = (place) => NEAR[style(place, NEAR.length)](place);

export const spokenPlace = (name) => name.replace(/^Jl\. /, 'Jalan ');
export const destinationRoads = (roads) => roads.filter((r) => r.n && r.p.length >= 4 && !/^Gang/.test(r.n));

export const clipPath = (voice, text) => `assets/voice/${voice}/${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.mp3`;

// Daftar lengkap rekaman: [{ voice, text }].
export function allClips(roads, landmarkNames) {
  const out = [], add = (voices, texts) => { for (const voice of voices) for (const text of new Set(texts)) out.push({ voice, text }); };
  add([GUIDE], [...Object.values(LINES), ...roads.map((r) => r.n).filter(Boolean)]);
  const places = [...landmarkNames, ...destinationRoads(roads).map((r) => r.n)];
  add(PASSENGERS, [...Object.values(GREET), ...THANKS, ...BUYER, ...places.map(askLine), ...places.map(nearLine)]);
  return out;
}

// Ejaan untuk mesin suara: singkatan dan angka ditulis seperti diucapkan.
const NUM = { 1: 'satu', 2: 'dua', 3: 'tiga', 4: 'empat', 5: 'lima', 6: 'enam', I: 'satu', II: 'dua', III: 'tiga' };
export const pronounce = (text) => text.replace(/RSUD/g, 'Er Es U De').replace(/Swiss-Belhotel/g, 'Swis Bel Hotel').replace(/Pet Shop/g, 'Pet Syop').replace(/NOKEN\.ID/g, 'Noken Aidi').replace(/\bTMP\b/g, 'Te Em Pe').replace(/\bBTN\b/g, 'Be Te En').replace(/\bSD\b/g, 'Es De')
  .replace(/Al-Aqsha/g, 'Al Aksa').replace(/\b(III|II|I|[1-6])\b/g, (m) => NUM[m]).replace(/([^.!?])$/, '$1.');
