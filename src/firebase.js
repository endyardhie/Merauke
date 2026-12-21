// Firebase dimuat sekali saat pertama dibutuhkan (chat / papan skor) dan dipakai bersama.
// Koneksi hidup hanya selama ada yang memakai (use/release) — kuota gratis: 100 koneksi bersamaan.
import { FIREBASE_CONFIG } from './chat-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
let ready = null, users = 0;

export const firebaseEnabled = !!FIREBASE_CONFIG;

// → { db (modul database), d (instance), uid }
export function getFirebase() {
  ready ??= (async () => {
    const [app, auth, db] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-database.js'].map((f) => import(SDK + f)));
    const a = app.initializeApp(FIREBASE_CONFIG);
    const uid = (await auth.signInAnonymously(auth.getAuth(a))).user.uid;
    const fb = { db, d: db.getDatabase(a), uid };
    if (!users) db.goOffline(fb.d);
    return fb;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
export async function use() { users++; const fb = await getFirebase(); if (users > 0) fb.db.goOnline(fb.d); return fb; }
export async function release() { users = Math.max(0, users - 1); const fb = await ready; if (fb && !users) fb.db.goOffline(fb.d); }
