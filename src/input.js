// Keyboard (dan nanti tombol sentuh) → status kendali + aksi.
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'handbrake',
};
const ACTIONS = { KeyH: 'horn', KeyE: 'interact', KeyM: 'map', KeyT: 'time', KeyG: 'weather', KeyB: 'garage', KeyF: 'photo', KeyC: 'camera', KeyR: 'reset', KeyP: 'pause', Escape: 'pause' };

export function createInput(root = window) {
  const held = new Set(), listeners = {};
  const state = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  const emit = (a, ...args) => (listeners[a] || []).forEach((cb) => cb(...args));
  const api = { paused: false };
  const press = (name, down) => {
    if (api.paused && name !== 'pause') return;
    if (['up', 'down', 'left', 'right', 'handbrake'].includes(name)) { down ? held.add(name) : held.delete(name); return; }
    if (name === 'horn') emit('horn', down);
    else if (down) emit(name);
  };
  root.addEventListener('keydown', (e) => {
    const n = KEYS[e.code] || ACTIONS[e.code];
    const tag = e.target?.tagName;
    if (!n || ((tag === 'INPUT' && e.target.type !== 'range') || tag === 'TEXTAREA')) return; // sedang mengetik (chat): semua huruf untuk teks
    if (tag === 'INPUT' && e.code !== 'Escape' && e.code !== 'KeyP') return; // slider volume tetap bisa digeser
    e.preventDefault();
    if (e.repeat && !KEYS[e.code]) return;
    press(n, true);
  });
  root.addEventListener('keyup', (e) => { const n = KEYS[e.code] || ACTIONS[e.code]; if (n) press(n, false); });
  const releaseAll = () => { held.clear(); emit('horn', false); };
  root.addEventListener('blur', releaseAll);
  return Object.assign(api, {
    state,
    press,
    releaseAll,
    on(action, cb) { (listeners[action] ||= []).push(cb); },
    update(dt) {
      state.throttle = held.has('up') ? 1 : 0;
      state.brake = held.has('down') ? 1 : 0;
      state.handbrake = held.has('handbrake');
      const target = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0);
      const rate = dt / 0.15;
      state.steer += Math.max(-rate, Math.min(rate, target - state.steer));
    },
  });
}
