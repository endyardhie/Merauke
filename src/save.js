// Simpan progres di localStorage; data rusak atau storage terblokir → nilai awal.
import { WEATHERS } from './weather.js';
import { tidyGarage } from './shop.js';
import { tidyAlbum } from './album.js';

const KEY = 'merauke-save-v1';
const DEF = { money: 0, delivered: 0, starsSum: 0, time: 'pagi', muted: false, volume: 0.8, nokens: [], nokenRuns: 0, weather: 'otomatis', owned: [], vehicle: 'pikap', paint: 'perak', wheel: 'standar', album: [] };
const VALID = {
  money: (v) => Number.isFinite(v) && v >= 0, delivered: (v) => Number.isInteger(v) && v >= 0,
  starsSum: (v) => Number.isFinite(v) && v >= 0, time: (v) => ['pagi', 'senja', 'malam'].includes(v),
  muted: (v) => typeof v === 'boolean', volume: (v) => Number.isFinite(v) && v >= 0 && v <= 1,
  nokens: (v) => Array.isArray(v) && v.every((i) => Number.isInteger(i) && i >= 0), nokenRuns: (v) => Number.isInteger(v) && v >= 0, weather: (v) => WEATHERS.includes(v),
  owned: Array.isArray, vehicle: () => true, paint: () => true, wheel: () => true, // diperiksa tidyGarage
  album: Array.isArray,
};

// Membaca globalThis.localStorage pun bisa melempar SecurityError (cookie diblokir), jadi di dalam try.
export function loadSave(storage) {
  let raw = {};
  try { storage ??= globalThis.localStorage; raw = JSON.parse(storage.getItem(KEY)) || {}; } catch { raw = {}; }
  const out = { ...DEF };
  for (const k of Object.keys(DEF)) if (raw && VALID[k](raw[k])) out[k] = raw[k];
  out.nokens = [...out.nokens]; // jangan berbagi array bawaan
  tidyGarage(out); out.album = tidyAlbum(out.album);
  return out;
}

export function writeSave(state, storage) {
  try { storage ??= globalThis.localStorage; storage.setItem(KEY, JSON.stringify(state)); } catch { /* storage penuh/terblokir: abaikan */ }
}
