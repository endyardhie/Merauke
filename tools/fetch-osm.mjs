// Ambil data OSM Merauke per petak dari Overpass, lalu tulis data/merauke.json.
// Jalankan: npm run fetch   (petak yang sudah ada di data/raw/ dilewati)
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { compact, tiles } from './osm-compact.mjs';
import { BOUNDS } from '../src/geo.js';

const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const WAITS = [10, 20, 30, 60, 60, 120, 120, 120];
const RAW = new URL('../data/raw/', import.meta.url);
const OUT = new URL('../data/merauke.json', import.meta.url);
const FALLBACK = new URL('./sea-fallback.json', import.meta.url);

const query = ({ s, w, n, e }) => {
  const bb = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:120];(
way[highway][highway!~"footway|path|steps|cycleway|pedestrian|bridleway|corridor|proposed|construction"]${bb};
nwr[building]${bb};
nwr[aeroway~"runway|apron|terminal"]${bb};
way[natural~"coastline|water|beach"]${bb};
nwr[natural~"water|beach"]${bb};
way[waterway~"riverbank"]${bb};
nwr[water]${bb};
node[name~"libra",i]${bb};
);out body;>;out skel qt;`;
};

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

// Petak padat bisa timeout: setelah beberapa kali gagal, pecah jadi 4 petak kecil.
async function fetchBox(box, depth = 0) {
  try {
    return await fetchTile(query(box), depth < 2 ? [10, 20, 40, 60] : WAITS);
  } catch (err) {
    if (depth >= 2) throw err;
    console.log(`  memecah petak (kedalaman ${depth + 1})…`);
    const mlat = (box.s + box.n) / 2, mlon = (box.w + box.e) / 2, elements = [];
    for (const b of [{ s: box.s, w: box.w, n: mlat, e: mlon }, { s: box.s, w: mlon, n: mlat, e: box.e },
      { s: mlat, w: box.w, n: box.n, e: mlon }, { s: mlat, w: mlon, n: box.n, e: box.e }])
      elements.push(...(await fetchBox(b, depth + 1)).elements);
    return { elements };
  }
}

async function fetchTile(q, waits = WAITS) {
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    const url = SERVERS[attempt % SERVERS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'merauke-game-fetch', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q),
      });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        const json = JSON.parse(text);
        if (json.remark && /runtime error|timed out/i.test(json.remark)) throw new Error(json.remark);
        return json;
      }
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 80).replace(/\s+/g, ' ')}`);
    } catch (err) {
      if (attempt === waits.length) throw err;
      console.warn(`  gagal (${url}): ${err.message} — coba lagi ${waits[attempt]} dtk`);
      await sleep(waits[attempt]);
    }
  }
}

mkdirSync(RAW, { recursive: true });
const all = new Map();
const list = tiles(BOUNDS);
for (const [i, t] of list.entries()) {
  const file = new URL(`tile-${i}.json`, RAW);
  let json;
  if (existsSync(file)) json = JSON.parse(readFileSync(file, 'utf8'));
  else {
    console.log(`Petak ${i + 1}/${list.length}…`);
    json = await fetchBox(t);
    writeFileSync(file, JSON.stringify(json));
  }
  for (const e of json.elements) {
    const k = e.type + e.id, prev = all.get(k);
    if (!prev || (e.tags && !prev.tags)) all.set(k, e); // utamakan versi bertag (bukan skel)
  }
}

const seaFallback = existsSync(FALLBACK) ? JSON.parse(readFileSync(FALLBACK, 'utf8')) : undefined;
const data = compact([...all.values()], { seaFallback });
const text = JSON.stringify(data);
writeFileSync(OUT, text);

const names = new Set(data.roads.map((r) => r.n).filter(Boolean));
const has = (s) => [...names].some((n) => n.includes(s));
console.log(`roads ${data.roads.length}, buildings ${data.buildings.length}, water ${data.water.length}, beach ${data.beach.length}, sea ${data.sea.length}, coast ${data.coast.length}, aero ${data.aero.length}`);
console.log(`tuguLibra ${JSON.stringify(data.pois.tuguLibra)}; Mandala ${has('Mandala')}, Parakomando ${has('Parakomando')}, Ahmad Yani ${has('Ahmad Yani')}`);
console.log(`ukuran ${(text.length / 1e6).toFixed(2)} MB, gzip ${(gzipSync(text).length / 1e6).toFixed(2)} MB`);
