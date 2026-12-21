# Pace Gas! — Jelajah Keliling Merauke

Game menyetir santai di peta asli Kota Merauke, Papua Selatan. Main langsung di browser, tanpa instal.

![Poster](assets/poster.jpg)

## Fitur

- **Peta asli 6×6 km** dari OpenStreetMap: jalan, ±11 ribu bangunan, laut, pantai, Bandara Mopah.
- **Landmark**: Masjid Raya Al-Aqsha, Tugu Libra, Bandara Mopah, mercusuar Pantai Lampu Satu.
- **Jalan-jalan bebas**: papan hijau nama jalan selalu tampil (membesar sebentar saat berganti jalan; di luar jalan bernama tertulis "dekat Jl. …").
- **Misi opsional**: antar penumpang atau paket. Berhenti dekat pilar kuning, lalu tekan **E**. Ikuti garis biru di minimap dan panah di atas mobil.
- **Waktu**: pagi cerah, senja di pesisir, dan malam dengan lampu jalan serta lampu mobil.
- **Lalu lintas** mobil dan motor di lajur kiri, rusa yang kadang menyeberang di pinggiran kota, dan pejalan kaki di sekitar landmark.
- **Tanpa musik**, hanya efek suara: mesin, klakson, angin, bel, dan suara penumpang (TTS bahasa Indonesia, bila browser punya suaranya).
- Progres (uang, jumlah antaran, waktu, suara) tersimpan di browser.

## Kontrol

| Tombol | Fungsi |
|---|---|
| W / ↑ | Gas |
| S / ↓ | Rem, tahan untuk mundur |
| A D / ← → | Belok |
| Spasi | Rem tangan (drift) |
| H | Klakson |
| E | Ambil / antar misi (tekan 2× untuk batal) |
| M | Peta penuh (geser & zoom) |
| T | Ganti waktu |
| C | Ganti kamera |
| R | Kembali ke jalan |
| P / Esc | Jeda, volume, bantuan |

Di HP dan tablet muncul tombol sentuh di layar.

## Menjalankan di komputer sendiri

Tidak perlu build. Cukup server statis:

```bash
npm run serve        # http://localhost:8080
```

Tes logika (Node 20+):

```bash
npm test
```

Mengambil ulang data peta dari Overpass (hanya bila ingin memperbarui `data/merauke.json`):

```bash
npm run fetch
```

## Struktur

- `index.html`, `style.css`: halaman dan tampilan HUD.
- `src/`: modul game (ES module, tanpa bundler). Three.js disimpan di `vendor/`.
- `data/merauke.json`: data peta yang sudah diringkas.
- `tools/`: skrip pengambil data OSM dan server lokal.
- `tests/`: tes `node --test` untuk logika (proyeksi, fisika mobil, rute, upah, simpan).

## Lisensi & atribusi

- Data peta © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright), lisensi ODbL.
- [Three.js](https://threejs.org) © penulis three.js, lisensi MIT (`vendor/LICENSE`).
