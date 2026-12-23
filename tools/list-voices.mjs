// Cetak daftar rekaman suara sebagai JSON untuk tools/make-voices.py.
import { readFileSync } from 'node:fs';
import { allClips, clipPath, pronounce } from '../src/voice-lines.js';
import { LANDMARKS } from '../src/geo.js';
const { roads } = JSON.parse(readFileSync(new URL('../data/merauke.json', import.meta.url)));
const names = [...Object.values(LANDMARKS).map((l) => l.name), 'Tugu Libra'];
console.log(JSON.stringify(allClips(roads, names).map((c) => ({ ...c, file: clipPath(c.voice, c.text), speak: pronounce(c.text) }))));
