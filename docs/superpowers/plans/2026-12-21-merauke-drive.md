# Game Menyetir Merauke — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Game menyetir santai 3D di Merauke yang nyata (data OSM 6×6 km), dimainkan di browser, dihosting statis di GitHub Pages.

**Architecture:** Skrip Node (`tools/`) mengambil data Overpass sekali dan menulis `data/merauke.json` yang ringkas. Game berupa ES modules biasa tanpa proses build, dengan Three.js disimpan di `vendor/`. Logika murni (proyeksi, graf jalan, tabrakan, fisika mobil, hadiah, pelacak nama jalan, simpan progres) ditaruh di modul yang **tidak meng-import three**, supaya bisa diuji dengan `node --test`. Modul yang menggambar (render, HUD, audio) diverifikasi dengan menjalankan game di browser.

**Tech Stack:** Three.js 0.188.0 (`vendor/three.module.js` + `vendor/three.core.js`), Web Audio API, Web Speech API (`speechSynthesis`), Canvas 2D (minimap), Node ≥ 20 (`node --test`, `fetch` bawaan) untuk skrip dan tes.

**Spec:** `docs/superpowers/specs/2026-12-21-merauke-drive-design.md`

## Global Constraints

- Semua teks UI dalam bahasa Indonesia.
- Tanpa musik. Suara hanya efek Web Audio dan TTS `id-ID`.
- Makhluk hidup (manusia, rusa) **tanpa wajah**: tidak ada mata, hidung, atau mulut.
- Tanpa backend dan tanpa proses build. `index.html` memakai `<script type="importmap">` dengan `"three": "./vendor/three.module.js"`.
- Game tidak pernah memanggil Overpass. Game hanya membaca `data/merauke.json`.
- Teks "© kontributor OpenStreetMap" selalu terlihat di layar.
- Titik asal: lat −8.4932, lon 140.4018. Sumbu x ke timur, z ke selatan (utara = −Z).
- Batas peta: `minX −3200, maxX 2800, minZ −2000, maxZ 4000`.
- Arah depan mobil/objek dengan `rotation.y = h` adalah `(-sin h, -cos h)` pada (x, z). Model menghadap −Z.
- Lalu lintas berjalan di **lajur kiri**. Normal kiri dari arah (dx, dz) adalah `(dz, -dx)`.
- Misi selalu opsional. Mode utama adalah jalan-jalan bebas.
- Target ukuran `data/merauke.json` setelah gzip ≤ 3 MB.
- Uji: `node --test tests/`. Setiap file uji bernama `tests/*.test.mjs`.

## Review Focus

1. **Mobil keluar batas peta atau tersangkut** di dalam bangunan. Yang diharapkan: posisi dijepit ke BOUNDS, dan tombol R memindahkan mobil ke jalan terdekat dengan arah sesuai jalan. Diuji di Task 4 (`clampToBounds`) dan Task 5 (`nearest` dengan `heading`).
2. **Tab disembunyikan lalu dibuka lagi** sehingga `dt` sangat besar. Yang diharapkan: mobil tidak menembus bangunan dan kecepatannya tidak meledak. `CarPhysics.step` memecah `dt` jadi langkah ≤ 1/60 detik, maksimal 0,25 detik total. Diuji di Task 4.
3. **Tujuan GPS tidak terhubung** ke jaringan jalan mobil, misalnya jalan putus di data OSM. Yang diharapkan: `route` mengembalikan rute ke titik yang bisa dicapai dan paling dekat dengan tujuan, tidak pernah error dan tidak pernah kosong. Diuji di Task 5.
4. **TTS tidak punya suara `id-ID`** (misalnya Firefox di Linux) **atau `speechSynthesis` tidak ada sama sekali.** Yang diharapkan: teks tetap tampil dan tidak ada error di konsol. Diuji di Task 9 (`pickVoice`).
5. **`localStorage` diblokir atau isinya rusak.** Yang diharapkan: game tetap jalan dengan nilai awal. Diuji di Task 10 (`loadSave` dengan JSON rusak dan storage yang melempar error).

---

## Struktur File

```
index.html, style.css
vendor/three.module.js, vendor/three.core.js, vendor/LICENSE
src/geo.js            proyeksi, BOUNDS, LANDMARKS            (murni)
src/geometry.js       ribbon(), polygonArea(), pointInPolygon() (murni)
src/scatter.js        penempatan pohon/kelapa/musamus        (murni)
src/roads.js          RoadNet: nearest(), route()            (murni)
src/collision.js      Collider                               (murni)
src/car-physics.js    CarPhysics, clampToBounds              (murni)
src/street-tracker.js StreetTracker                          (murni)
src/reward.js         reward()                               (murni)
src/save.js           loadSave(), writeSave()                (murni)
src/world.js          mesh jalan/bangunan/tanah/laut/pohon
src/landmarks.js      masjid, Tugu Libra, terminal Mopah, mercusuar
src/car.js            createCarMesh()
src/camera.js         ChaseCamera
src/input.js          keyboard + tombol sentuh
src/time.js           pagi/senja/malam
src/hud.js, src/minimap.js
src/audio.js          Web Audio + TTS
src/missions.js, src/traffic.js, src/life.js
src/main.js           loader, loop, penghubung
tools/osm-compact.mjs pengolah Overpass → format game (murni)
tools/fetch-osm.mjs   pengambil per petak + retry
tools/sea-fallback.json (hanya bila garis pantai OSM bolong)
data/merauke.json
tests/*.test.mjs
```

## Format `data/merauke.json` (dipakai oleh banyak task)

```js
{
  v: 1,
  bounds: { minX, maxX, minZ, maxZ },
  roads:     [{ id, t: 'primary', n: 'Jalan Raya Mandala' | null, w: 12, ow: 0|1, p: [x0,z0,x1,z1,...] }],
  buildings: [{ id, h: 7, p: [x0,z0,...] }],            // denah tertutup tanpa titik ulang
  water:     [{ p: [...] }],                            // sungai/kolam (poligon)
  sea:       [{ p: [...] }],                            // poligon laut (bisa dari fallback)
  coast:     [{ p: [...] }],                            // garis pantai (polyline) untuk pita pasir
  aero:      [{ t: 'runway'|'apron'|'terminal', w?: 45, p: [...] }],
  pois:      { tuguLibra: [x, z] }
}
```

