// Pasang sebagai aplikasi (PWA): tombol pasang, dan simpan file agar bisa dimainkan offline.
const btn = document.getElementById('install');
let prompt = null;
// Didaftarkan saat modul dimuat: Chrome bisa mengirim sinyal ini sebelum peta selesai dimuat.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; btn.hidden = false; });
addEventListener('appinstalled', () => { btn.hidden = true; });
btn.addEventListener('click', () => { prompt?.prompt(); prompt = null; btn.hidden = true; });
// iPhone/iPad tidak punya tombol pasang otomatis: tampilkan caranya.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
document.getElementById('iosInstall').hidden = !ios || !!navigator.standalone;

// Panggil setelah game selesai dimuat.
export function enableOffline(extra = []) {
  if (!('serviceWorker' in navigator)) return;
  // Sudah dipasang: simpan juga semua rekaman suara (±6 MB), sedikit demi sedikit supaya tidak mengganggu permainan.
  if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone) caches.open('pace-gas').then(async (c) => {
    for (const url of extra) if (!await c.match(url)) await c.add(url);
  }).catch((e) => console.warn('offline', e));
  // Kunjungan pertama: file dimuat sebelum service worker aktif, jadi disimpan dari sini (termasuk yang selesai belakangan).
  if (!navigator.serviceWorker.controller) caches.open('pace-gas').then((c) => {
    const seen = new Set();
    const add = (url) => { if (!url.startsWith(location.origin) || seen.has(url)) return; seen.add(url); c.add(url).catch((e) => console.warn('offline', url, e)); };
    add(new URL('./', location.href).href);
    new PerformanceObserver((l) => l.getEntries().forEach((r) => add(r.name))).observe({ type: 'resource', buffered: true });
  }).catch((e) => console.warn('offline', e));
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
}
