# Rancangan: Game Menyetir Santai "Merauke"

Tanggal: 2026-12-21 · Repo: `endyardhie/Merauke` (publik, dideploy ke GitHub Pages)

## 1. Maksud & alasan

Game menyetir santai berbasis web di Kota Merauke yang **nyata** (data OpenStreetMap). Pemain bisa langsung main dari browser tanpa instal, jalan-jalan keliling kota, mengenali jalan dan tempat aslinya, dan kalau mau, mengambil misi antar-jemput. Nuansanya **santai**, bukan simulasi yang sulit. Semua teks dan suara memakai **bahasa Indonesia**.

## 2. Tujuan, non-tujuan, anti-tujuan

**Tujuan**
- Peta Merauke nyata seluas ±6×6 km: jalan, bangunan, pantai, dan bandara.
- Menyetir bebas terasa enak: fisika arcade dengan sedikit drift.
- Pemain selalu tahu sedang berada di jalan apa.
- Landmark utama mudah dikenali: Masjid Raya Al-Aqsha, Tugu Libra, Bandara Mopah, dan Pantai Lampu Satu.
- Pilihan waktu: pagi, senja, malam.
- Bisa dimainkan dengan keyboard dan juga layar sentuh di HP.

**Non-tujuan** (tidak dikerjakan sekarang)
- Fisika realistis, kerusakan mobil, multiplayer, atau papan skor online.
- Interior mobil, model mobil detail, atau aset 3D dari luar.
- Cuaca hujan (bisa ditambah nanti).

**Anti-tujuan** (game dianggap gagal walau secara teknis jalan, kalau...)
- Ada **musik**. Yang boleh hanya efek suara dan TTS.
- Ada **wajah** di makhluk hidup. Manusia dan rusa dibuat polos tanpa mata, hidung, atau mulut.
- **Misi diwajibkan.** Jalan-jalan bebas adalah mode utama.
- Game bergantung pada Overpass API saat dimainkan.
- Game berat sampai tidak lancar di laptop biasa.
- Teks UI memakai bahasa Inggris.

## 3. Batasan

- Hosting statis di GitHub Pages: tanpa backend dan tanpa server.
- Tanpa proses build. Cukup HTML dan ES modules biasa. Three.js disimpan di repo (`vendor/`) dan dimuat lewat `importmap`.
- Lisensi data OSM (ODbL): teks "© kontributor OpenStreetMap" wajib terlihat di layar.
- Data peta diambil **sekali** dengan skrip, lalu disimpan di repo. Overpass publik sering penuh: saat survei, 4 dari 6 permintaan ditolak.

## 4. Pendekatan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan | Keputusan |
|---|---|---|---|
| A. Ambil Overpass langsung dari browser | Data selalu terbaru | Lambat, sering gagal karena batas akses, tidak bisa offline | Ditolak |
| **B. Skrip ambil data sekali → JSON di repo → game membaca JSON** | Cepat, stabil, kecil setelah dikompres | Data harus diperbarui manual dengan menjalankan skrip lagi | **Dipilih** |
| C. Ubah peta jadi model 3D (glTF) di luar game | Render paling ringan | Perlu tool tambahan dan alur kerja rumit | Ditolak |

Teknologi: **Three.js + JavaScript biasa, tanpa proses build** (keputusan saya). Untuk deploy cukup push ke `main`. Alternatifnya Babylon.js atau Vite+TS. Keduanya lebih berat dan tidak memberi manfaat nyata untuk game ini.

## 5. Dunia & koordinat

- **Titik asal (0,0):** lat −8.4932, lon 140.4018.
- **Proyeksi** (equirectangular lokal, cukup akurat untuk area 6 km):
  `x = (lon − 140.4018) · 111320 · cos(−8.4932°)` (timur positif)
  `z = −(lat − (−8.4932)) · 110540` (selatan positif, mengikuti konvensi Three.js: utara = −Z)
- **Batas peta (meter):** x dari −3200 sampai +2800, dan utara dari −4000 sampai +2000 (dalam z: z dari −2000 sampai +4000). Ukurannya 6×6 km, digeser ke selatan supaya bandara dan pantai masuk.
- **Titik penting yang sudah dipastikan:**

| Tempat | lat, lon | x, z (m) |
|---|---|---|
| Masjid Raya Al-Aqsha (Jl. TMP Trikora) | −8.4941042, 140.4009423 | −94, +100 |
| Tugu Libra (bundaran di sebelah timur masjid) | ambil dari OSM saat data diambil | dekat masjid |
| Bandara Internasional Mopah | −8.5185771, 140.414917 | +1444, +2805 |
| Pantai Lampu Satu | −8.5110648, 140.3777131 | −2652, +1975 |