Semua koordinat dibulatkan ke 0,1 m. Titik yang sama di OSM menghasilkan koordinat yang sama persis setelah dibulatkan, dan `RoadNet` memakai sifat ini untuk menyambung jalan.

---

### Task 1: Kerangka proyek + proyeksi koordinat

**Files:**
- Create: `index.html`, `style.css`, `src/main.js`, `src/geo.js`, `vendor/three.module.js`, `vendor/three.core.js`, `vendor/LICENSE`, `.gitignore`, `package.json`
- Test: `tests/geo.test.mjs`

**Interfaces:**
- Produces:
  - `ORIGIN = { lat: -8.4932, lon: 140.4018 }`
  - `BOUNDS = { minX: -3200, maxX: 2800, minZ: -2000, maxZ: 4000 }`
  - `project(lat: number, lon: number) -> [x: number, z: number]`
  - `unproject(x, z) -> [lat, lon]`
  - `LANDMARKS = { masjid: {x:-94, z:100, name:'Masjid Raya Al-Aqsha', clear:45}, mopah: {x:1444, z:2805, name:'Bandara Mopah', clear:0}, lampuSatu: {x:-2652, z:1975, name:'Pantai Lampu Satu', clear:0} }`. `clear` adalah radius (m) tempat bangunan OSM dihapus karena diganti model landmark.
  - `package.json`: `{"type":"module","scripts":{"test":"node --test tests/","fetch":"node tools/fetch-osm.mjs","serve":"python3 -m http.server 8080"}}`

- [ ] **Step 1: `git init`, buat `.gitignore`** (`node_modules/`, `data/raw/`, `.superpowers/`), lalu `git remote add origin https://github.com/endyardhie/Merauke.git`.
- [ ] **Step 2: Simpan Three.js 0.188.0 ke `vendor/`.**
  - Jalankan `npm pack three@0.188.0` di direktori sementara (scratchpad).
  - Ekstrak, lalu salin `package/build/three.module.js`, `package/build/three.core.js`, dan `package/LICENSE` ke `vendor/`.
  - Cek: `grep -c "three.core.js" vendor/three.module.js` ≥ 1.
- [ ] **Step 3: Tulis tes yang gagal** `tests/geo.test.mjs`:

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { project, unproject, LANDMARKS } from '../src/geo.js';
test('origin maps to 0,0', () => assert.deepEqual(project(-8.4932, 140.4018).map(Math.round), [0, 0]));
test('masjid', () => { const [x, z] = project(-8.4941042, 140.4009423); assert.ok(Math.abs(x + 94) < 3 && Math.abs(z - 100) < 3); });
test('mopah', () => { const [x, z] = project(-8.5185771, 140.414917); assert.ok(Math.abs(x - 1444) < 5 && Math.abs(z - 2805) < 5); });
test('north is -z', () => assert.ok(project(-8.48, 140.4018)[1] < 0));
test('roundtrip', () => { const [la, lo] = unproject(...project(-8.51, 140.38)); assert.ok(Math.abs(la + 8.51) < 1e-6 && Math.abs(lo - 140.38) < 1e-6); });
test('landmarks match projection', () => { const [x, z] = project(-8.5110648, 140.3777131); assert.ok(Math.abs(x - LANDMARKS.lampuSatu.x) < 5 && Math.abs(z - LANDMARKS.lampuSatu.z) < 5); });
```

- [ ] **Step 4:** `npm test` → FAIL (module tidak ditemukan).
- [ ] **Step 5: Implementasikan `src/geo.js`.** Rumus: `x = (lon − lon0)·111320·cos(lat0)`, `z = −(lat − lat0)·110540`.
- [ ] **Step 6:** `npm test` → semua PASS.
- [ ] **Step 7: Tulis `index.html` dan `src/main.js` versi awal.**
  - `index.html` berisi importmap, `<canvas id="game">`, `<div id="hud">`, `<div id="loading">Memuat Merauke…</div>`, dan `<div class="osm">© kontributor OpenStreetMap</div>`.
  - `main.js` menampilkan scene dengan langit, tanah datar, dan satu kubus berputar.
  - Pixel ratio = `Math.min(devicePixelRatio, 1.5)`.
- [ ] **Step 8: Verifikasi di browser.** Jalankan `npm run serve`, buka `http://localhost:8080`. Harus terlihat kubus di atas tanah dan teks OSM, tanpa error di konsol.
- [ ] **Step 9: Commit:** `git add -A && git commit -m "feat: kerangka proyek, three.js vendor, proyeksi koordinat"`

### Task 2: Alur data OSM

**Files:**
- Create: `tools/osm-compact.mjs`, `tools/fetch-osm.mjs`, `data/merauke.json` (dihasilkan), opsional `tools/sea-fallback.json`
- Test: `tests/osm-compact.test.mjs`

**Interfaces:**
- Consumes: `project`, `BOUNDS` dari `src/geo.js`
- Produces (dari `tools/osm-compact.mjs`):
  - `roadWidth(tags) -> number`
    - lebar dasar: `trunk`/`primary` 12, `secondary` 10, `tertiary` 8, `residential`/`unclassified`/`living_street` 6, `service` 4, `track` 2.5;
    - akhiran `_link` memakai lebar induknya × 0.7;
    - kalau ada tag `lanes`, lebar = `lanes × 3.2`;
    - tipe lain → `null` (dibuang).
  - `buildingHeight(tags, id, areaM2, nearMainRoad) -> number`
    - `height` → dipakai langsung;
    - `building:levels` → `levels × 3.5`;
    - kalau tidak ada: angka acak dengan seed `id`, 1–2 lantai (3.5–7 m);
    - `nearMainRoad && areaM2 > 80` → 2–3 lantai (7–10.5 m);
    - `building=mosque`/`church` → 9.
  - `compact(overpassElements: object[], opts?: { seaFallback?: number[][] }) -> MeraukeData` (format di atas). Fungsi ini:
    - merakit `way` + `node` + `relation` (multipolygon outer);
    - memotong ke BOUNDS dengan batas toleransi 200 m;
    - membuang bangunan < 12 m², dan bangunan dalam radius `LANDMARKS[*].clear` dari landmark;
    - mengisi `pois.tuguLibra` dari node bernama `/libra/i`, atau kalau tidak ada, pusat `junction=roundabout` terdekat dari masjid.
  - `tiles(bounds, size=2000) -> {s,w,n,e}[]` menghasilkan 9 petak dalam lat/lon.

