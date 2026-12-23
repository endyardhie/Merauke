// Landmark buatan tangan: Masjid Raya Al-Aqsha, Tugu Libra, Terminal Mopah, mercusuar Lampu Satu, Toko NOKEN.ID.
import * as THREE from 'three';
import { LANDMARKS } from './geo.js';
import { polygonArea } from './geometry.js';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Objek di grup → poligon tabrakan dunia dari persegi lokal.
function rectPoly(group, cx, cz, w, d) {
  const c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y), out = [];
  for (const [lx, lz] of [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]])
    out.push(group.position.x + lx * c + lz * s, group.position.z - lx * s + lz * c);
  return out;
}
function circlePoly(x, z, r, n = 10) {
  const p = [];
  for (let i = 0; i < n; i++) p.push(x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r);
  return p;
}
// Hadapkan grup (sisi depan = −Z lokal) ke jalan terdekat.
function faceRoad(group, net, x, z, filter = null) {
  const n = (filter && net.nearest(x, z, 200, filter)) || net.nearest(x, z, 200);
  group.position.set(x, 0, z);
  if (n) group.rotation.y = Math.atan2(-(n.px - x), -(n.pz - z));
  return n;
}
const add = (g, geo, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };

function archPanel(width, height, archW, archH, depth) {
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0); s.lineTo(width / 2, 0); s.lineTo(width / 2, height); s.lineTo(-width / 2, height); s.closePath();
  const hole = new THREE.Path(), r = archW / 2;
  hole.moveTo(-r, 0); hole.lineTo(-r, archH - r); hole.absarc(0, archH - r, r, Math.PI, 0, true); hole.lineTo(r, 0); hole.closePath();
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

