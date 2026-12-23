// Garasi: ruang pamer dengan kendaraan pemain di tengah. Barang yang disentuh langsung tampak di kendaraan; yang belum dimiliki dibeli lewat tombol di bawah.
import * as THREE from 'three';
import { SHOP, item, owns, take } from './shop.js';
import { writeSave } from './save.js';
import { canvasTex } from './landmark-kit.js';
import { icon } from './hud.js';

const TABS = { vehicle: 'Kendaraan', paint: 'Cat', wheel: 'Velg' }, FOV = 32, rp = (n) => 'Rp ' + n.toLocaleString('id-ID'), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const wheelArt = ({ spokes, fat, color, lip }) => `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#0c0c0d"/><circle r="33" fill="#26272a" stroke="${hex(lip)}" stroke-width="4"/>${Array.from({ length: spokes }, (_, i) => `<path d="M0 0V-32" stroke="${hex(color)}" stroke-width="${Math.max(4, fat * 48)}" transform="rotate(${i * 360 / spokes})"/>`).join('')}<circle r="8" fill="${hex(color)}" stroke="#0006"/></svg>`;
const ART = { vehicle: (i) => icon(i.id), paint: (i) => `<i style="background:${hex(i.color)}"></i>`, wheel: wheelArt };

export function createGarage({ scene, sun, camera, canvas, carMesh, save, tod, onClose }) {
  const el = document.getElementById('garage'), $ = (s) => el.querySelector(s), tabs = $('.tabs'), list = $('.items'), buy = $('.cta'), note = $('.note');
  const u = carMesh.userData, floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: canvasTex(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#8d8494'); r.addColorStop(0.35, '#5d5466'); r.addColorStop(1, '#2a243000'); g.clearRect(0, 0, 256, 256); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  }) }));
  floor.visible = false; scene.add(floor);
  const wall = new THREE.Color(0x2a2430), look = {};
  let on = false, tab = 'vehicle', hidden = [], was = null, angle = 0, drag = null;

  const render = () => {
    const sel = item(tab, look[tab]), lack = sel.price - save.money;
    $('.cash').textContent = rp(save.money);
    for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.tab === tab);
    list.innerHTML = SHOP[tab].map((i) => `<button type="button" data-id="${i.id}" aria-pressed="${i.id === look[tab]}"><span class="art">${ART[tab](i)}</span><b>${i.name}</b>${i.info ? `<small>${i.info}</small>` : ''}<em>${save[tab] === i.id ? 'Dipakai' : owns(save, tab, i.id) ? 'Milikmu' : rp(i.price)}</em></button>`).join('');
    const mine = owns(save, tab, sel.id);
    buy.disabled = mine || lack > 0; buy.textContent = mine ? 'Sedang dipakai' : `Beli ${rp(sel.price)}`;
    note.textContent = mine || lack <= 0 ? 'Geser kendaraan untuk memutarnya.' : `Uangmu kurang ${rp(lack)}. Antar penumpang atau paket untuk menambah uang.`;
  };
  const apply = () => { take(save, tab, look[tab]); writeSave(save); render(); };
  tabs.innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" role="tab" data-tab="${k}">${v}</button>`).join('');
  const wear = () => { look.vehicle = save.vehicle; look.paint = save.paint; look.wheel = save.wheel; };
  tabs.addEventListener('click', (e) => { const k = e.target.dataset.tab; if (!k) return; tab = k; wear(); u.dress(look); list.scrollTop = 0; render(); });
  list.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.id; if (!id) return;
    look[tab] = id; u.dress(look);
    owns(save, tab, id) ? apply() : render(); // milik sendiri: langsung dipakai
    list.querySelector(`[data-id="${id}"]`).focus({ preventScroll: true });
  });
  buy.addEventListener('click', apply);
  canvas.addEventListener('pointerdown', (e) => { if (on) drag = e.clientX; });
  addEventListener('pointermove', (e) => { if (drag !== null) { angle -= (e.clientX - drag) * 0.01; drag = e.clientX; } });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { drag = null; });

  const close = () => {
    if (!on) return;
    on = false; el.hidden = true; document.body.classList.remove('garage'); drag = null;
    wear(); u.dress(look);
    for (const o of hidden) o.visible = true;
    floor.visible = false; scene.background = null; camera.clearViewOffset(); camera.fov = was.fov; tod.set(was.time, true);
    onClose(was.vehicle !== save.vehicle);
  };
  $('.close').addEventListener('click', close);
  return {
    get on() { return on; }, close,
    open(car) {
      on = true; was = { time: tod.current, fov: camera.fov, vehicle: save.vehicle }; tab = 'vehicle'; angle = car.heading - 0.65; wear();
      // Kota disembunyikan dan cahaya dibuat pagi supaya warna cat terlihat apa adanya.
      hidden = scene.children.filter((o) => o.visible && !o.isLight && o !== carMesh); for (const o of hidden) o.visible = false;
      tod.setRain(0); tod.set('pagi', true); scene.environmentIntensity = 0.9; sun.intensity *= 0.55; scene.background = wall; floor.visible = true;
      carMesh.position.x = car.x; carMesh.position.z = car.z; carMesh.rotation.y = car.heading; // bisa baru saja dipindah tombol Reset
      u.body.rotation.set(0, 0, 0); u.brakeMat.emissiveIntensity = u.plateMat.emissiveIntensity = 0; for (const p of u.frontPivots) p.rotation.y = 0;
      document.body.classList.add('garage'); el.hidden = false; render(); $('.close').focus();
    },
    // Kamera mengitari kendaraan di bagian layar yang tidak tertutup lembar.
    update(dt, car) {
      if (drag === null) angle += dt * 0.18;
      const w = innerWidth, h = innerHeight, r = el.getBoundingClientRect(), tall = r.width > w * 0.7, vw = tall ? w : r.left, vh = tall ? r.top : h, [len, high] = u.size;
      const t = Math.tan(FOV * Math.PI / 360), d = Math.max(len * 0.6 / (t * vw / h), high * 0.85 / (t * vh / h)) + len * 0.3, y = carMesh.position.y;
      floor.position.set(car.x, y, car.z);
      camera.fov = FOV; camera.aspect = w / h; camera.position.set(car.x - Math.sin(angle) * d, y + high * 0.5 + d * 0.16, car.z - Math.cos(angle) * d); camera.lookAt(car.x, y + high * 0.45, car.z);
      camera.setViewOffset(w, h, tall ? 0 : (w - vw) / 2, tall ? (h - vh) / 2 : 0, w, h);
      tod.update(dt, car.x, car.z);
    },
  };
}