- [ ] **Step 1: Tulis tes yang gagal** dengan data contoh kecil buatan tangan:

```js
test('roadWidth', () => { assert.equal(roadWidth({highway:'primary'}), 12); assert.equal(roadWidth({highway:'residential', lanes:'3'}), 9.6); assert.equal(roadWidth({highway:'footway'}), null); assert.equal(roadWidth({highway:'primary_link'}), 8.4); });
test('buildingHeight deterministic and tagged', () => { assert.equal(buildingHeight({height:'12'},1,50,false), 12); assert.equal(buildingHeight({'building:levels':'3'},1,50,false), 10.5); assert.equal(buildingHeight({},42,50,false), buildingHeight({},42,50,false)); const h = buildingHeight({},42,50,false); assert.ok(h >= 3.5 && h <= 7); });
test('compact keeps shared node identical', () => { /* 2 way berbagi node 3 → titik akhir way A === titik awal way B */ });
test('compact drops tiny buildings and buildings under masjid', () => { /* 1 bangunan 3×3 m, 1 bangunan di (-94,100), 1 bangunan normal → buildings.length === 1 */ });
test('tiles cover bounds with 9 tiles', () => assert.equal(tiles(BOUNDS).length, 9));
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implementasikan `tools/osm-compact.mjs`.**
  - `nearMainRoad`: pusat bangunan berjarak ≤ 25 m dari ruas `trunk|primary|secondary`. Pakai grid sel 100 m supaya cepat.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Implementasikan `tools/fetch-osm.mjs`.**
  - Ambil data per petak dengan query `[out:json][timeout:120]` untuk:
    - `way[highway]` dengan `highway!~"footway|path|steps|cycleway|pedestrian|bridleway|corridor"`;
    - `nwr[building]`, `nwr[aeroway~"runway|apron|terminal"]`;
    - `way[natural~"coastline|water|beach"]`, `way[waterway~"river|riverbank"]`, `nwr[water]`;
    - `node[name~"libra",i]`, `way[junction=roundabout]`;
    - akhiri dengan `out body; >; out skel qt;`.
  - Server diurutkan: `overpass-api.de` → `overpass.kumi.systems` → `overpass.private.coffee`.
  - Coba ulang dengan jeda 15/30/60/120 detik, User-Agent `merauke-game-fetch`. Respons yang bukan JSON dianggap gagal.
  - Simpan respons mentah per petak ke `data/raw/tile-<i>.json`. Petak yang sudah ada dilewati.
  - Gabungkan semua petak (hapus duplikat berdasarkan tipe+id), lalu `compact()`.
  - Tulis `data/merauke.json` tanpa spasi (minified), lalu cetak ringkasan: jumlah roads/buildings, ukuran mentah, dan ukuran gzip (`zlib.gzipSync`).
- [ ] **Step 6: Jalankan `npm run fetch`.** Hasil yang diharapkan:
  - ringkasan tercetak, ukuran gzip ≤ 3 MB;
  - ada jalan bernama yang mengandung `Mandala`, `Parakomando`, `Ahmad Yani`;
  - `aero` tidak kosong;
  - `pois.tuguLibra` terisi.

  Kalau `coast`/`sea` kosong atau garis pantai tidak menutup laut, gambar `tools/sea-fallback.json` (poligon x,z yang mencakup laut di barat/barat daya, dengan garis tepi mengikuti `coast`), lalu jalankan ulang. Kalau gzip > 3 MB, sederhanakan denah bangunan (Douglas–Peucker 0.5 m).
- [ ] **Step 7: Commit:** `git add tools tests data/merauke.json && git commit -m "feat: alur data OSM Merauke 6x6 km"`

### Task 3: Render kota (jalan, bangunan, tanah, laut, pohon)

**Files:**
- Create: `src/geometry.js`, `src/scatter.js`, `src/world.js`
- Modify: `src/main.js` (memuat `data/merauke.json` dengan progres, lalu memanggil `buildWorld`)
- Test: `tests/geometry.test.mjs`, `tests/scatter.test.mjs`

**Interfaces:**
- Produces:
  - `ribbon(p: number[], width: number) -> { positions: Float32Array, indices: Uint32Array }`
    - pita di bidang y=0 sepanjang polyline datar `p`;
    - sambungan miter dibatasi maksimal 2×width.
  - `polygonArea(p) -> number`, `pointInPolygon(x, z, p) -> boolean`, `distToPolyline(x, z, p) -> number`
  - `scatter(data, seed) -> { trees: [x,z,scale][], palms: [x,z,scale][], musamus: [x,z,scale][] }`
    - pohon di 6–14 m dari tepi jalan;
    - kelapa dalam 150 m dari `coast`;
    - musamus di sel kosong (tanpa bangunan dalam 60 m) dekat tepi BOUNDS atau di dekat `track`.
  - `buildWorld(data, scene) -> { colliderPolys: number[][], nightMaterials: THREE.Material[], lampPositions: [x,z][] }`
    - `nightMaterials`: material jendela dan lampu jalan yang `emissiveIntensity`-nya diatur oleh Task 8;
    - `lampPositions`: titik lampu jalan tiap ±40 m di jalan `trunk|primary|secondary`.

- [ ] **Step 1: Tulis tes yang gagal:**

```js
test('ribbon straight segment', () => { const r = ribbon([0,0, 10,0], 4); assert.equal(r.positions.length, 4*3); /* z dari semua vertex = ±2 */ });
test('ribbon miter capped', () => { const r = ribbon([0,0, 10,0, 0,0.1], 4); /* tidak ada vertex lebih jauh dari 8 m dari titik (10,0) */ });
test('pointInPolygon', () => { assert.ok(pointInPolygon(1,1,[0,0,2,0,2,2,0,2])); assert.ok(!pointInPolygon(3,1,[0,0,2,0,2,2,0,2])); });
test('scatter avoids roads and buildings', () => { /* data kecil: 1 jalan, 1 bangunan; semua pohon berjarak > w/2+1 dari jalan dan tidak ada di dalam bangunan */ });
test('scatter deterministic', () => assert.deepEqual(scatter(d, 7), scatter(d, 7)));
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implementasikan `src/geometry.js` dan `src/scatter.js`.** `scatter` memakai PRNG mulberry32 dengan seed.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Implementasikan `src/world.js`.**
  - **Jalan:** satu `BufferGeometry` per kelas (aspal gelap `#3a3a3c`), dengan y bertingkat 0.02–0.06 per kelas supaya tidak berkedip saling tumpuk. Garis tengah putus-putus putih untuk primary/secondary.
  - **Bangunan:** denah dinaikkan jadi dinding + atap datar, dengan warna per-vertex dari palet pastel (seed id). Bangunan persegi empat < 200 m² diberi atap limas warna seng atau merah karat. Pecah jadi beberapa mesh per sel 1 km supaya bagian di luar layar dilewati.
  - **Jendela malam:** strip emissive di dinding dengan `emissiveIntensity` 0 di siang hari.
  - **Lain-lain:**
    - tanah: bidang BOUNDS + 500 m, warna hijau kecokelatan;
    - laut: poligon `sea` di y = −0.3, biru;
    - pasir: pita `coast` selebar 30 m;
    - `water`: biru di y = 0.01;
    - `aero`: landasan abu-abu terang dengan garis putih.
  - **Objek pohon:** pohon, kelapa, dan musamus memakai `InstancedMesh`. Musamus berupa kerucut ramping cokelat tanah, tinggi 2–4 m.