Survei menemukan sekitar 4.800 jalan dan bangunan dalam radius 1,5 km. Untuk area 6×6 km, perkiraannya 15–30 ribu.

## 6. Alur data peta

`tools/fetch-osm.mjs` (Node, dijalankan manual):
1. Mengambil data Overpass untuk area peta: `highway`, `building` (termasuk multipolygon), `aeroway` (landasan, apron, terminal), garis pantai dan perairan (`natural=coastline`, `natural=water`, `waterway=river`), `natural=beach`, `leisure=park`, dan node `name` untuk landmark. Ada percobaan ulang otomatis dengan jeda yang makin panjang, serta server cadangan.
2. Memproyeksikan koordinat ke x,z dan membulatkannya ke 0,1 m.
3. Menulis `data/merauke.json` yang ringkas: koordinat disimpan sebagai array angka datar, tag hanya yang dipakai (`highway`, `name`, `lanes`, `oneway`, `building`, `building:levels`, `height`).
4. Menyimpan juga `data/raw/` (opsional, tidak wajib di-commit) supaya bisa diproses ulang tanpa mengambil data lagi.

Data diambil dari Overpass saat pengembangan saja, tidak saat game dimainkan. Target ukuran `merauke.json` setelah gzip di bawah ±3 MB. GitHub Pages sudah menyajikan file dengan gzip.

## 7. Rendering kota

- **Jalan:** pita aspal abu-abu gelap. Lebarnya mengikuti tipe jalan (dalam meter): trunk/primary 12, secondary 10, tertiary 8, residential/unclassified 6, service 4, track/path 2,5. Kalau ada tag `lanes`, lebar = jumlah lajur × 3,2. Jalan primer dan sekunder diberi garis tengah putih putus-putus. Semua jalan digabung jadi beberapa objek 3D per material.
- **Bangunan:** denah bangunan dari OSM dinaikkan jadi bentuk 3D. Tingginya diambil dari tag `height` atau `building:levels × 3,5`. Kalau tidak ada tag:
  - kebanyakan 1–2 lantai, diacak tapi tetap sama di setiap kali main (seed dari ID OSM);
  - bangunan di tepi jalan utama dan berukuran besar diberi 2–3 lantai (ruko).

  Warna dinding pastel dan atap seng (abu-abu/merah karat). Bangunan kecil berbentuk kotak diberi atap limas sederhana kalau murah dibuat. Semua bangunan digabung per bagian peta.
- **Tanah, laut, pantai:** tanah hijau kecokelatan dan sedikit kemerahan. Laut berupa bidang air biru di sisi barat/barat daya sesuai garis pantai, dengan pita pasir di sepanjang pantai. Sungai dan kolam dari data perairan.
- **Objek prosedural** (InstancedMesh, posisinya diacak dengan seed):
  - pohon rimbun di sepanjang tepi jalan, tidak menimpa jalan atau bangunan;
  - pohon kelapa di dekat pantai;
  - musamus (sarang rayap tinggi berbentuk kerucut kecokelatan) di area kosong pinggiran kota.
- **Bangunan landmark khusus** (dibuat manual dari bentuk-bentuk dasar, menggantikan denah OSM-nya):
  - **Masjid Raya Al-Aqsha**, berdasarkan foto Google Maps: bangunan utama lebar dua lantai berwarna merah muda salem dengan list atap merah marun. Di depan ada deretan lengkung (arcade). Kubah besar bermotif geometris abu-abu putih, dengan kubah kecil di sampingnya. Menara putih dengan cincin marun. Di sisi kiri ada paviliun beratap tumpang (bersusun). Halaman parkir di depan, dan cahaya kehijauan di malam hari. Tidak harus persis, yang penting langsung dikenali.
  - **Tugu Libra:** tugu sederhana di tengah bundaran.
  - **Bandara Mopah:** gedung terminal yang menonjol, ditambah landasan dan apron dari data `aeroway`.
  - **Pantai Lampu Satu:** menara mercusuar sederhana sebagai penanda.
- **Teks OSM:** "© kontributor OpenStreetMap" di pojok layar.

## 8. Mobil & kontrol

- **Model:** gabungan kotak untuk bodi, kabin, dan 4 roda. Roda berputar sesuai kecepatan dan roda depan ikut menikung. Ada lampu rem dan lampu depan.
- **Fisika arcade** (tanpa library fisika):
  - percepatan, rem, mundur, dan gesekan (lebih besar di rumput atau di luar jalan);
  - kecepatan maksimal ±90 km/jam;
  - belok makin sempit di kecepatan tinggi;
  - cengkeraman ban ke samping terbatas sehingga ada sedikit drift; rem tangan (Spasi) membuat drift lebih kuat.
