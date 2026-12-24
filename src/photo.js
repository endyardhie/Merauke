// Mode foto: permainan berhenti, kamera bebas mengitari kendaraan, hasilnya bisa dibagikan, dan tempat terkenal masuk album.
import { PLACES, subject, addPhoto } from './album.js';
import { writeSave } from './save.js';
import { icon } from './hud.js';

const KEY = 'merauke-album-v1', FOV = 55, LONG = 1920, rp = (n) => 'Rp ' + n.toLocaleString('id-ID');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const loadThumbs = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export function createPhoto({ renderer, scene, camera, canvas, collider, save, onClose }) {
  const el = document.getElementById('foto'), $ = (s) => el.querySelector(s), views = { cam: $('.cam'), shot: $('.shot'), album: $('.album') };
  const label = $('.label'), thumbs = loadThumbs(), logo = document.querySelector('#loading h1 img');
  let on = false, view = 'cam', direct = false, yaw = 0, pitch = 0.2, dist = 8, fov = 0, file = null, url = '', aim = null;
  const touches = new Map(); let gap = 0;

  const count = () => `${save.album.length}/${PLACES.length}`;
  const show = (v) => {
    view = v; for (const [k, e] of Object.entries(views)) e.hidden = k !== v;
    for (const e of el.querySelectorAll('.count')) e.textContent = count();
    if (v === 'album') renderAlbum();
    views[v].querySelector('[data-focus]').focus();
  };
  const renderAlbum = () => {
    const grid = $('.grid'); grid.textContent = '';
    for (const p of PLACES) {
      const li = document.createElement('li'), art = document.createElement('div'), name = document.createElement('b'), has = save.album.includes(p.id);
      if (has && String(thumbs[p.id]).startsWith('data:image/jpeg')) { const im = new Image(); im.src = thumbs[p.id]; im.alt = ''; art.append(im); } else art.innerHTML = icon(has ? 'star' : 'foto');
      const note = document.createElement('small'); note.textContent = has ? 'Sudah difoto' : 'Belum difoto';
      name.textContent = p.name; li.classList.toggle('has', has); li.append(art, name, note); grid.append(li);
    }
  };

  const place = (car) => {
    const s = Math.sin(yaw), c = Math.cos(yaw), flat = Math.cos(Math.max(0, pitch)); let d = 2.5;
    while (d < dist && !collider.resolve(car.x + s * d * flat, car.z + c * d * flat, 0.5).hit) d += 0.5; // berhenti di depan tembok
    d = Math.min(d, dist);
    camera.position.set(car.x + s * d * flat, Math.max(0.5, 1.4 + Math.sin(pitch) * d), car.z + c * d * flat);
    camera.lookAt(car.x, 1.4 + Math.max(0, -pitch) * d, car.z); // digeser ke bawah: kamera rendah, mendongak
    camera.updateMatrixWorld();
    const half = Math.atan(Math.tan(FOV * Math.PI / 360) * camera.aspect);
    aim = subject({ x: camera.position.x, z: camera.position.z, fx: -s, fz: -c, half });
  };

  const shoot = () => {
    // Gambar ulang dengan ukuran foto, lalu salin sebelum browser mengosongkan kanvas.
    const pr = renderer.getPixelRatio(), pic = document.createElement('canvas'), g = pic.getContext('2d');
    renderer.setPixelRatio(LONG / Math.max(innerWidth, innerHeight)); renderer.render(scene, camera);
    const W = pic.width = canvas.width, H = pic.height = canvas.height; g.drawImage(canvas, 0, 0);
    renderer.setPixelRatio(pr); renderer.render(scene, camera);
    const got = aim && addPhoto(save, aim.id);
    if (aim) {
      const t = document.createElement('canvas'), w = Math.min(W, H * 4 / 3), h = w * 3 / 4; t.width = 400; t.height = 300;
      t.getContext('2d').drawImage(pic, (W - w) / 2, (H - h) * 0.3, w, h, 0, 0, 400, 300); thumbs[aim.id] = t.toDataURL('image/jpeg', 0.75);
      try { localStorage.setItem(KEY, JSON.stringify(thumbs)); } catch { /* penyimpanan penuh: album tetap terisi, hanya tanpa gambar */ }
    }
    if (got) writeSave(save);
    // Tanda pengenal di bawah foto.
    const u = Math.min(W, H) / 100, shade = g.createLinearGradient(0, H - 34 * u, 0, H); shade.addColorStop(0, '#1a071600'); shade.addColorStop(1, '#1a0716cc'); g.fillStyle = shade; g.fillRect(0, H - 34 * u, W, 34 * u);
    const lw = 34 * u, lh = lw * logo.naturalHeight / logo.naturalWidth; if (logo.naturalWidth) g.drawImage(logo, 4 * u, H - lh - 4 * u, lw, lh);
    g.fillStyle = '#fff'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; const line = (text, size, up, bold = '') => { g.font = `${bold} ${size * u}px system-ui, sans-serif`; g.fillText(text, W - 4 * u, H - up * u, W - lw - 12 * u); };
    line(aim?.name ?? 'Merauke', 4.6, 12, 'bold'); line('Merauke, Papua Selatan', 3.2, 7.6); line('endyardhie.github.io/Merauke · Peta © OpenStreetMap', 2, 4);

    $('.shot b').textContent = got?.full ? 'Album lengkap!' : got ? 'Masuk album!' : aim ? aim.name : 'Foto jadi!';
    $('.shot .info').textContent = got ? `${aim.name} · +${rp(got.money)}` : aim ? 'Gambar di album diganti dengan foto ini.' : 'Arahkan kamera ke tempat terkenal supaya masuk album.';
    pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', 'Hasil foto'); $('.shot canvas').replaceWith(pic); // kanvas langsung tampil, berkasnya menyusul
    file = null; for (const b of [$('.save'), $('.share')]) b.disabled = true;
    pic.toBlob((blob) => {
      URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
      file = new File([blob], `pace-gas-${aim?.id ?? 'merauke'}.jpg`, { type: 'image/jpeg' });
      $('.share').hidden = !navigator.canShare?.({ files: [file] }); for (const b of [$('.save'), $('.share')]) b.disabled = false;
    }, 'image/jpeg', 0.9);
    show('shot'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  };

  const back = () => { // satu langkah mundur; dari kamera berarti selesai
    if (view === 'shot' || (view === 'album' && !direct)) return show('cam');
    on = false; el.hidden = true; document.body.classList.remove('foto'); touches.clear(); camera.layers.enable(1); camera.fov = fov; camera.updateProjectionMatrix(); onClose();
  };
  for (const b of el.querySelectorAll('.back')) b.addEventListener('click', back);
  $('.shutter').addEventListener('click', shoot);
  $('.open').addEventListener('click', () => show('album'));
  $('.save').addEventListener('click', () => { const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); });
  $('.share').addEventListener('click', () => navigator.share({ files: [file], text: 'Jalan-jalan keliling Merauke di Pace Gas! ' + location.origin + location.pathname }).catch((e) => { if (e.name !== 'AbortError') $('.shot .info').textContent = 'Belum bisa dibagikan. Coba tombol Simpan.'; }));

  // Geser = putar, dua jari atau roda tetikus = dekat/jauh.
  const span = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, zoom = (k) => { dist = clamp(dist * k, 3, 40); };
  canvas.addEventListener('pointerdown', (e) => { if (!on || view !== 'cam') return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) gap = span(); });
  addEventListener('pointermove', (e) => {
    const p = touches.get(e.pointerId); if (!p) return;
    if (touches.size === 1) { yaw -= (e.clientX - p.x) * 0.006; pitch = clamp(pitch + (e.clientY - p.y) * 0.004, -0.6, 1.3); }
    p.x = e.clientX; p.y = e.clientY;
    if (touches.size === 2) { const s = span(); if (s > 0 && gap > 0) zoom(gap / s); gap = s; }
  });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => touches.delete(e.pointerId));
  canvas.addEventListener('wheel', (e) => { if (on && view === 'cam') { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); } }, { passive: false });

  return {
    get on() { return on; }, back, count,
    // Ada tempat yang belum difoto di sekitar kendaraan?
    near: (car) => PLACES.some((p) => !save.album.includes(p.id) && Math.hypot(p.x - car.x, p.z - car.z) < p.range),
    open(car, album = false) {
      on = true; direct = album; fov = camera.fov; yaw = car.heading + 0.5; pitch = 0.15; dist = 8;
      camera.layers.disable(1); document.body.classList.add('foto'); el.classList.remove('flash'); el.hidden = false; show(album ? 'album' : 'cam'); this.update(car);
    },
    update(car) {
      if (view === 'shot') return;
      camera.fov = FOV; camera.updateProjectionMatrix(); place(car);
      const text = aim ? aim.name + (save.album.includes(aim.id) ? ' · sudah di album' : '') : 'Arahkan ke tempat terkenal';
      if (label.textContent !== text) { label.textContent = text; label.classList.toggle('hit', !!aim && !save.album.includes(aim.id)); }
    },
  };
}