- [ ] **Step 6: Verifikasi di browser** dengan kamera bebas sementara (OrbitControls tidak dipakai; cukup kamera tinggi di atas pusat kota). Harus terlihat:
  - jalan dan bangunan Merauke, laut di barat daya, dan landasan Mopah;
  - fps ≥ 50 di laptop (cek `renderer.info`, jumlah draw call < 300).

  Ambil screenshot untuk catatan.
- [ ] **Step 7: Commit:** `feat: render kota dari data OSM`

### Task 4: Mobil, kontrol keyboard, tabrakan, kamera

**Files:**
- Create: `src/car-physics.js`, `src/collision.js`, `src/car.js`, `src/camera.js`, `src/input.js`
- Modify: `src/main.js`
- Test: `tests/car-physics.test.mjs`, `tests/collision.test.mjs`

**Interfaces:**
- Consumes: `colliderPolys` dari Task 3, `BOUNDS`
- Produces:
  - `class CarPhysics { x, z, heading, speed /* m/s, maju positif */, slip /* 0..1 */; constructor(x, z, heading); step(dt, input: {throttle:0..1, brake:0..1, steer:-1..1, handbrake:boolean}, offRoad: boolean) }`
    - kecepatan maju maksimal 25 m/s (90 km/jam), mundur maksimal 6 m/s;
    - **rem**: kalau maju, `brake` melambat; kalau sudah berhenti, `brake` membuat mundur;
    - di luar jalan, gesekan naik dan kecepatan maksimal 14 m/s;
    - **belokan**: laju belok = `steer × 1.9 rad/s × f(speed)`, dengan `f` naik dari 0 di 0 m/s, puncak di ±8 m/s, lalu turun ke 0.45 di kecepatan maksimal;
    - **drift**: `slip` naik saat belok tajam di atas 15 m/s atau saat rem tangan, dan arah gerak menyusul `heading` secara perlahan;
    - `dt` dipecah jadi langkah ≤ 1/60 detik, `dt` total dijepit maksimal 0.25 detik.
  - `clampToBounds(x, z) -> [x, z]` (BOUNDS dikurangi 20 m)
  - `class Collider { constructor(polys: number[][], cell = 50); resolve(x, z, r) -> { x, z, hit: boolean, nx, nz } }`
  - `pushCircle(x, z, r, cx, cz, cr) -> { x, z, hit, nx, nz }`: dorongan lingkaran lawan lingkaran, dipakai Task 11
    - tabrakan lingkaran lawan sisi poligon;
    - mendorong posisi keluar dari poligon, `(nx, nz)` = normal dorongan.
  - `createCarMesh(color = 0xd23b2f) -> THREE.Group`
    - `userData.wheels` (4 mesh), `userData.frontPivots` (2 grup untuk belok roda depan);
    - `userData.headlights` (2 SpotLight, mati di awal), `userData.brakeMat` (material lampu rem).
  - `class ChaseCamera { constructor(camera); mode: 0|1; update(dt, car: CarPhysics) }`
    - mode 0: dekat (6 m di belakang, tinggi 2.6 m); mode 1: jauh (11 m, tinggi 4.5 m);
    - posisi mendekat dengan pegas `1 − e^(−4dt)`, dan bertambah jauh sampai +3 m di kecepatan maksimal.
  - `createInput(root: HTMLElement) -> { state: {throttle, brake, steer, handbrake}, on(action: 'horn'|'interact'|'map'|'time'|'camera'|'reset'|'pause', cb) }`
    - W/↑ gas, S/↓ rem/mundur, A/← dan D/→ setir;
    - setir naik perlahan 0→1 dalam 0.15 detik supaya mulus;
    - Spasi rem tangan, H klakson (`horn` dikirim saat tombol ditekan dan dilepas, dengan argumen `true`/`false`);
    - E, M, T, C, R, P untuk aksi lainnya.

- [ ] **Step 1: Tulis tes yang gagal:**

