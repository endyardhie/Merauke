// Misi santai (opsional): antar penumpang atau paket antar landmark dan jalan bernama.
import * as THREE from 'three';
import { LANDMARKS } from './geo.js';
import { reward } from './reward.js';
import { writeSave } from './save.js';
import { segDist } from './geometry.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const GREET = { pagi: 'Selamat pagi', senja: 'Selamat sore', malam: 'Selamat malam' };
const SHIRTS = [0x1e88e5, 0xe53935, 0x43a047, 0xfdd835, 0x8e24aa, 0xfb8c00, 0x00897b];

// Sosok manusia polos: badan + kepala bulat tanpa wajah.
// Geometri & material dipakai bersama semua sosok, jadi sosok yang dibuang tidak perlu dispose.
let P = null;
const parts = () => P ||= {
  skin: new THREE.MeshLambertMaterial({ color: 0x6b4630 }), pants: new THREE.MeshLambertMaterial({ color: 0x37474f }),
  shirts: new Map(), body: new THREE.CylinderGeometry(0.28, 0.32, 1.0, 10),
  legs: new THREE.CylinderGeometry(0.26, 0.24, 0.6, 10), head: new THREE.SphereGeometry(0.24, 14, 10),
};
export function personMesh(color = pick(SHIRTS)) {
  const g = new THREE.Group(), p = parts();
  if (!p.shirts.has(color)) p.shirts.set(color, new THREE.MeshLambertMaterial({ color }));
  const body = new THREE.Mesh(p.body, p.shirts.get(color));
  body.position.y = 1.05;
  const legs = new THREE.Mesh(p.legs, p.pants);
  legs.position.y = 0.3;
  const head = new THREE.Mesh(p.head, p.skin);
  head.position.y = 1.8;
  for (const m of [body, legs, head]) { m.castShadow = true; g.add(m); }
  return g;
}

function packageMesh() {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xb98a55 }));
  b.position.y = 0.35; b.castShadow = true;
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.15), new THREE.MeshLambertMaterial({ color: 0xe8d3a8 }));
  tape.position.y = 0.35;
  const g = new THREE.Group(); g.add(b, tape); return g;
}

function pillar(color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 20, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.y = 20; return m;
}

const routeLength = (r) => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);
const fmtKm = (m) => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m');