function buildMasjid(scene, net, night) {
  const L = LANDMARKS.masjid, g = new THREE.Group(); g.name = 'masjid';
  faceRoad(g, net, L.x, L.z, (r) => /^(trunk|primary|secondary)$/.test(r.t));
  const salmon = mat(0xe3a493), maroon = mat(0x7a1f2b), white = mat(0xf4f1ea), recess = mat(0x5a3b36);
  const W = 34, D = 26, H = 9;
  add(g, new THREE.BoxGeometry(W, H, D), salmon, 0, H / 2, 0);
  add(g, new THREE.BoxGeometry(W + 1.2, 0.9, D + 1.2), maroon, 0, H + 0.45, 0);   // list atap
  add(g, new THREE.BoxGeometry(W + 1.6, 0.5, D + 1.6), maroon, 0, 4.6, 0);       // list lantai 2
  add(g, new THREE.BoxGeometry(W - 1, H - 1, 0.4), recess, 0, H / 2, -D / 2 - 0.1, false);
  // Deretan lengkung di depan (2 lantai)
  const arch = archPanel(4.4, 4.2, 3, 3.6, 0.8);
  for (let i = 0; i < 7; i++) for (let f = 0; f < 2; f++) add(g, arch, white, -13.2 + i * 4.4, f * 4.5, -D / 2 - 1, false);
  add(g, new THREE.BoxGeometry(W + 0.4, 0.6, 1.6), maroon, 0, H - 0.3, -D / 2 - 0.4);
  // Drum segi delapan + kubah bermotif
  add(g, new THREE.CylinderGeometry(7.5, 8, 3.2, 8), white, 0, H + 2.5, 1);
  add(g, new THREE.CylinderGeometry(8.1, 8.1, 0.6, 8), maroon, 0, H + 4.1, 1);
  const tex = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#d9dcdf'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7d858c'; c.lineWidth = 3;
    for (let x = -h; x < w + h; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = '#9aa2a8'; for (let x = 0; x < w; x += 32) for (let y = 16; y < h; y += 32) c.fillRect(x - 3, y - 3, 6, 6);
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(3, 1);
  const dome = add(g, new THREE.SphereGeometry(7.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }), 0, H + 4.3, 1);
  dome.scale.y = 1.25;
  add(g, new THREE.CylinderGeometry(0.12, 0.12, 3, 6), mat(0xd4af37), 0, H + 15, 1);
  const crescent = add(g, new THREE.TorusGeometry(0.9, 0.18, 6, 16, Math.PI * 1.5), mat(0xd4af37), 0, H + 17, 1);
  crescent.rotation.z = Math.PI * 0.75;
  for (const sx of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(2.6, 2.6, 1.6, 8), white, sx * 12, H + 1.3, -7);
    add(g, new THREE.SphereGeometry(2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }), sx * 12, H + 2.1, -7);
  }
  // Menara putih bercincin marun
  const mx = 21, mz = -12;
  add(g, new THREE.CylinderGeometry(1.2, 1.5, 34, 12), white, mx, 17, mz);
  for (const y of [9, 18, 26]) add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.7, 12), maroon, mx, y, mz);
  add(g, new THREE.CylinderGeometry(2.3, 2.3, 0.4, 12), white, mx, 28.5, mz);
  add(g, new THREE.CylinderGeometry(2.3, 2.3, 1, 12, 1, true), maroon, mx, 29.2, mz);
  add(g, new THREE.SphereGeometry(1.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, mx, 34, mz);
  add(g, new THREE.ConeGeometry(0.25, 2.2, 6), mat(0xd4af37), mx, 36.2, mz);
  // Paviliun beratap tumpang di kiri
  const px = -24, pz = -4;
  add(g, new THREE.BoxGeometry(9, 4, 9), salmon, px, 2, pz);
  const roofM = mat(0x6e2a24, { flatShading: true });
  [[9, 2.6, 5.5], [6.5, 2, 8], [4, 1.8, 10.2]].forEach(([r, h, y]) => { const o = add(g, new THREE.ConeGeometry(r, h, 4), roofM, px, y, pz); o.rotation.y = Math.PI / 4; });
  // Pelataran
  const yard = add(g, new THREE.PlaneGeometry(56, 16), mat(0xc9c6bf, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }), 0, 0.12, -D / 2 - 9, false);
  yard.rotation.x = -Math.PI / 2;
  // Lampu malam: cincin hijau di drum, puncak menara
  const glowG = new THREE.MeshLambertMaterial({ color: 0x2f6b3a, emissive: 0x3dff7a, emissiveIntensity: 0 });
  const glowW = new THREE.MeshLambertMaterial({ color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0 });
  add(g, new THREE.TorusGeometry(8.15, 0.18, 6, 32), glowG, 0, H + 4.45, 1).rotation.x = Math.PI / 2;
  add(g, new THREE.TorusGeometry(2.35, 0.12, 6, 20), glowW, mx, 29.8, mz).rotation.x = Math.PI / 2;
  night.push(glowG, glowW);
  scene.add(g);
  g.updateMatrixWorld();
  return [rectPoly(g, 0, -0.5, W + 2, D + 3), rectPoly(g, px, pz, 9.5, 9.5), rectPoly(g, mx, mz, 3.4, 3.4)];
}

function buildTugu(scene, data, night) {
  const [x, z] = data.pois.tuguLibra || [LANDMARKS.masjid.x + 100, LANDMARKS.masjid.z + 47];
  const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'tugu';
  add(g, new THREE.CylinderGeometry(6.4, 6.6, 0.5, 28), mat(0xeeeeee), 0, 0.25, 0);
  add(g, new THREE.CylinderGeometry(6, 6, 0.55, 28), mat(0x5f9a3c), 0, 0.3, 0, false);
  add(g, new THREE.BoxGeometry(2.6, 1.6, 2.6), mat(0xd8d2c4), 0, 1.3, 0);
  add(g, new THREE.CylinderGeometry(0.55, 0.75, 9, 8), mat(0xf2f0ea), 0, 6.5, 0);
  const gold = mat(0xd4a82c), lamp = new THREE.MeshLambertMaterial({ color: 0xd4a82c, emissive: 0xffd36b, emissiveIntensity: 0 });
  add(g, new THREE.BoxGeometry(5, 0.25, 0.25), gold, 0, 11.2, 0);
  add(g, new THREE.ConeGeometry(0.45, 1.2, 6), lamp, 0, 11.8, 0);
  for (const sx of [-1, 1]) {
    for (const dz of [-0.5, 0.5]) { const c = add(g, new THREE.CylinderGeometry(0.03, 0.03, 1.8, 4), gold, sx * 2.4, 10.3, dz); c.rotation.x = dz * 0.5; }
    add(g, new THREE.CylinderGeometry(1, 0.6, 0.25, 14), gold, sx * 2.4, 9.4, 0);
  }
  night.push(lamp);
  scene.add(g);
  return [circlePoly(x, z, 6.4)];
}