```js
test('accelerates to ~90 km/h', () => { const c = new CarPhysics(0,0,0); for (let i=0;i<600;i++) c.step(1/60,{throttle:1,brake:0,steer:0,handbrake:false},false); assert.ok(c.speed > 24 && c.speed <= 25.01); });
test('forward is -z at heading 0', () => { const c = new CarPhysics(0,0,0); for (let i=0;i<60;i++) c.step(1/60,{throttle:1,brake:0,steer:0,handbrake:false},false); assert.ok(c.z < -1 && Math.abs(c.x) < 0.01); });
test('no rotation when stopped', () => { const c = new CarPhysics(0,0,0); c.step(1/60,{throttle:0,brake:0,steer:1,handbrake:false},false); assert.equal(c.heading, 0); });
test('brakes from 90 to 0 within 4 s', () => { /* speed=25, rem penuh 240 langkah → speed <= 0.01 */ });
test('offroad caps at 14 m/s', () => { /* gas penuh 10 s offRoad=true → speed <= 14.01 */ });
test('handbrake raises slip', () => { /* speed 20, steer 1 + handbrake 30 langkah → slip > 0.3 */ });
test('huge dt is clamped', () => { const c = new CarPhysics(0,0,0); c.speed = 25; c.step(10,{throttle:1,brake:0,steer:0,handbrake:false},false); assert.ok(Math.abs(c.z) < 25*0.25 + 1); });
test('clampToBounds', () => assert.deepEqual(clampToBounds(9999, -9999), [2780, -1980]));
test('collider pushes out of box', () => { const col = new Collider([[0,0,10,0,10,10,0,10]]); const r = col.resolve(5, 0.5, 1); assert.ok(r.hit && r.z <= -1 + 1e-6); });
test('collider free space', () => { const r = new Collider([[0,0,10,0,10,10,0,10]]).resolve(20,20,1); assert.ok(!r.hit && r.x === 20); });
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implementasikan `car-physics.js` dan `collision.js`.**
  - Saat tabrakan, kecepatan dikurangi sesuai komponen yang menabrak dinding: `speed *= 1 − 0.8·|dot(fwd, n)|`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Implementasikan `car.js`, `camera.js`, `input.js`, lalu hubungkan di `main.js`.**
  - Mobil mulai di jalan dekat Masjid Raya. `offRoad` sementara = `false`; Task 5 menggantinya dengan `RoadNet.nearest`.
  - Roda berputar `speed·dt/0.35` per frame, roda depan berbelok `steer × 0.5 rad`, lampu rem menyala saat `brake > 0`.
  - C mengganti mode kamera.
- [ ] **Step 6: Verifikasi di browser.** Mobil bisa disetir mulus, tidak menembus bangunan, kamera mengikuti dengan halus, dan ada sedikit drift saat Spasi.
- [ ] **Step 7: Commit:** `feat: mobil arcade, tabrakan, kamera orang ketiga`

### Task 5: Jaringan jalan, nama jalan, reset

**Files:**
- Create: `src/roads.js`, `src/street-tracker.js`
- Modify: `src/main.js`
- Test: `tests/roads.test.mjs`, `tests/street-tracker.test.mjs`

**Interfaces:**
- Consumes: `data.roads`, `CarPhysics`
- Produces:
  - `class RoadNet { constructor(roads); nearest(x, z, maxDist = 30) -> { road, dist, px, pz, heading } | null; route(ax, az, bx, bz) -> [x,z][]; nodes: Map<string,{x,z,edges}> }`
    - simpul diberi kunci `"x,z"`;
    - **`route`**: A* di jalan yang bisa dilalui mobil (`track` boleh). Satu arah (`ow`) diabaikan karena game santai.
      - Rute dimulai di proyeksi titik A ke jalan terdekat dan berakhir di proyeksi titik B.
      - Kalau B tidak terhubung, rute berakhir di simpul terhubung yang paling dekat dengan B.
      - Hasil minimal berisi 2 titik.
    - `heading` dari `nearest` = arah ruas, memakai konvensi `rotation.y` di Global Constraints.
  - `class StreetTracker { constructor(holdSec = 0.7); update(name: string|null, t: number) -> string|null }`
    - mengembalikan nama hanya sekali, saat nama baru sudah stabil selama `holdSec`;
    - `null` (jalan tanpa nama atau di luar jalan) tidak mengubah status;
    - nama yang sama dengan nama terakhir yang ditampilkan tidak diulang.

- [ ] **Step 1: Tulis tes yang gagal:**

```js
// jaringan: A(0,0)-B(100,0)-C(100,100); D(500,500)-E(600,500) terpisah
test('nearest on segment', () => { const n = net.nearest(50, 5); assert.ok(Math.abs(n.dist - 5) < 1e-6 && Math.abs(n.px - 50) < 1e-6); });
test('nearest null when far', () => assert.equal(net.nearest(300, 300), null));
test('route follows roads', () => { const r = net.route(0,0, 100,100); assert.deepEqual(r.at(-1), [100,100]); assert.ok(r.some(([x,z]) => x===100 && z===0)); });
test('route to disconnected target ends at closest reachable', () => { const r = net.route(0,0, 550,500); assert.ok(r.length >= 2); assert.deepEqual(r.at(-1), [100,100]); });
test('heading along +x segment', () => { /* jalan A→B (+x) → heading ≈ -PI/2 atau PI/2 (mana pun yang sejajar) */ });
test('tracker shows after hold', () => { const t = new StreetTracker(0.7); assert.equal(t.update('Jl. A', 0), null); assert.equal(t.update('Jl. A', 0.8), 'Jl. A'); assert.equal(t.update('Jl. A', 2), null); });
test('tracker ignores flicker and null', () => { /* 'B' 0.3 detik lalu kembali 'A' → tidak ada yang ditampilkan; null tidak mereset */ });
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implementasikan.** `nearest` memakai grid ruas dengan sel 50 m.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Hubungkan di `main.js`.**
  - `offRoad = !net.nearest(x, z, road.w/2 + 1)`, dicek tiap 0.2 detik.
  - Nama jalan untuk tracker = `nearest(x, z, 15)?.road.n`.
  - R memindahkan mobil ke `nearest(x, z, 500)`, dengan speed 0 dan heading sesuai jalan.
  - Nama jalan untuk sementara dicetak ke konsol; Task 6 menampilkannya di layar.
- [ ] **Step 6: Verifikasi.** Menyetir di Jl. Raya Mandala mencetak nama sekali, dan R mengembalikan mobil ke jalan.
- [ ] **Step 7: Commit:** `feat: graf jalan, deteksi nama jalan, reset`

### Task 6: HUD, notifikasi jalan, minimap, peta penuh

**Files:**
- Create: `src/hud.js`, `src/minimap.js`
- Modify: `index.html`, `style.css`, `src/main.js`

