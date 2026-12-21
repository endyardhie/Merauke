// Kotak chat antar pengunjung (Firebase Realtime Database + login anonim).
// Firebase baru dimuat saat chat dibuka; saat ditutup koneksi dilepas (kuota gratis: 100 koneksi bersamaan).
import { FIREBASE_CONFIG } from './chat-config.js';
import { cleanMessage, cleanName } from './chat-filter.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const NAME_KEY = 'merauke-chat-name';
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* diblokir */ } } };

export function createChat() {
  const $ = (s) => document.querySelector(s);
  const btn = $('#chatBtn'), panel = $('#chat'), list = panel.querySelector('.msgs'), form = panel.querySelector('form');
  const nameIn = form.querySelector('.name'), textIn = form.querySelector('.text'), sendBtn = form.querySelector('button'), dot = btn.querySelector('.dot');
  if (!FIREBASE_CONFIG) return;
  btn.hidden = false; document.body.classList.add('chat-on');
  nameIn.value = store.get(NAME_KEY);

  let fb = null, uid = null, connecting = null, lastSend = 0;
  const status = (text) => { const p = document.createElement('div'); p.className = 'sys'; p.textContent = text; list.append(p); list.scrollTop = list.scrollHeight; };
  const render = (m) => {
    if (!m || typeof m.text !== 'string') return;
    const row = document.createElement('div'); if (m.uid === uid) row.className = 'me';
    const who = document.createElement('b'); who.textContent = cleanName(m.name) || 'Tamu';
    const time = document.createElement('time'); time.textContent = new Date(m.ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    row.append(who, ' ', cleanMessage(m.text), ' ', time); // textContent saja: aman dari HTML sisipan
    list.append(row);
    while (list.children.length > 60) list.firstChild.remove();
    list.scrollTop = list.scrollHeight;
    if (panel.hidden) dot.hidden = false;
  };

  const connect = async () => {
    if (fb) { fb.db.goOnline(fb.d); return; }
    status('Menghubungkan…');
    const [app, auth, db] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-database.js'].map((f) => import(SDK + f)));
    const a = app.initializeApp(FIREBASE_CONFIG), au = auth.getAuth(a);
    uid = (await auth.signInAnonymously(au)).user.uid;
    const d = db.getDatabase(a);
    fb = { db, d };
    list.textContent = '';
    db.onChildAdded(db.query(db.ref(d, 'chat/messages'), db.orderByChild('ts'), db.limitToLast(50)), (s) => render(s.val()));
  };
  const open = (on) => {
    panel.hidden = !on; btn.classList.toggle('active', on);
    if (!on) { fb?.db.goOffline(fb.d); return; }
    dot.hidden = true;
    (nameIn.value ? textIn : nameIn).focus();
    connecting ??= connect().catch((e) => { connecting = null; console.warn('chat', e); status('Chat sedang tidak bisa tersambung. Coba lagi nanti.'); });
    if (fb) fb.db.goOnline(fb.d);
  };
  btn.addEventListener('click', () => { btn.blur(); open(panel.hidden); });
  panel.querySelector('.close').addEventListener('click', () => open(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = cleanName(nameIn.value), text = cleanMessage(textIn.value);
    if (!name) { nameIn.focus(); status('Isi nama panggilan dulu, ya.'); return; }
    if (!text || !fb) return;
    if (Date.now() - lastSend < 3000) { status('Pelan-pelan, tunggu 3 detik sebelum kirim lagi.'); return; }
    store.set(NAME_KEY, name); nameIn.value = name;
    const { db, d } = fb, id = db.push(db.ref(d, 'chat/messages')).key, ts = db.serverTimestamp();
    sendBtn.disabled = true; lastSend = Date.now();
    try {
      // pesan + catatan waktu kirim ditulis bersamaan; aturan database menolak bila < 3 detik dari pesan sebelumnya
      await db.update(db.ref(d), { [`chat/messages/${id}`]: { uid, name, text, ts }, [`chat/last/${uid}`]: ts });
      textIn.value = '';
    } catch { status('Pesan gagal terkirim. Tunggu sebentar lalu coba lagi.'); }
    sendBtn.disabled = false; textIn.focus();
  });
}