function buildMopah(scene, data, net, night) {
  const term = (data.aero || []).filter((a) => a.t === 'terminal').sort((a, b) => polygonArea(b.p) - polygonArea(a.p))[0];
  let x = LANDMARKS.mopah.x, z = LANDMARKS.mopah.z;
  if (term) { x = 0; z = 0; for (let i = 0; i < term.p.length; i += 2) { x += term.p[i]; z += term.p[i + 1]; } x /= term.p.length / 2; z /= term.p.length / 2; }
  const g = new THREE.Group(); g.name = 'mopah';
  faceRoad(g, net, x, z);
  add(g, new THREE.BoxGeometry(64, 7, 20), mat(0xf1ede2), 0, 3.5, 0);
  add(g, new THREE.BoxGeometry(60, 4.5, 0.3), mat(0x2b4a66), 0, 3, -10.1, false);       // kaca depan
  // atap lengkung: setengah silinder (sisi +x lokal) diputar agar sumbunya sepanjang x dan pipih
  const roof = add(g, new THREE.CylinderGeometry(12, 12, 68, 24, 1, false, 0, Math.PI), mat(0x2f6fb3, { side: THREE.DoubleSide }), 0, 7, 0);
  roof.rotation.z = Math.PI / 2; roof.scale.set(0.28, 1, 0.9);
  const sign = canvasTex(1024, 160, (c, w, h) => {
    c.fillStyle = '#123c69'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = 'bold 96px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BANDARA MOPAH', w / 2, h / 2 + 4);
  });
  const signM = new THREE.MeshLambertMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0 });
  add(g, new THREE.PlaneGeometry(26, 4), signM, 0, 9.6, -10.4, false).rotation.y = Math.PI;
  add(g, new THREE.CylinderGeometry(1.8, 2.2, 20, 10), mat(0xeeeeee), 40, 10, 6);
  add(g, new THREE.CylinderGeometry(3.4, 2.6, 3, 8), mat(0x2b4a66), 40, 21.5, 6);
  add(g, new THREE.CylinderGeometry(3.6, 3.6, 0.6, 8), mat(0xdddddd), 40, 23.3, 6);
  night.push(signM);
  scene.add(g);
  g.updateMatrixWorld();
  return { polys: [rectPoly(g, 0, 0, 66, 22), rectPoly(g, 40, 6, 5, 5)], clear: { x, z, r: 40 } };
}

function buildLighthouse(scene, data, night) {
  const L = LANDMARKS.lampuSatu;
  let x = L.x, z = L.z;
  // titik garis pantai terdekat, lalu 25 m ke darat (sisi kiri garis pantai)
  let best = Infinity;
  for (const c of data.coast || []) for (let i = 0; i + 3 < c.p.length; i += 2) {
    const d = Math.hypot(c.p[i] - L.x, c.p[i + 1] - L.z);
    if (d < best) {
      best = d; const dx = c.p[i + 2] - c.p[i], dz = c.p[i + 3] - c.p[i + 1], l = Math.hypot(dx, dz) || 1;
      x = c.p[i] + dz / l * 25; z = c.p[i + 1] - dx / l * 25;
    }
  }
  const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'mercusuar';
  const stripes = canvasTex(64, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f4f4f4' : '#c62828'; c.fillRect(0, i * h / 8, w, h / 8); } });
  add(g, new THREE.CylinderGeometry(3.2, 3.6, 1.2, 12), mat(0xbdb6a8), 0, 0.6, 0);
  add(g, new THREE.CylinderGeometry(1.5, 2.3, 20, 14), new THREE.MeshLambertMaterial({ map: stripes }), 0, 11, 0);
  add(g, new THREE.CylinderGeometry(2.2, 2.2, 0.4, 14), mat(0x333333), 0, 21.2, 0);
  const lampM = new THREE.MeshLambertMaterial({ color: 0xfff3c4, emissive: 0xffe08a, emissiveIntensity: 0, transparent: true, opacity: 0.85 });
  add(g, new THREE.CylinderGeometry(1.3, 1.3, 2.2, 12), lampM, 0, 22.5, 0, false);
  add(g, new THREE.ConeGeometry(1.7, 1.6, 12), mat(0xc62828), 0, 24.4, 0);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 16, 1, true), beamM);
  beam.geometry.translate(0, -45, 0); beam.rotation.z = Math.PI / 2;
  const spin = new THREE.Group(); spin.position.y = 22.5; spin.add(beam); g.add(spin);
  night.push(lampM);
  scene.add(g);
  return { polys: [circlePoly(x, z, 3.6)], update(dt, nightLevel) { spin.rotation.y += dt * 0.9; beamM.opacity = 0.18 * nightLevel; } };
}