export function createMissions({ scene, net, hud, audio, save, data, getTime }) {
  // Titik penting: landmark + beberapa titik acak di jalan bernama.
  const named = data.roads.filter((r) => r.n && r.p.length >= 4 && !/^Gang/.test(r.n));
  const places = [
    { ...LANDMARKS.masjid }, { ...LANDMARKS.mopah }, { ...LANDMARKS.lampuSatu },
    ...(data.pois.tuguLibra ? [{ x: data.pois.tuguLibra[0], z: data.pois.tuguLibra[1], name: 'Tugu Libra' }] : []),
  ];
  for (let i = 0; i < 6 && named.length; i++) {
    const r = pick(named), k = 2 * Math.floor(Math.random() * (r.p.length / 2));
    places.push({ x: r.p[k], z: r.p[k + 1], name: r.n.replace(/^Jalan /, 'Jl. ') });
  }
  // Tempel ke tepi jalan terdekat.
  for (const p of places) {
    const n = net.nearest(p.x, p.z, 400, (r) => r.t !== 'track') || net.nearest(p.x, p.z, 3000);
    if (!n) continue;
    const off = n.road.w / 2 + 2.5, fx = -Math.sin(n.heading), fz = -Math.cos(n.heading);
    p.x = n.px - fz * off; p.z = n.pz + fx * off; // sisi kiri jalan
  }

  const spots = places.slice(0, 8).map((p, i) => {
    const kind = i % 3 === 2 ? 'paket' : 'penumpang';
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
    const pil = pillar(0xffb300); g.add(pil);
    const fig = kind === 'paket' ? packageMesh() : personMesh(); g.add(fig);
    scene.add(g);
    return { ...p, kind, g, fig, cooldown: 0 };
  });
  const target = new THREE.Group(); target.add(pillar(0xff5722)); target.visible = false; scene.add(target);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2, 3), new THREE.MeshLambertMaterial({ color: 0x1e88e5, emissive: 0x0d47a1, emissiveIntensity: 0.6 }));
  arrow.geometry.rotateX(-Math.PI / 2); arrow.scale.y = 0.35; arrow.visible = false; scene.add(arrow);

  const markerList = [], pickupMarks = spots.map((s) => ({ x: s.x, z: s.z, kind: 'pickup' })), targetMark = { x: 0, z: 0, kind: 'target' };
  const refreshMarkers = () => {
    markerList.length = 0;
    if (active) { targetMark.x = active.to.x; targetMark.z = active.to.z; markerList.push(targetMark); return; }
    spots.forEach((s, i) => { if (s.cooldown <= 0) markerList.push(pickupMarks[i]); });
  };
  let active = null, offer = null, rerouteCooldown = 0, offerTimer = 0, cancelArmed = 0, rerouteTimer = 0, pitch = 1;

  const speak = (text) => { hud.showDialog('Penumpang', text, 5); audio.say(text, pitch); };
  const finish = (car) => {
    const r = reward(active.dist, active.t, active.hits);
    save.money += r.money; save.delivered += 1; save.starsSum += r.stars;
    writeSave(save);
    hud.setMoney(save.money);
    const stars = '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars);
    if (active.kind === 'penumpang') {
      audio.bell();
      speak(r.stars >= 5 ? 'Terima kasih banyak, Pace! Nyetirnya enak sekali.' : r.stars >= 3 ? 'Terima kasih, sudah sampai. Hati-hati di jalan, ya.' : 'Aduh, tadi banyak tabrak-tabrak... Tapi terima kasih sudah antar.');
      const p = personMesh(); p.position.set(car.x + 3, 0, car.z); scene.add(p); setTimeout(() => scene.remove(p), 8000);
    } else audio.chime();
    hud.toast(`${active.kind === 'paket' ? 'Paket diterima' : 'Sampai tujuan'}! +Rp ${r.money.toLocaleString('id-ID')}  ${stars}`, 4);
    active.from.cooldown = 20; active.from.fig.visible = false;
    active = null; target.visible = false; arrow.visible = false;
    hud.setMission(null);
  };

  return {
    get active() { return active; },
    get route() { return active?.route || null; },
    // Diisi ulang di update(); array yang sama dipakai tiap frame.
    markers() { return markerList; },
    interact(car) {
      if (active) {
        if (cancelArmed > 0) { active.from.cooldown = 5; active.from.fig.visible = false; active = null; target.visible = false; arrow.visible = false; hud.setMission(null); hud.toast('Misi dibatalkan', 2); cancelArmed = 0; }
        else { cancelArmed = 3; hud.toast('Batalkan misi? Tekan E lagi', 3); }
        return;
      }
      if (!offer) return;
      const route = net.route(car.x, car.z, offer.to.x, offer.to.z);
      active = { kind: offer.spot.kind, from: offer.spot, to: offer.to, route, dist: Math.max(routeLength(route), Math.hypot(car.x - offer.to.x, car.z - offer.to.z)), t: 0, hits: 0, near: false };
      offer.spot.fig.visible = false; offer = null; hud.hideToast();
      target.position.set(active.to.x, 0, active.to.z); target.visible = true; arrow.visible = true;
      pitch = 0.85 + Math.random() * 0.35;
      if (active.kind === 'penumpang') {
        const g = GREET[getTime()] || 'Halo';
        speak(pick([`${g}, Pace Sopir. Tolong antar saya ke ${active.to.name}, ya.`, `${g}! Saya mau ke ${active.to.name}. Santai saja, tidak usah buru-buru.`, `Permisi, Pace, bisa antar ke ${active.to.name}? Terima kasih.`]));
      } else { audio.chime(); hud.toast(`Paket dimuat. Antar ke ${active.to.name}`, 3); }
    },
    update(dt, car, hit) {
      cancelArmed = Math.max(0, cancelArmed - dt);
      rerouteCooldown -= dt;
      refreshMarkers();
      for (const s of spots) {
        if (s.cooldown > 0 && (s.cooldown -= dt) <= 0) s.fig.visible = true;
        s.g.visible = !active && s.cooldown <= 0;
        s.fig.rotation.y += dt * 0.5;
      }
      if (!active) {
        offer = null;
        for (const s of spots) {
          if (s.cooldown > 0 || Math.hypot(car.x - s.x, car.z - s.z) > 12) { s.lastOffer = null; continue; } // tujuan baru tiap kunjungan
          if (Math.abs(car.speed) < 3) {
            const options = places.filter((p) => p !== s && Math.hypot(p.x - s.x, p.z - s.z) >= 1000);
            if (!options.length) break;
            if (!offer) offer = { spot: s, to: s.lastOffer && options.includes(s.lastOffer) ? s.lastOffer : (s.lastOffer = pick(options)) };
            if ((offerTimer -= dt) <= 0) { offerTimer = 1; hud.toast(`Antar ${s.kind} ke ${offer.to.name}? Tekan E`, 1.2); }
          }
          break;
        }
        return;
      }
      active.t += dt;
      if (hit) active.hits++;
      const d = Math.hypot(car.x - active.to.x, car.z - active.to.z);
      if ((rerouteTimer -= dt) <= 0) {
        rerouteTimer = 1;
        const r = active.route; let off = Infinity;
        for (let i = 1; i < r.length; i++) off = Math.min(off, segDist(car.x, car.z, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]));
        if (off > 40 && rerouteCooldown <= 0) { rerouteCooldown = 4; active.route = net.route(car.x, car.z, active.to.x, active.to.z); }
        hud.setMission(`${active.kind === 'paket' ? 'Antar paket' : 'Antar penumpang'} ke ${active.to.name} — ${fmtKm(d)}`);
      }
      if (!active.near && d < 200 && active.kind === 'penumpang') { active.near = true; speak(pick([`Sudah dekat, ya. ${active.to.name} di depan.`, `Nah, itu ${active.to.name} sudah kelihatan.`])); }
      // Panah: ke titik rute ±30 m di depan mobil.
      let ax = active.to.x, az = active.to.z; const r = active.route;
      let bi = 0, bd = Infinity;
      for (let i = 0; i < r.length; i++) { const dd = Math.hypot(r[i][0] - car.x, r[i][1] - car.z); if (dd < bd) { bd = dd; bi = i; } }
      for (let i = bi; i < r.length; i++) if (Math.hypot(r[i][0] - car.x, r[i][1] - car.z) > 30) { [ax, az] = r[i]; break; }
      arrow.position.set(car.x, 3.4 + Math.sin(active.t * 4) * 0.15, car.z);
      arrow.rotation.y = Math.atan2(-(ax - car.x), -(az - car.z));
      if (d < 15 && Math.abs(car.speed) < 3) finish(car);
    },
  };
}
