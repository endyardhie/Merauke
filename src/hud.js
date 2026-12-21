// Tampilan layar: spidometer, papan nama jalan, uang, misi, notifikasi, dialog.
const el = (tag, cls, parent, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };

export function createHud(root = document.getElementById('hud')) {
  const speed = el('div', 'speed', root, '<b>0</b><span>km/j</span>');
  const street = el('div', 'street', root);
  const money = el('div', 'money', root, 'Rp 0');
  const mission = el('div', 'mission', root);
  const toast = el('div', 'toast', root);
  const dialog = el('div', 'dialog', root);
  const paused = el('div', 'paused', root, '<b>Jeda</b>');
  const timers = {};
  const flash = (e, sec, key, cls = 'show') => { e.classList.add(cls); clearTimeout(timers[key]); timers[key] = setTimeout(() => e.classList.remove(cls), sec * 1000); };
  let lastKmh = -1;
  return {
    setSpeed(kmh) { const v = Math.round(Math.abs(kmh)); if (v !== lastKmh) { speed.firstChild.textContent = v; lastKmh = v; } },
    // Papan selalu tampil; saat berganti nama, membesar sebentar agar terlihat.
    showStreet(name) {
      street.textContent = name; street.classList.add('show');
      street.classList.toggle('dim', /^(dekat |Jalan tanpa|Di luar)/.test(name));
      street.classList.remove('big'); void street.offsetWidth; flash(street, 2.5, 'street', 'big');
    },
    setMoney(rp) { money.textContent = 'Rp ' + Math.round(rp).toLocaleString('id-ID'); },
    setMission(text) { mission.textContent = text || ''; mission.classList.toggle('show', !!text); },
    toast(text, sec = 3) { toast.textContent = text; flash(toast, sec, 'toast'); },
    hideToast() { toast.classList.remove('show'); },
    showDialog(speaker, text, sec = 4) { dialog.innerHTML = `<b></b><span></span>`; dialog.firstChild.textContent = speaker; dialog.lastChild.textContent = text; flash(dialog, sec, 'dialog'); },
    setPaused(on) { paused.classList.toggle('show', on); },
  };
}