**Interfaces:**
- Consumes: `RoadNet`, `StreetTracker`, `LANDMARKS`, `data.pois`
- Produces:
  - `createHud() -> { setSpeed(kmh), showStreet(name), setMoney(rp), setMission(text|null), toast(text, sec=3), showDialog(speaker, text, sec=4), setPaused(bool) }`
  - `createMinimap(canvas, data) -> { draw(car: CarPhysics, route: [x,z][]|null, markers: {x,z,kind}[]), setFull(bool), isFull }`
    - jalan digambar sekali ke canvas offscreen dengan skala 1 px = 4 m;
    - minimap 200×200 px di pojok kanan bawah, ikut berputar sesuai arah mobil, radius 400 m;
    - mobil digambar sebagai segitiga;
    - nama jalan utama digambar sepanjang ruasnya, maksimal 1 label per nama;
    - landmark memakai ikon huruf (M masjid, ✈ bandara, ⚓ pantai, T tugu);
    - **peta penuh (M):** utara di atas, digeser dengan drag, di-zoom dengan roda mouse atau cubit.

- [ ] **Step 1: Tulis HUD.**
  - Spidometer di kiri bawah dengan angka besar dan "km/j".
  - **Notifikasi nama jalan** berupa papan hijau tua `#0b6b3a`, border putih, teks putih tebal, di atas-tengah layar. Muncul ±3 detik dengan animasi geser.
  - Uang di kanan atas, format `Rp 12.500` (`toLocaleString('id-ID')`).
  - Teks OSM tetap ada.
- [ ] **Step 2: Tulis minimap dan peta penuh.**
- [ ] **Step 3: Hubungkan.** Hasil `StreetTracker` masuk ke `showStreet`, dan M membuka/menutup peta penuh.
- [ ] **Step 4: Verifikasi di browser.**
  - Papan nama muncul saat masuk Jl. Raya Mandala, Jl. Parakomando, dan Jl. Brawijaya.
  - Minimap berputar sesuai arah mobil, dan peta penuh bisa di-zoom.
  - Screenshot.
- [ ] **Step 5: Commit:** `feat: HUD, notifikasi nama jalan, minimap`

### Task 7: Landmark

**Files:**
- Create: `src/landmarks.js`
- Modify: `src/main.js` (mengirim `colliderPolys` landmark ke `Collider`)

**Interfaces:**
- Consumes: `LANDMARKS`, `data.pois.tuguLibra`, `data.aero`
- Produces: `buildLandmarks(scene, data) -> { colliderPolys: number[][], nightMaterials: THREE.Material[] }`

- [ ] **Step 1: Masjid Raya Al-Aqsha** di `LANDMARKS.masjid`, menghadap jalan terdekat (cari dengan `RoadNet.nearest`):
  - **bangunan utama:** ±40×30 m, 2 lantai, dinding merah muda salem `#e3a493`, list atap merah marun `#7a1f2b`;
  - **arcade depan:** deretan lengkung putih (busur dari `TorusGeometry` setengah lingkaran atau bentuk ekstrusi);
  - **kubah besar:** setengah bola agak lonjong dengan diameter ±16 m, di atas drum segi delapan. Teksturnya canvas bermotif geometris belah ketupat abu-abu putih, dengan puncak berbentuk bulan sabit;
  - **kubah kecil:** dua kubah di samping kubah besar;
  - **menara:** tinggi ±35 m, putih dengan 3 cincin marun dan balkon, dengan kubah kecil di puncaknya;
  - **paviliun:** di sisi kiri, beratap tumpang 3 susun;
  - **halaman:** pelataran paving abu-abu terang;
  - **malam:** lampu hijau/putih di kubah dan menara (material emissive masuk `nightMaterials`).
- [ ] **Step 2: Tugu Libra** di `pois.tuguLibra`: taman bundar hijau, tiang tugu ±10 m, dan simbol timbangan sederhana di puncaknya.
- [ ] **Step 3: Terminal Mopah** di poligon `aero` bertipe `terminal`, atau kalau tidak ada, di `LANDMARKS.mopah`. Berupa gedung panjang dengan atap lengkung biru, tulisan "MOPAH" dari tekstur canvas, dan menara kontrol.
- [ ] **Step 4: Mercusuar Pantai Lampu Satu** di dekat `LANDMARKS.lampuSatu`, di titik `coast` terdekat. Menara silinder belang merah-putih ±20 m dengan lampu berputar di malam hari.
- [ ] **Step 5: Verifikasi di browser.** Keempat landmark mudah dikenali dari jalan, mobil menabrak dindingnya (tidak menembus), dan tidak ada bangunan OSM yang bertumpuk di lokasi masjid. Screenshot masjid.
- [ ] **Step 6: Commit:** `feat: landmark Masjid Raya, Tugu Libra, Mopah, Lampu Satu`

### Task 8: Waktu (pagi/senja/malam) + lampu

**Files:**
- Create: `src/time.js`
- Modify: `src/main.js`, `index.html` (tombol "☀ Waktu")

**Interfaces:**
- Consumes: `nightMaterials` (Task 3 + 7), `lampPositions`, `car.userData.headlights`
- Produces: `createTimeOfDay(scene, renderer, sun: DirectionalLight, hemi: HemisphereLight, refs) -> { set(name: 'pagi'|'senja'|'malam'), next(), current, update(dt, focusX, focusZ) }`
  - Pergantian waktu dibuat bertahap dengan interpolasi selama 2 detik.
  - Matahari (DirectionalLight) dan kamera bayangannya mengikuti mobil, bayangan seluas ±120 m, shadow map 2048.

| Preset | Langit (atas/horizon) | Matahari | Kabut | Lampu malam |
|---|---|---|---|---|
| pagi | `#5aa7e6` / `#cfe8f7` | putih hangat, intensitas 2.6, elevasi 55° dari timur | `#cfe0ea`, 250–900 m | 0 |
| senja | `#2c3e78` / `#f08a3c` | jingga `#ff9a4d`, intensitas 1.6, elevasi 8° di barat (di atas laut) | `#e39a6a`, 200–750 m | 0.4 |
| malam | `#05070f` / `#1a2238` | bulan biru `#8aa4ff`, intensitas 0.25 | `#0b1020`, 120–600 m | 1 |

- [ ] **Step 1: Langit** berupa bola besar dengan shader gradasi 2 warna (tanpa tekstur luar). Ditambah matahari/bulan sebagai sprite.
- [ ] **Step 2: Lampu malam.**
  - Lampu jalan di `lampPositions` (tiang + bola emissive, satu `InstancedMesh`). Hanya 6 PointLight terdekat dari mobil yang benar-benar menyala.
  - Lampu depan mobil menyala saat senja dan malam.
  - Jendela memakai `nightMaterials`.
