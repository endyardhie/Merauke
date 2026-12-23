// Papan peringkat 10 besar (uang + isi garasi). Pemain ikut dengan mengisi nama; setelah itu
// uangnya dikirim otomatis tiap bertambah (paling cepat tiap 15 detik).
import { firebaseEnabled, use, release } from './firebase.js';
import { cleanName } from './chat-filter.js';
import { topTen, shouldReport } from './board.js';
import { wealth } from './shop.js';

const NAME_KEY = 'merauke-board-name';
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* diblokir */ } } };
const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

export function createLeaderboard({ save }) {
  const $ = (s) => document.querySelector(s);
  const btn = $('#boardBtn'), panel = $('#board'), list = panel.querySelector('.ranks'), mine = panel.querySelector('.mine');
  const form = panel.querySelector('form'), nameIn = form.querySelector('.name'), joinBtn = form.querySelector('button');
  const noop = { tick() {} };
  if (!firebaseEnabled) return noop;
  btn.hidden = false;

  let name = store.get(NAME_KEY), sent = wealth(save), lastAt = 0, sending = false, unsub = null;
  nameIn.value = name || store.get('merauke-chat-name');
  joinBtn.textContent = name ? 'Ganti nama' : 'Ikut';

  const note = (text) => { mine.textContent = text; };
  const showMine = () => note(name ? `Kamu ikut sebagai "${name}" · kekayaanmu ${rp(wealth(save))}` : `Kekayaanmu ${rp(wealth(save))}. Isi nama lalu tekan Ikut untuk masuk papan skor.`);
  const render = (rows) => {
    list.textContent = '';
    if (!rows.length) { const li = document.createElement('li'); li.className = 'sys'; li.textContent = 'Belum ada yang ikut. Jadilah yang pertama!'; list.append(li); }
    for (const r of rows) {
      const li = document.createElement('li'); if (r.me) li.className = 'me';
      const medal = document.createElement('i'); medal.textContent = r.rank;
      const b = document.createElement('b'); b.textContent = r.name;
      const s = document.createElement('span'); s.textContent = rp(r.score);
      li.append(medal, b, s); list.append(li); // textContent: aman dari HTML sisipan
    }
  };
  const send = async () => {
    if (sending) return;
    sending = true; lastAt = Date.now();
    const score = wealth(save);
    try {
      const { db, d, uid } = await use();
      try { await db.set(db.ref(d, `leaderboard/${uid}`), { name, score, ts: db.serverTimestamp() }); sent = score; }
      finally { release(); }
    } catch (e) { console.warn('leaderboard', e); if (!panel.hidden) note('Skor belum terkirim, dicoba lagi nanti.'); }
    sending = false;
  };

  const open = async (on) => {
    panel.hidden = !on; btn.classList.toggle('active', on);
    if (on) document.dispatchEvent(new CustomEvent('panel-open', { detail: 'board' }));
    if (!on) { if (unsub) { unsub(); unsub = null; release(); } return; }
    showMine();
    list.innerHTML = '<li class="sys">Memuat…</li>';
    try {
      const { db, d, uid } = await use();
      if (panel.hidden) { release(); return; }
      unsub = db.onValue(db.query(db.ref(d, 'leaderboard'), db.orderByChild('score'), db.limitToLast(10)), (s) => render(topTen(s.val(), uid)), () => { list.textContent = ''; note('Papan skor belum bisa dibuka.'); });
    } catch { list.textContent = ''; note('Papan skor sedang tidak bisa tersambung. Coba lagi nanti.'); }
  };
  btn.addEventListener('click', () => { btn.blur(); open(panel.hidden); });
  panel.querySelector('.close').addEventListener('click', () => open(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  document.addEventListener('panel-open', (e) => { if (e.detail !== 'board' && !panel.hidden) open(false); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = cleanName(nameIn.value);
    if (!n) { nameIn.focus(); note('Isi nama dulu, ya.'); return; }
    if (Date.now() - lastAt < 10000) { note('Tunggu sebentar, baru saja terkirim.'); return; }
    name = n; nameIn.value = n; store.set(NAME_KEY, n); joinBtn.textContent = 'Ganti nama';
    await send(); showMine();
  });

  return {
    // dipanggil tiap frame; murah: hanya mengirim bila perlu
    tick() { if (!sending && shouldReport({ joined: !!name, score: wealth(save), sent, now: Date.now(), lastAt })) send(); },
  };
}