- **Tabrakan:** dengan bangunan, landmark, dan batas peta, mobil berhenti atau meluncur menyusuri dinding. Tabrakan dicek dalam 2D (denah bangunan dalam grid). Pohon tidak bisa ditabrak (dilewati saja) supaya tetap santai.
- **Kontrol:**
  - WASD/panah untuk menyetir, Spasi untuk rem tangan;
  - H klakson, E untuk interaksi atau ambil misi;
  - M peta penuh, T ganti waktu, C ganti kamera (belakang dekat/jauh), R reset ke jalan terdekat;
  - P jeda, dengan menu Bantuan yang berisi daftar tombol.
- **HP:** tombol sentuh di layar (kiri/kanan, gas, rem, klakson, E) muncul otomatis di perangkat layar sentuh.

## 9. Kamera & lingkungan

- **Kamera:** sudut pandang orang ketiga yang mengikuti mobil dengan halus, sedikit tertinggal saat menikung, dan sedikit menjauh saat ngebut.
- **Waktu:** tiga pilihan yang ditukar dengan tombol T atau tombol di layar. Pergantiannya berubah perlahan dalam ±2 detik.
  - **Pagi:** matahari cerah, langit biru, kabut tipis.
  - **Senja:** matahari rendah jingga-merah di barat, di atas laut Arafura. Langit gradasi dan kabut hangat.
  - **Malam:** cahaya bulan biru gelap, lampu depan mobil menyala (2 spotlight), lampu rem, lampu jalan di jalan utama, dan sebagian jendela rumah menyala. Lampu jalan dan jendela dibuat dengan efek cahaya biasa, bukan ratusan lampu sungguhan.
- **Bayangan matahari:** hanya di sekitar mobil.
- **Kabut:** jarak pandang ±600–900 m, dan bagian jauh tidak digambar.

## 10. HUD & navigasi

- Spidometer (km/jam), uang, dan status misi bila ada.
- **Notifikasi nama jalan:** muncul ala papan jalan hijau ("Jl. Raya Mandala") di atas layar selama ±3 detik setiap kali masuk jalan bernama yang berbeda. Jalan dianggap dilewati kalau titik terdekatnya dalam radius ±15 m, dengan jeda supaya tidak berkedip di persimpangan.
- **Minimap** (canvas 2D di pojok):
  - peta ikut berputar sesuai arah mobil, dengan titik posisi mobil;
  - nama jalan utama, ikon landmark, dan garis rute GPS bila misi aktif.
- **Peta penuh (M):** utara di atas, bisa digeser dan di-zoom, berisi landmark dan lokasi misi.
- **GPS:** rute terpendek di jaringan jalan, digambar di minimap dan ditunjukkan dengan panah 3D kecil di atas mobil. Rute dihitung ulang kalau pemain keluar jalur.

## 11. Misi santai (opsional)

- Ikon penumpang atau paket muncul di beberapa titik: Bandara Mopah, Masjid Raya, Tugu Libra/pusat kota, Pantai Lampu Satu, dan beberapa titik acak di tepi jalan.
- Kalau mobil mendekat, muncul tawaran: **"Antar penumpang ke Pantai Lampu Satu? Tekan E"**. Kalau diabaikan, tidak ada akibat apa pun.
- **Penumpang:** sosok manusia sederhana tanpa wajah. **Paket:** kotak kardus.
- **Dialog TTS:** penumpang berbicara saat naik, saat dekat tujuan, dan saat turun, misalnya "Terima kasih, Pak Sopir!". Kalimatnya juga tampil sebagai teks.
- **Hadiah:**
  - uang (Rp) dihitung dari jarak tempuh;
  - bonus kalau cepat;
  - rating bintang 1–5 yang turun kalau sering menabrak;
  - bunyi bel saat misi selesai.
- Misi bisa dibatalkan kapan saja.

## 12. Kehidupan kota

- **Lalu lintas:** ±15–25 kendaraan (mobil dan motor) di sekitar pemain, berjalan mengikuti jaringan jalan di lajur kiri karena Indonesia menyetir di kiri. Kendaraan memperlambat bila ada yang menghalangi di depan dan kadang membunyikan klakson. Tidak ada AI yang rumit.
- **Rusa:** sesekali menyeberang jalan di pinggiran kota (Merauke dijuluki "Kota Rusa"). Tubuhnya polos tanpa wajah.
- **Pejalan kaki:** beberapa sosok polos di sekitar landmark.

