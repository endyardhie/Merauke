import { REDLINE } from './gearbox.js';
// Tampilan layar: spidometer, papan nama jalan, uang, kartu misi, notifikasi, dialog.
const el = (tag, cls, parent, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };
export const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const MAX_KMH = 120, ARC = 2 * Math.PI * 42 * 0.75, ARC_RPM = ARC * 34.5 / 42; // busur 270°

export function createHud(root = document.getElementById('hud')) {
  const speed = el('div', 'speed', root, '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="42"/><circle class="val" cx="50" cy="50" r="42"/><circle class="rpm" cx="50" cy="50" r="34.5"/></svg><b>0</b><span>km/j</span><i class="gear">D1</i>');
  const num = speed.querySelector('b'), arc = speed.querySelector('.val'), rpm = speed.querySelector('.rpm'), gear = speed.querySelector('.gear');
  const street = el('div', 'street', root, icon('pin') + '<span></span>');
  const money = el('div', 'money', root, icon('coin') + '<b>Rp 0</b>');
  const mission = el('div', 'mission', root, '<i class="tile"></i><div><b></b><span></span><div class="progress"><i></i></div></div>');
  const toast = el('div', 'toast', root, '<i class="tile"></i><span></span>');
  const dialog = el('div', 'dialog', root, '<i class="tile"></i><div><b></b><span></span></div>');
  toast.setAttribute('role', 'status');
  const timers = {};
  const flash = (e, sec, key, cls = 'show') => { e.classList.add(cls); clearTimeout(timers[key]); timers[key] = setTimeout(() => e.classList.remove(cls), sec * 1000); };
  const setTile = (box, name) => { const t = box.firstChild; if (t.dataset.icon !== name) { t.dataset.icon = name; t.innerHTML = icon(name); } };
  // Di HP tidak ada tombol E: sebut tombol layarnya.
  const keys = (text) => (document.body.classList.contains('touch') ? text.replace(/Tekan E\b/, 'Tekan Ambil') : text);
  let lastKmh = -1, lastRpm = -1;
  return {
    setSpeed(kmh, box) {
      const k = Math.round(box.rpm / REDLINE * 100); // busur dalam = putaran mesin
      if (k !== lastRpm) { lastRpm = k; rpm.style.strokeDasharray = `${k / 100 * ARC_RPM} 999`; }
      if (gear.textContent !== box.label) gear.textContent = box.label;
      const v = Math.round(Math.abs(kmh)); if (v === lastKmh) return;
      num.textContent = lastKmh = v; arc.style.strokeDasharray = `${Math.min(1, v / MAX_KMH) * ARC} 999`;
    },
    // Papan selalu tampil; saat berganti nama, membesar sebentar agar terlihat.
    showStreet(name) {
      street.lastChild.textContent = name; street.classList.add('show');
      street.classList.toggle('dim', /^(dekat |Jalan tanpa|Di luar)/.test(name));
      street.classList.remove('big'); void street.offsetWidth; flash(street, 2.5, 'street', 'big');
    },
    setMoney(rp) { money.lastChild.textContent = 'Rp ' + Math.round(rp).toLocaleString('id-ID'); },
    // m: { icon, title, sub, progress 0..1 } atau null
    setMission(m) {
      mission.classList.toggle('show', !!m); if (!m) return;
      setTile(mission, m.icon);
      const [title, sub, bar] = mission.lastChild.children;
      title.textContent = m.title; sub.textContent = m.sub; bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, m.progress)) * 100) + '%';
    },
    toast(text, sec = 3, name = 'info') { setTile(toast, name); toast.lastChild.textContent = keys(text); flash(toast, sec, 'toast'); },
    hideToast() { toast.classList.remove('show'); },
    showDialog(speaker, text, sec = 4, name = 'person') { setTile(dialog, name); const [who, what] = dialog.lastChild.children; who.textContent = speaker; what.textContent = text; flash(dialog, sec, 'dialog'); },
  };
}
