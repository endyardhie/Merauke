// Simpan progres di localStorage; data rusak atau storage terblokir → nilai awal.
const KEY = 'merauke-save-v1';
const DEF = { money: 0, delivered: 0, starsSum: 0, time: 'pagi', muted: false, volume: 0.8 };
const VALID = {
  money: (v) => Number.isFinite(v) && v >= 0, delivered: (v) => Number.isInteger(v) && v >= 0,
  starsSum: (v) => Number.isFinite(v) && v >= 0, time: (v) => ['pagi', 'senja', 'malam'].includes(v),
  muted: (v) => typeof v === 'boolean', volume: (v) => Number.isFinite(v) && v >= 0 && v <= 1,
};

export function loadSave(storage = globalThis.localStorage) {
  let raw = {};
  try { raw = JSON.parse(storage.getItem(KEY)) || {}; } catch { raw = {}; }
  const out = { ...DEF };
  for (const k of Object.keys(DEF)) if (raw && VALID[k](raw[k])) out[k] = raw[k];
  return out;
}

export function writeSave(state, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* storage penuh/terblokir: abaikan */ }
}