- [ ] **Step 3:** Tombol T dan tombol "☀ Waktu" memanggil `next()`. Pilihan waktu disimpan ke save (Task 10 menyambungkan).
- [ ] **Step 4: Verifikasi di browser.** Ketiga suasana terlihat jelas berbeda, lampu depan menerangi jalan di malam hari, dan fps tetap ≥ 50. Screenshot ketiganya.
- [ ] **Step 5: Commit:** `feat: suasana pagi, senja, malam dan lampu`

### Task 9: Suara + TTS

**Files:**
- Create: `src/audio.js`
- Modify: `src/main.js`, `index.html` (tombol 🔊)
- Test: `tests/audio-voice.test.mjs`

**Interfaces:**
- Produces:
  - `pickVoice(voices: {lang, name}[]) -> voice | null`
    - urutan pilihan: `lang` = `id-ID` → `id` → `in-ID`, dan suara bernama "Google"/"Online" diutamakan;
    - kalau tidak ada yang cocok → `null`.
  - `createAudio() -> { unlock(), setEngine(speedRatio, throttle), horn(on: bool), skid(amount 0..1), crash(strength), bell(), chime(), npcHorn(dist), say(text) -> Promise<void>, muted, setMuted(b), setVolume(0..1) }`
    - `unlock()` dipanggil saat pemain pertama kali menekan tombol;
    - **mesin:** 2 oscillator sawtooth + lowpass, frekuensi 40–160 Hz;
    - **klakson:** 2 oscillator square di 400 dan 500 Hz;
    - **ban, angin:** noise buffer + bandpass;
    - **bunyi tabrak:** noise pendek + envelope;
    - **bel, chime:** sine dengan harmonik dan peluruhan suara;
    - **`say`:** memakai `speechSynthesis` dengan `pickVoice`. Kalau `speechSynthesis` tidak ada atau suaranya `null`, langsung resolve tanpa error. Tampilan teks diurus pemanggil lewat `hud.showDialog`.

- [ ] **Step 1: Tulis tes yang gagal** untuk `pickVoice`: memilih `id-ID` Google di antara en-US/id-ID; `[]` → null; hanya `en-US` → null; `in-ID` diterima.
- [ ] **Step 2:** `npm test` → FAIL. Lalu implementasikan `pickVoice` (diekspor, tanpa dependensi DOM saat di-import). Kemudian `npm test` → PASS.
- [ ] **Step 3: Implementasikan sisa `audio.js`.**
  - Volume angin mengikuti kecepatan. Bunyi ban mengikuti `slip`. Bunyi tabrak saat `Collider.resolve().hit` dengan kecepatan > 4 m/s.
- [ ] **Step 4: Verifikasi di browser.**
  - Tidak ada musik. Mesin terdengar naik-turun, H berbunyi, ban berdecit saat drift.
  - `say('Selamat datang di Merauke')` bersuara di Chrome. Di browser tanpa suara `id-ID`, tidak ada error.
- [ ] **Step 5: Commit:** `feat: efek suara web audio dan TTS`

### Task 10: Misi santai + simpan progres

**Files:**
- Create: `src/missions.js`, `src/reward.js`, `src/save.js`
- Modify: `src/main.js`
- Test: `tests/reward.test.mjs`, `tests/save.test.mjs`

**Interfaces:**
- Consumes: `RoadNet.route`, `hud`, `audio`, `minimap`, `LANDMARKS`
- Produces:
  - `reward(distanceM, timeS, hits) -> { money: number, stars: 1..5 }`
    - `money = round(5000 + distanceM × 4)`, dibulatkan ke kelipatan 500;
    - bonus 30% kalau `timeS < distanceM / 11`;
    - `stars = max(1, 5 − floor(hits / 2))`.
  - `loadSave(storage = globalThis.localStorage) -> { money: 0, delivered: 0, starsSum: 0, time: 'pagi', muted: false, volume: 0.8 }`
    - mengembalikan nilai awal kalau JSON rusak, storage melempar error, atau storage tidak ada;
    - field yang hilang diisi nilai awal.
  - `writeSave(state, storage = globalThis.localStorage)`: menelan error.
  - `createMissions({ scene, net, hud, audio, save }) -> { update(dt, car, hitThisFrame), interact(), cancel(), active: null | {kind, to, route}, markers() -> {x,z,kind}[] }`

- [ ] **Step 1: Tulis tes yang gagal:**

```js
test('reward base', () => assert.deepEqual(reward(1000, 999, 0), { money: 9000, stars: 5 }));
test('reward fast bonus', () => assert.equal(reward(1000, 60, 0).money, 11500));
test('reward stars drop with hits', () => assert.equal(reward(1000, 999, 5).stars, 3));
test('save defaults on corrupt', () => { const s = { getItem: () => '{bad', setItem(){} }; assert.equal(loadSave(s).money, 0); });
test('save defaults when storage throws', () => { const s = { getItem(){ throw new Error('x'); }, setItem(){ throw new Error('x'); } }; assert.equal(loadSave(s).time, 'pagi'); assert.doesNotThrow(() => writeSave({ money: 1 }, s)); });
test('save merges missing fields', () => { const s = { getItem: () => '{"money":500}' }; assert.deepEqual(loadSave(s), { money: 500, delivered: 0, starsSum: 0, time: 'pagi', muted: false, volume: 0.8 }); });
```

- [ ] **Step 2:** `npm test` → FAIL. Implementasikan `reward.js` dan `save.js`, lalu `npm test` → PASS.
- [ ] **Step 3: Implementasikan `missions.js`.**
  - **Titik jemput:** Bandara Mopah, Masjid Raya, Tugu Libra, Pantai Lampu Satu, dan 4 titik acak di jalan bernama. Ditandai pilar cahaya + ikon (penumpang = sosok tanpa wajah, paket = kotak kardus).
  - **Tawaran:** mobil dalam 12 m dan speed < 3 m/s → tampil `toast('Antar penumpang ke <tujuan>? Tekan E')`. Tujuan acak dari landmark lain, jaraknya ≥ 1 km.
  - **Saat jalan:** rute dari `net.route` tampil di minimap, dengan panah 3D di atas mobil yang menunjuk ke titik rute 30 m di depan. Rute dihitung ulang tiap 1 detik kalau mobil > 40 m dari rute.
  - **Selesai:** mobil dalam 15 m dari tujuan dan speed < 3 m/s → `reward`, `audio.bell()`, uang bertambah, `writeSave`.
  - **Dialog TTS** (penumpang saja), lewat `hud.showDialog` + `audio.say`:
    - naik: 3 variasi, misalnya "Selamat siang, Pak Sopir. Tolong antar ke Pantai Lampu Satu, ya.";
    - dekat tujuan (< 200 m): 2 variasi;
    - turun: 3 variasi, dengan nada rating.
  - **Paket:** hanya bunyi `chime` dan toast, tanpa dialog.
  - **Batal:** E saat misi aktif menampilkan konfirmasi "Batalkan misi? Tekan E lagi".