// Toko NOKEN.ID: ruko 2 lantai, papan reklame besar di atap, logo di dinding samping,
// tiang reklame di tepi jalan, dan lampu hias warna-warni berkejaran di sekeliling bangunan.
function buildNoken(scene, net, night) {
  const L = LANDMARKS.noken, PINK = 0xf2287a, W = 12, D = 9, H = 7.2;
  const n = net.nearest(L.x, L.z, 200);
  let x = L.x, z = L.z;
  if (n) { const dx = L.x - n.px, dz = L.z - n.pz, len = Math.hypot(dx, dz) || 1, off = n.road.w / 2 + 4 + D / 2; x = n.px + dx / len * off; z = n.pz + dz / len * off; }
  const g = new THREE.Group(); g.name = 'noken'; faceRoad(g, net, x, z);
  const tex = (url) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const glowing = (map, extra = {}) => { const m = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, ...extra }); night.push(m); return m; };
  const cream = mat(0xfdf6ee), pink = mat(PINK), white = mat(0xffffff), dark = mat(0x2b2b2b);
  const fz = -D / 2; // sisi depan (menghadap jalan)

  add(g, new THREE.BoxGeometry(W + 6, 0.06, 5), mat(0xbdbdbd), 0, 0.03, fz - 2.5, false);   // pelataran parkir
  add(g, new THREE.BoxGeometry(W, H, D), cream, 0, H / 2, 0);
  add(g, new THREE.BoxGeometry(W + 0.2, 0.5, D + 0.2), pink, 0, 3.6, 0);                  // pita pink antarlantai
  add(g, new THREE.BoxGeometry(W + 0.3, 0.6, D + 0.3), pink, 0, H + 0.1, 0);              // lis atap
  const shopGlass = new THREE.MeshStandardMaterial({ color: 0x5f8796, roughness: 0.08, metalness: 0.5, emissive: 0xffe2a8, emissiveIntensity: 0 }); night.push(shopGlass);
  add(g, new THREE.BoxGeometry(10, 2.6, 0.1), shopGlass, 0, 1.5, fz - 0.03, false);         // etalase kaca
  for (const sx of [-5, -2.5, 2.5, 5]) add(g, new THREE.BoxGeometry(0.14, 2.8, 0.16), white, sx, 1.5, fz - 0.06, false);
  add(g, new THREE.BoxGeometry(1.8, 2.4, 0.12), dark, 0, 1.2, fz - 0.07, false);           // pintu
  for (const sx of [-3.9, -1.3, 1.3, 3.9]) add(g, new THREE.BoxGeometry(1.8, 1.5, 0.1), shopGlass, sx, 5.3, fz - 0.03, false);
  // kanopi belang pink-putih
  const stripes = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#f2287a'; c.fillRect(i * w / 16, 0, w / 16, h); } });
  const awn = add(g, new THREE.BoxGeometry(11, 0.12, 1.8), new THREE.MeshLambertMaterial({ map: stripes }), 0, 3.05, fz - 0.85);
  awn.rotation.x = 0.28;
  // papan reklame besar di atap
  for (const sx of [-3.5, 3.5]) add(g, new THREE.BoxGeometry(0.3, 2, 0.3), dark, sx, H + 1, fz + 1.2);
  add(g, new THREE.BoxGeometry(11.6, 3.3, 0.3), pink, 0, H + 3.4, fz + 1.2);
  add(g, new THREE.BoxGeometry(11, 2.8, 0.1), white, 0, H + 3.4, fz + 1.02, false);
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 2.66), glowing(tex('assets/noken-tailgate.png'), { transparent: true, alphaTest: 0.1 }));
  ad.position.set(0, H + 3.4, fz + 0.96); ad.rotation.y = Math.PI; g.add(ad);
  // logo besar di kedua dinding samping
  const logoMat = glowing(tex('assets/noken-logo.jpg'));
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), logoMat); p.position.set(s * (W / 2 + 0.03), 4.5, 0.5); p.rotation.y = s * Math.PI / 2; g.add(p); }
  // tiang reklame di tepi jalan, logo dua sisi
  const px = W / 2 + 1.5, pz = fz - 3.2;
  add(g, new THREE.BoxGeometry(0.5, 6, 0.5), dark, px, 3, pz);
  add(g, new THREE.BoxGeometry(3.4, 3.4, 0.35), pink, px, 7.2, pz);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), logoMat); p.position.set(px, 7.2, pz + s * 0.18); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }

  // Lampu hias: bola kecil tiap ±0,5 m di sepanjang garis, 4 warna bergiliran.
  const pts = [], line = (ax, ay, az, bx, by, bz) => {
    const k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay, bz - az) / 0.5));
    for (let i = 0; i < k; i++) pts.push([ax + (bx - ax) * i / k, ay + (by - ay) * i / k, az + (bz - az) * i / k]);
  };
  const rw = W / 2 + 0.2, rd = D / 2 + 0.2, ry = H + 0.45;
  line(-rw, ry, -rd, rw, ry, -rd); line(rw, ry, -rd, rw, ry, rd); line(rw, ry, rd, -rw, ry, rd); line(-rw, ry, rd, -rw, ry, -rd); // keliling atap
  for (const [cx, cz] of [[-rw, -rd], [rw, -rd], [rw, rd], [-rw, rd]]) line(cx, 0.3, cz, cx, ry, cz);                       // sudut tegak
  line(-rw, 3.9, -rd, rw, 3.9, -rd); line(rw, 3.9, -rd, rw, 3.9, rd); line(-rw, 3.9, rd, -rw, 3.9, -rd);                   // pita lantai
  const bx = 5.9, by0 = H + 1.7, by1 = H + 5.1, bz = fz + 1.0;
  line(-bx, by0, bz, bx, by0, bz); line(bx, by0, bz, bx, by1, bz); line(bx, by1, bz, -bx, by1, bz); line(-bx, by1, bz, -bx, by0, bz); // bingkai reklame
  line(-5.5, 2.75, fz - 1.75, 5.5, 2.75, fz - 1.75);                                                                        // tepi kanopi
  const COLORS = [0xffd54f, 0xff4081, 0x40c4ff, 0x69f0ae], bulb = new THREE.SphereGeometry(0.09, 6, 4), groups = [], m4 = new THREE.Matrix4();
  COLORS.forEach((c, k) => {
    const list = pts.filter((_, i) => i % 4 === k), m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.4 });
    const im = new THREE.InstancedMesh(bulb, m, list.length);
    list.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2])));
    g.add(im); groups.push(m);
  });
  scene.add(g);
  let t = 0;
  return {
    polys: [rectPoly(g, 0, 0, W + 0.4, D + 0.4), rectPoly(g, px, pz, 0.8, 0.8)],
    clear: { x, z, r: 13 },
    // efek berkejaran: tiap 0,25 s satu warna meredup bergantian; makin terang saat malam
    update(dt, nl) { t += dt; const step = Math.floor(t * 4) % 4, base = 0.35 + nl * 1.8; groups.forEach((m, k) => { m.emissiveIntensity = k === step ? base * 0.15 : base; }); },
  };
}

export function buildLandmarks(scene, data, net) {
  const nightMaterials = [];
  const colliderPolys = [...buildMasjid(scene, net, nightMaterials), ...buildTugu(scene, data, nightMaterials)];
  const mopah = buildMopah(scene, data, net, nightMaterials);
  const light = buildLighthouse(scene, data, nightMaterials);
  const shop = buildNoken(scene, net, nightMaterials);
  colliderPolys.push(...mopah.polys, ...light.polys, ...shop.polys);
  return { colliderPolys, nightMaterials, clear: [mopah.clear, shop.clear], update(dt, nl) { light.update(dt, nl); shop.update(dt, nl); } };
}