## 13. Suara

Semua suara dibuat langsung dengan Web Audio, tanpa file audio dan **tanpa musik**:
- mesin (nadanya naik turun mengikuti kecepatan);
- klakson;
- ban berdecit saat drift;
- angin (makin keras saat ngebut);
- bunyi tabrakan;
- bel dan nada pendek saat misi;
- suara klakson NPC.

**TTS:** memakai `speechSynthesis` dengan suara `id-ID` bila tersedia. Kalau tidak tersedia, hanya teksnya yang tampil.

Ada tombol bisu dan pengaturan volume. Suara baru mulai setelah pemain menekan tombol pertama, karena itu aturan browser.

## 14. Simpan progres

`localStorage` menyimpan uang, jumlah misi selesai, rating rata-rata, waktu terakhir dipilih, dan pengaturan suara.

## 15. Struktur file (usulan)

```
index.html          (halaman, HUD, importmap)
style.css
vendor/three.module.js
src/main.js         (loop & penghubung)
src/geo.js          (proyeksi)
src/world.js        (jalan, bangunan, tanah, laut, pohon)
src/landmarks.js    (masjid, tugu, bandara, mercusuar)
src/car.js          (model & fisika)
src/collision.js
src/roads.js        (graf jalan, jalan terdekat, rute GPS)
src/traffic.js, src/life.js (NPC, rusa, pejalan kaki)
src/hud.js, src/minimap.js
src/missions.js, src/audio.js, src/time.js, src/input.js
data/merauke.json
tools/fetch-osm.mjs
```

## 16. Kinerja & kualitas

- **Target:** 60 fps di laptop menengah, tetap bisa dimainkan di HP kelas menengah, dan siap dimainkan dalam ±5 detik dengan koneksi biasa. Selama loading tampil layar "Memuat Merauke..." dengan progres.
- **Pengujian ringan** dengan Node, tanpa framework, untuk logika yang mudah salah: proyeksi koordinat (cek titik masjid dan bandara), pencarian rute, dan pencarian jalan terdekat.

## 17. Diserahkan ke pembangun

Hal-hal berikut ditentukan langsung oleh pembangun selama sesuai semangat rancangan ini:
- warna persis, kepadatan pohon, dan jumlah NPC;
- isi kalimat TTS;
- besaran uang;
- bentuk detail landmark;
- tata letak HUD;
- cara membuat bidang laut dari garis pantai.

## 18. Keputusan teknis dari Claude (boleh dikoreksi)

- **Pengambilan data:** area dibagi jadi 9 petak (2×2 km), masing-masing diambil terpisah. Ada percobaan ulang dengan jeda yang makin panjang, serta server Overpass cadangan (kumi, private.coffee). Jalur pejalan kaki, tangga, dan jalur sepeda tidak diambil (`footway`, `path`, `steps`, `cycleway`, `pedestrian`); jalan tanah (`track`) tetap. Kalau hasil gzip lebih dari 3 MB, bangunan sangat kecil (< 12 m²) dibuang dan koordinat bangunan disederhanakan.
- **Tombol sentuh:** selain menyetir, ada tombol kecil untuk Peta, Waktu, Kamera, Reset, dan Jeda.
- **Jalan tanpa nama:** tidak memunculkan notifikasi. Survei sudah memastikan Jl. Raya Mandala, Parakomando, Brawijaya, dan Ahmad Yani punya nama di OSM, jadi tabel nama manual tidak dibuat.
- **Laut:** kalau garis pantai OSM di area ini tidak lengkap, skrip memakai poligon laut cadangan yang digambar tangan di `tools/`.
- **Tugu Libra:** kalau tidak ada di OSM, posisinya ditulis manual di tengah bundaran sebelah timur masjid (terlihat di Google Maps).
- **Deploy:** GitHub Pages dari branch `main` di folder root, tanpa GitHub Actions. Tidak ada perangkat acuan khusus untuk menguji kinerja.

## 19. Keputusan pengguna (tercatat)

- Area peta 6×6 km (digeser ke selatan).
- Semua saran ronde pertama diterima.
- Misi tidak wajib; jalan-jalan bebas adalah mode utama.
- Nama jalan muncul sebagai notifikasi (bentuknya diserahkan ke pembangun).
- Suara orang memakai **TTS**, bukan gumaman.
- Masjid Raya dibuat lebih detail, tidak harus persis mirip.
- Koordinat Pantai Lampu Satu dan Bandara Mopah dari link Google Maps pengguna.
