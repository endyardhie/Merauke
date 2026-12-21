// Saringan chat (tanpa three/Firebase, bisa dites): kata kasar disensor, link diganti, panjang dibatasi.
// shortcut: daftar kata kasar pendek & berbasis kata utuh; tambah kata di sini bila ada yang lolos.
const RUDE = ['anjing', 'anjir', 'anjrit', 'babi', 'bangsat', 'bajingan', 'kontol', 'memek', 'ngentot', 'entot', 'jancok', 'jancuk', 'cok', 'goblok', 'goblog', 'tolol', 'bego', 'kampret', 'tai', 'taik', 'asu', 'pepek', 'pantek', 'puki', 'pukimak', 'lonte', 'perek', 'monyet', 'fuck', 'shit', 'bitch', 'asshole', 'dick', 'pussy'];
const RUDE_RE = new RegExp(`\\b(${RUDE.join('|')})\\b`, 'gi');
const LINK_RE = /\b(?:https?:\/\/|www\.)\S+|\b\S+\.(?:com|net|org|id|io|xyz|ly|me|co)(?:\/\S*)?\b/gi;

export function cleanMessage(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().replace(LINK_RE, '[link]').replace(RUDE_RE, (w) => '*'.repeat(w.length)).slice(0, 200);
}
export function cleanName(name) {
  return String(name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().replace(RUDE_RE, (w) => '*'.repeat(w.length)).slice(0, 20);
}
