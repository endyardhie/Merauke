// Misi santai (opsional): antar penumpang atau paket antar landmark dan jalan bernama.
import * as THREE from 'three';
import { LANDMARKS } from './geo.js';
import { reward, nokenDeadline, nokenReward } from './reward.js';
import { writeSave } from './save.js';
import { item } from './shop.js';
import { segDist } from './geometry.js';
import { personMesh } from './parts.js';
import { LINES, GREET, THANKS, BUYER, askLine, nearLine, spokenPlace, destinationRoads } from './voice-lines.js';
export { personMesh };

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Sosok manusia polos: badan + kepala bulat tanpa wajah.
function packageMesh(color = 0xb98a55, tapeColor = 0xe8d3a8) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), new THREE.MeshLambertMaterial({ color }));
  b.position.y = 0.35; b.castShadow = true;
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.15), new THREE.MeshLambertMaterial({ color: tapeColor }));
  tape.position.y = 0.35;
  const g = new THREE.Group(); g.add(b, tape); return g;
}

function pillar(color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 40, 20, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.y = 20; m.layers.set(1); return m; // lapisan 1 = penunjuk, tidak ikut terfoto
}

const routeLength = (r) => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmtKm = (m) => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m');

export function createMissions({ scene, net, hud, audio, save, data, getTime }) {
  // Titik penting: landmark + beberapa titik acak di jalan bernama.
  const named = destinationRoads(data.roads);
  const places = [
    ...Object.values(LANDMARKS).map((l) => ({ ...l })),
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
    if (p.name === LANDMARKS.noken.name) { const dx = p.x - n.px, dz = p.z - n.pz, L = Math.hypot(dx, dz) || 1; p.x = n.px + dx / L * off; p.z = n.pz + dz / L * off; continue; } // di pelataran toko
    p.x = n.px - fz * off; p.z = n.pz + fx * off; // sisi kiri jalan
  }

  const spots = places.slice(0, 14).map((p, i) => {
    const kind = p.name === LANDMARKS.noken.name ? 'noken' : i % 3 === 2 ? 'paket' : 'penumpang';
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.visible = false; // tampil setelah permainan dimulai
    const pil = pillar(kind === 'noken' ? 0xf2287a : 0xffb300); g.add(pil);
    const fig = kind === 'noken' ? packageMesh(0xf2287a, 0xffffff) : kind === 'paket' ? packageMesh() : personMesh(); g.add(fig);
    scene.add(g);
    return { ...p, kind, g, fig, cooldown: 0 };
  });
  // Mini game Antar Paket NOKEN.ID: tujuan = rumah pembeli di jalan bernama 600–2500 m dari toko.
  const buyerFor = (s) => {
    for (let k = 0; k < 40; k++) {
      const r = pick(named), j = 2 * Math.floor(Math.random() * (r.p.length / 2)), n = net.nearest(r.p[j], r.p[j + 1], 50, (q) => q.t !== 'track');
      if (!n) continue;
      const d = Math.hypot(n.px - s.x, n.pz - s.z);
      if (d < 600 || d > 2500) continue;
      const off = n.road.w / 2 + 2.5, fx = -Math.sin(n.heading), fz = -Math.cos(n.heading);
      return { x: n.px - fz * off, z: n.pz + fx * off, name: 'pembeli di ' + r.n.replace(/^Jalan /, 'Jl. ') };
    }
    return null;
  };
  const target = new THREE.Group(); target.add(pillar(0xff5722)); target.visible = false; scene.add(target);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2, 3), new THREE.MeshLambertMaterial({ color: 0x1e88e5, emissive: 0x0d47a1, emissiveIntensity: 0.6 }));
  arrow.geometry.rotateX(-Math.PI / 2); arrow.scale.y = 0.35; arrow.visible = false; arrow.layers.set(1); scene.add(arrow);

  const markerList = [], pickupMarks = spots.map((s) => ({ x: s.x, z: s.z, kind: 'pickup' })), targetMark = { x: 0, z: 0, kind: 'target' };
  const refreshMarkers = () => {
    markerList.length = 0;
    if (active) { targetMark.x = active.to.x; targetMark.z = active.to.z; markerList.push(targetMark); return; }
    spots.forEach((s, i) => { if (s.cooldown <= 0) markerList.push(pickupMarks[i]); });
  };
  let active = null, offer = null, rerouteCooldown = 0, offerTimer = 0, cancelArmed = 0, rerouteTimer = 0, voice = 'pria';

  const speak = (...lines) => { hud.showDialog('Penumpang', lines.join(' '), 5); audio.say(lines, { voice }); };
  const finish = (car) => {
    const noken = active.kind === 'noken', left = noken ? active.deadline - active.t : 0;
    const r = noken ? nokenReward(active.dist, left, active.integrity) : reward(active.dist, active.t, active.hits);
    r.money = Math.round(r.money * active.pay / 500) * 500; // truk: muatan besar, upah lebih tinggi
    save.money += r.money; save.delivered += 1; save.starsSum += r.stars; if (noken) save.nokenRuns += 1;
    writeSave(save);
    hud.setMoney(save.money);
    const stars = '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars);
    if (active.kind === 'penumpang') {
      audio.bell();
      speak(THANKS[r.stars >= 5 ? 2 : r.stars >= 3 ? 1 : 0]);
      const p = personMesh(); p.position.set(car.x + 3, 0, car.z); scene.add(p); setTimeout(() => scene.remove(p), 8000);
    } else if (noken) {
      audio.bell();
      const line = BUYER[r.stars >= 4 ? 2 : r.stars >= 2 ? 1 : 0];;
      hud.showDialog('Pembeli', line, 5); audio.say(line, { voice });
    } else audio.chime();
    hud.toast(`${noken ? `Paket NOKEN.ID sampai! Sisa waktu ${fmtTime(left)}.` : active.kind === 'paket' ? 'Paket diterima!' : 'Sampai tujuan!'} +Rp ${r.money.toLocaleString('id-ID')}  ${stars}`, 4, 'star');
    end(20);
  };
  const end = (cooldown) => { active.from.cooldown = cooldown; active.from.fig.visible = false; active = null; target.visible = false; arrow.visible = false; hud.setMission(null); };
  const missionCard = (d) => {
    const noken = active.kind === 'noken', sub = [fmtKm(d)];
    if (noken) sub.push(`sisa ${fmtTime(Math.max(0, active.deadline - active.t))}`, `paket ${Math.round(active.integrity * 100)}%`);
    return { icon: noken ? 'bag' : active.kind === 'paket' ? 'box' : 'person', title: `${noken ? 'Antar' : active.kind === 'paket' ? 'Antar paket' : 'Antar penumpang'} ke ${active.to.name}`, sub: sub.join(' · '), progress: 1 - d / (active.d0 ??= d) };
  };

  return {
    get active() { return active; },
    get route() { return active?.route || null; },
    // Diisi ulang di update(); array yang sama dipakai tiap frame.
    markers() { return markerList; },
    interact(car) {
      if (active) {
        if (cancelArmed > 0) { end(5); hud.toast('Misi dibatalkan', 2); cancelArmed = 0; }
        else { cancelArmed = 3; hud.toast('Batalkan misi? Tekan E lagi', 3); }
        return;
      }
      if (!offer) return;
      const route = net.route(car.x, car.z, offer.to.x, offer.to.z);
      active = { kind: offer.spot.kind, from: offer.spot, to: offer.to, route, dist: Math.max(routeLength(route), Math.hypot(car.x - offer.to.x, car.z - offer.to.z)), t: 0, hits: 0, near: false, integrity: 1, pay: item('vehicle', save.vehicle).pay };
      active.deadline = nokenDeadline(active.dist);
      offer.spot.fig.visible = false; offer = null; hud.hideToast();
      target.position.set(active.to.x, 0, active.to.z); target.visible = true; arrow.visible = true;
      voice = (active.kind === 'penumpang' ? active.from.fig.geometry.userData.woman : Math.random() < 0.5) ? 'wanita' : 'pria';
      if (active.kind === 'penumpang') {
        speak(GREET[getTime()], askLine(spokenPlace(active.to.name)));
      } else if (active.kind === 'noken') {
        audio.chime(); hud.toast(`Paket NOKEN.ID dimuat! Waktu ${fmtTime(active.deadline)}. Jangan sampai terbentur!`, 4, 'clock');
        hud.showDialog('NOKEN.ID', LINES.paketReady, 5, 'bag');
        audio.say(LINES.paketReady);
      } else { audio.chime(); hud.toast(`Paket dimuat. Antar ke ${active.to.name}`, 3, 'box'); }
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
            if (s.kind === 'noken') s.lastOffer ??= buyerFor(s);
            const options = s.kind === 'noken' ? [s.lastOffer].filter(Boolean) : places.filter((p) => p !== s && Math.hypot(p.x - s.x, p.z - s.z) >= 1000);
            if (!options.length) break;
            if (!offer) offer = { spot: s, to: s.lastOffer && options.includes(s.lastOffer) ? s.lastOffer : (s.lastOffer = pick(options)) };
            if ((offerTimer -= dt) <= 0) { offerTimer = 1; hud.toast(s.kind === 'noken' ? `Antar paket NOKEN.ID ke ${offer.to.name}? Ada batas waktu. Tekan E` : `Antar ${s.kind} ke ${offer.to.name}? Tekan E`, 1.2, s.kind === 'noken' ? 'bag' : s.kind === 'paket' ? 'box' : 'person'); }
          }
          break;
        }
        return;
      }
      active.t += dt;
      if (hit) active.hits++;
      if (active.kind === 'noken') {
        if (hit) { active.integrity = Math.max(0, active.integrity - 0.2); hud.toast(`Aduh, paket terbentur! Kondisi ${Math.round(active.integrity * 100)}%`, 2); rerouteTimer = 0; }
        if (active.t >= active.deadline) {
          audio.say(LINES.paketLate);
          hud.toast('Waktu habis! Paket dikembalikan ke toko NOKEN.ID', 4, 'clock'); end(10); return;
        }
      }
      const d = Math.hypot(car.x - active.to.x, car.z - active.to.z);
      if ((rerouteTimer -= dt) <= 0) {
        rerouteTimer = 1;
        const r = active.route; let off = Infinity;
        for (let i = 1; i < r.length; i++) off = Math.min(off, segDist(car.x, car.z, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]));
        if (off > 40 && rerouteCooldown <= 0) { rerouteCooldown = 4; active.route = net.route(car.x, car.z, active.to.x, active.to.z); }
        hud.setMission(missionCard(d));
      }
      if (!active.near && d < 200 && active.kind === 'penumpang') { active.near = true; speak(nearLine(spokenPlace(active.to.name))); }
      // Panah: ke titik rute ±30 m di depan mobil.
      let ax = active.to.x, az = active.to.z; const r = active.route;
      let bi = 0, bd = Infinity;
      for (let i = 0; i < r.length; i++) { const dd = Math.hypot(r[i][0] - car.x, r[i][1] - car.z); if (dd < bd) { bd = dd; bi = i; } }
      for (let i = bi; i < r.length; i++) if (Math.hypot(r[i][0] - car.x, r[i][1] - car.z) > 30) { [ax, az] = r[i]; break; }
      arrow.position.set(car.x, car.spec.top + 1.6 + Math.sin(active.t * 4) * 0.15, car.z);
      arrow.rotation.y = Math.atan2(-(ax - car.x), -(az - car.z));
      if (d < 15 && Math.abs(car.speed) < 3) finish(car);
    },
  };
}