- [ ] **Step 4:** Sambungkan save untuk uang, pilihan waktu, dan bisu saat start.
- [ ] **Step 5: Verifikasi di browser.**
  - Ambil misi di Masjid Raya, ikuti GPS ke Bandara Mopah. Suara penumpang terdengar, uang bertambah, dan uang tetap ada setelah reload.
  - Mengabaikan semua misi tidak menimbulkan apa pun.
- [ ] **Step 6: Commit:** `feat: misi antar-jemput opsional dan simpan progres`

### Task 11: Kehidupan kota (lalu lintas, rusa, pejalan kaki)

**Files:**
- Create: `src/traffic.js`, `src/life.js`
- Modify: `src/main.js`
- Test: `tests/traffic.test.mjs`

**Interfaces:**
- Consumes: `RoadNet` (`nodes`, `edges`), `audio.npcHorn`, `Collider` (kendaraan NPC dimasukkan sebagai lingkaran dinamis: `resolveDynamic`, lihat langkah 3)
- Produces:
  - `lanePoint(ax, az, bx, bz, t, offset) -> [x, z]`: titik pada ruas di parameter `t`, digeser `offset` meter ke **kiri** arah a→b.
  - `createTraffic(scene, net, count = 20) -> { update(dt, car, audio), agents }`
    - mobil dan motor (motor dengan pengendara polos tanpa wajah);
    - muncul 150–400 m dari pemain dan dipindahkan kembali kalau lebih dari 450 m;
    - kecepatan 8–12 m/s, berjalan di lajur kiri dengan offset `w/4`;
    - di simpul jalan memilih ruas acak selain ruas asal;
    - mengerem kalau ada kendaraan atau pemain dalam 12 m di depan, dan membunyikan klakson (peluang 20%, jeda 5 detik) kalau terhalang pemain lebih dari 2 detik.
  - `createLife(scene, net, data) -> { update(dt, car) }`
    - **rusa** (tubuh cokelat, kaki, tanduk, kepala polos): sesekali muncul ≥ 60 m di depan pemain di jalan pinggiran (> 1,8 km dari pusat) dan menyeberang;
    - **pejalan kaki** polos (badan + kepala bola tanpa wajah, warna baju acak): 6–10 orang berjalan pelan di sekitar landmark.

- [ ] **Step 1: Tulis tes yang gagal:** `lanePoint(0,0, 0,-10, 0.5, 2)` → `[-2, -5]` (berjalan ke utara, kiri = barat). `lanePoint(0,0, 10,0, 0, 2)` → `[0, -2]` (berjalan ke timur, kiri = utara = −z).
- [ ] **Step 2:** `npm test` → FAIL. Implementasikan, lalu `npm test` → PASS.
- [ ] **Step 3: Implementasikan lalu lintas dan kehidupan.** Mobil pemain memperlakukan kendaraan NPC sebagai lingkaran r=1.8 m, didorong keluar dengan cara yang sama seperti `Collider` (fungsi `pushCircle` diekspor dari `collision.js`).
- [ ] **Step 4: Verifikasi di browser.**
  - Kendaraan berjalan di lajur kiri dan berbelok di persimpangan.
  - Rusa menyeberang di pinggiran kota.
  - **Tidak ada wajah** di rusa maupun manusia.
  - fps tetap ≥ 50.
- [ ] **Step 5: Commit:** `feat: lalu lintas, rusa, pejalan kaki`

### Task 12: Kontrol sentuh, layar awal, jeda, dan siap deploy

**Files:**
- Modify: `src/input.js`, `index.html`, `style.css`, `src/main.js`
- Create: `README.md`

**Interfaces:**
- Consumes: `createInput`, semua modul
- Produces: tidak ada interface baru.

- [ ] **Step 1: Tombol sentuh** (muncul kalau `matchMedia('(pointer: coarse)')`):
  - kiri: ◀ ▶; kanan: GAS, REM;
  - atas: Klakson, E, Peta, Waktu, Kamera, Reset, Jeda;
  - multi-touch memakai pointer events, `touch-action: none`.
- [ ] **Step 2: Layar awal "Merauke — Jalan-Jalan Santai"** dengan progres loading dan tombol **Mulai** (sekaligus memanggil `audio.unlock()`). Ada juga daftar kontrol dan teks "Data peta © kontributor OpenStreetMap (ODbL)".
- [ ] **Step 3: Jeda (P)** menghentikan loop dan menampilkan menu: Lanjut, Bantuan (daftar tombol), Suara on/off, slider Volume (disimpan), dan statistik (uang, misi selesai, rating rata-rata).
- [ ] **Step 4: `README.md`** (bahasa Indonesia): cara main, cara menjalankan secara lokal (`npm run serve`), cara memperbarui data (`npm run fetch`), dan kredit OSM + lisensi three.js.
- [ ] **Step 5: Verifikasi.**
  - `npm test` → semua PASS.
  - Di browser desktop: main dari awal sampai satu misi selesai, ganti ketiga waktu, tanpa error di konsol.
  - Di mode HP (`resize_window` mobile): tombol sentuh bisa dipakai dan fps masih wajar.
- [ ] **Step 6: Commit:** `feat: kontrol sentuh, layar awal, menu jeda, README`
- [ ] **Step 7 (perlu izin pengguna):** `git push -u origin main`, lalu aktifkan GitHub Pages (branch `main`, folder `/`) dengan `gh api -X POST repos/endyardhie/Merauke/pages -f 'source[branch]=main' -f 'source[path]=/'`. Cek `https://endyardhie.github.io/Merauke/` bisa dibuka dan data termuat.
