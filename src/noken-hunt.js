// Mini game "Kumpul Noken": 20 tas noken tersembunyi di penjuru kota. Lewati untuk mengambil.
import * as THREE from 'three';
import { pickHiddenSpots } from './hunt.js';
import { mulberry32 } from './geometry.js';
import { mergeParts, vertexMat } from './parts.js';
import { writeSave } from './save.js';

export const NOKEN_TOTAL = 20;
const COLORS = [[0xd32f2f, 0xfbc02d], [0x388e3c, 0xffeb3b], [0x7b1fa2, 0xff7043], [0x1565c0, 0xffffff], [0xf2287a, 0x212121]];

// Tas noken rajut: badan bergaris dua warna + tali, tergantung melayang.
function bagGeo([a, b]) {
  return mergeParts([
    { geo: new THREE.CylinderGeometry(0.55, 0.38, 0.9, 10, 4), y: 0, faceColor: (i) => (Math.floor(i / 20) % 2 ? a : b) },
    { geo: new THREE.TorusGeometry(0.42, 0.05, 5, 12, Math.PI), color: a, y: 0.45 },
  ]);
}

export function createNokenHunt({ scene, net, data, hud, audio, save }) {
  const geos = COLORS.map(bagGeo);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.22, depthWrite: false, fog: false });
  const beamGeo = new THREE.CylinderGeometry(0.35, 0.35, 14, 8, 1, true); beamGeo.translate(0, 7, 0);
  // Kandidat: titik-titik semua jalan, termasuk gang dan jalan tanah.
  const cands = [];
  for (const r of data.roads) for (let i = 0; i < r.p.length; i += 2) cands.push([r.p[i], r.p[i + 1]]);
  const spots = pickHiddenSpots(cands, NOKEN_TOTAL, 350, mulberry32(2027)).map(([x, z], id) => {
    const n = net.nearest(x, z, 40);
    if (n) { const off = n.road.w / 2 + 0.8, fx = -Math.sin(n.heading), fz = -Math.cos(n.heading); x = n.px + fz * off; z = n.pz - fx * off; }
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const bag = new THREE.Mesh(geos[id % geos.length], vertexMat); bag.position.y = 1.4; bag.castShadow = true;
    g.add(bag, new THREE.Mesh(beamGeo, beamMat));
    g.visible = false; scene.add(g);
    return { id, x, z, g, bag, found: save.nokens.includes(id) };
  });
  let t = 0;
  const count = () => spots.filter((s) => s.found).length;

  return {
    get found() { return count(); },
    update(dt, car) {
      t += dt;
      for (const s of spots) {
        if (s.found) { s.g.visible = false; continue; }
        const d = Math.hypot(car.x - s.x, car.z - s.z);
        s.g.visible = d < 400;
        if (!s.g.visible) continue;
        s.bag.rotation.y = t * 1.5 + s.id; s.bag.position.y = 1.4 + Math.sin(t * 2 + s.id) * 0.2;
        if (d > 4.5) continue;
        s.found = true; save.nokens.push(s.id); save.money += 1000;
        const n = count();
        audio.chime(); hud.setMoney(save.money);
        if (n === NOKEN_TOTAL) {
          save.money += 50000; hud.setMoney(save.money);
          hud.toast('🎉 Semua 20 noken ditemukan! Bonus Rp 50.000', 6);
          audio.say('Hebat sekali, Pace! Semua noken sudah ditemukan. Ini bonus lima puluh ribu rupiah!');
        } else {
          hud.toast(`👜 Noken ditemukan! (${n}/${NOKEN_TOTAL}) +Rp 1.000`, 3);
          if (n === 1) audio.say('Wah, dapat noken! Masih ada sembilan belas lagi tersembunyi di kota.');
        }
        writeSave(save);
      }
    },
  };
}
