// Enam tempat di Merauke, bentuknya mengikuti foto di Google Maps: Kapsul Waktu, RSUD, Pelabuhan,
// Swiss-Belhotel, Universitas Musamus, dan Halimbar Pet Shop. Sisi depan = −Z lokal.
import * as THREE from 'three';
import { LANDMARKS } from './geo.js';
import { mat, add, canvasTex, rectPoly, circlePoly, faceRoad } from './landmark-kit.js';
import { mergeParts, vertexMat, B } from './parts.js';

const isTrunk = (r) => r.t === 'trunk';
const box = (g, m, w, h, d, x, y, z, shadow = true) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, shadow);
const paving = (color, map = null) => mat(color, { map, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 });
const flatOn = (g, geo, m, x, y, z) => { const o = add(g, geo, m, x, y, z, false); o.rotation.x = -Math.PI / 2; return o; };
// Titik lokal grup → dunia [x, z].
const toWorld = (g, lx, lz) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c]; };

// Papan bertulisan yang menyala saat malam, menghadap ke depan (−Z).
function sign(g, night, lines, w, h, x, y, z, { bg = null, fg = '#ffffff', font = 'bold', glow = '#ffffff' } = {}) {
  const px = 1024, py = Math.round(px * h / w);
  const map = canvasTex(px, py, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, px, py); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((t, i) => {
      let size = py / lines.length * 0.74; c.font = `${font} ${size}px system-ui, sans-serif`;
      const tw = c.measureText(t).width; if (tw > px * 0.94) { size *= px * 0.94 / tw; c.font = `${font} ${size}px system-ui, sans-serif`; }
      c.fillText(t, px / 2, py * (i + 0.53) / lines.length);
    });
  });
  const m = new THREE.MeshLambertMaterial({ map, emissive: glow, emissiveMap: map, emissiveIntensity: 0, transparent: !bg, alphaTest: bg ? 0 : 0.15 });
  night.push(m);
  const o = add(g, new THREE.PlaneGeometry(w, h), m, x, y, z, false); o.rotation.y = Math.PI;
  return o;
}

// Poligon 3D bebas: faces = daftar titik [x,y,z] berurutan (cembung), dua sisi, uv dalam meter.
function faceGeo(faces) {
  const pos = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  for (const f of faces) {
    a.fromArray(f[1]).sub(p.fromArray(f[0])); b.fromArray(f[2]).sub(p); n.crossVectors(a, b).normalize();
    u.set(-n.z, 0, n.x); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); v.crossVectors(u, n).normalize();
    for (let i = 1; i + 1 < f.length; i++) for (const q of [f[0], f[i], f[i + 1]]) { pos.push(...q); p.fromArray(q); uv.push(p.dot(u), p.dot(v)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Atap pelana/limas: dasar w×d di y, puncak setinggi h; ridge = panjang bubungan (sejajar X).
const hipRoof = (w, d, h, ridge) => {
  const x = w / 2, z = d / 2, r = ridge / 2;
  const A = [-x, 0, -z], C = [x, 0, -z], D = [x, 0, z], E = [-x, 0, z], P = [-r, h, 0], Q = [r, h, 0];
  return faceGeo([[A, P, Q, C], [C, Q, D], [D, Q, P, E], [E, P, A]]);
};

const stoneTex = () => {
  const t = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#9b9c98'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const k = 146 + ((x * 37 + y * 53) % 5) * 6; c.fillStyle = `rgb(${k},${k + 1},${k - 3})`; c.fillRect(((x + (y % 2) * 0.5) % 3) * w / 3 + 1, y * h / 4 + 1, w / 3 - 2, h / 4 - 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 4, 1 / 3); return t;
};

// Kapsul Waktu: limas batu abu-abu dengan satu tangga panjang ke puncak, mahkota tiang hitam, dan alun-alun melingkar.
function buildKapsul(scene, net, night) {
  const L = LANDMARKS.kapsul, g = new THREE.Group(); g.name = 'kapsul';
  g.position.set(L.x, 0, L.z); g.rotation.y = 1.25; // kaki tangga menghadap Jl. Brawijaya
  const stone = mat(0xffffff, { map: stoneTex(), side: THREE.DoubleSide }), pale = mat(0xb4b6b2), dark = mat(0x4a4d4e, { side: THREE.DoubleSide }), black = mat(0x141618);
  const H = 11, F = -21, W = 13, ZB = 7, T = 2.3; // tinggi, kaki tangga, setengah lebar, sisi belakang, setengah lebar puncak
  const side = (s) => [[s * T, 0, F], [s * W, 0, ZB], [s * T, H, 0.5]];
  add(g, faceGeo([side(1), side(-1), [[-W, 0, ZB], [W, 0, ZB], [T, H, 0.5], [-T, H, 0.5]]]), stone, 0, 0, 0);
  // Sirip gelap di kedua lereng, makin ke puncak makin kecil.
  const fins = [];
  for (const s of [1, -1]) {
    const [A, C, P] = side(s), at = (u, v) => [0, 1, 2].map((k) => A[k] + (C[k] - A[k]) * u + (P[k] - A[k]) * v + (k === 1 ? 0.07 : k === 0 ? s * 0.07 : 0));
    for (let i = 0; i < 4; i++) { const u = 0.24 + i * 0.15, h = 0.44 - i * 0.08; fins.push([at(u, 0.05), at(u + 0.085, 0.05), at(u - 0.17, 0.05 + h)]); }
  }
  add(g, faceGeo(fins), dark, 0, 0, 0, false);
  // Tangga + dinding pengapit
  const N = 34, run = (0.5 - F) / N, steps = [];
  for (let i = 0; i < N; i++) steps.push({ geo: B(T * 2 - 0.7, H / N + 0.02, run + 0.3), color: i % 2 ? 0x8d8f8b : 0x7f817e, y: (i + 0.5) * H / N + 0.05, z: F + (i + 0.5) * run });
  const len = Math.hypot(0.5 - F, H), tilt = Math.atan2(H, 0.5 - F);
  for (const s of [-1, 1]) steps.push({ geo: B(0.55, 1.1, len + 0.8), color: 0xb4b6b2, x: s * T, y: H / 2 + 0.35, z: (F + 0.5) / 2, rx: -tilt });
  // Bukaan bertiang di sisi belakang
  const back = (x, y, off) => [x, y, ZB - (ZB - 0.5) * y / H + off];
  add(g, faceGeo([[back(-3.4, 0, 0.08), back(3.4, 0, 0.08), back(2.6, 7, 0.08), back(-2.6, 7, 0.08)]]), dark, 0, 0, 0, false);
  for (const x of [-1.9, 0, 1.9]) steps.push({ geo: B(0.5, 7, 0.5), color: 0xc2c3be, x, y: 3.5, z: ZB - 1.4 });
  // Anjungan bundar, mahkota tiang, dan cawan
  steps.push({ geo: new THREE.CylinderGeometry(3.4, 3, 1.5, 28), color: 0xb9bab5, y: H + 0.2, z: 2 }, { geo: new THREE.TorusGeometry(3.45, 0.09, 6, 36), color: 0x141618, y: H + 1.9, z: 2, rx: Math.PI / 2 },
    { geo: new THREE.SphereGeometry(0.75, 16, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), color: 0x141618, y: H + 2.1, z: 2 }, { geo: new THREE.CylinderGeometry(0.16, 0.35, 0.8, 10), color: 0x141618, y: H + 1.2, z: 2 });
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2, front = Math.cos(a) < -0.86; if (front) continue; // celah untuk tangga
    const h = 3.6 + 1.1 * Math.cos(a) + ((i * 7) % 5) * 0.22;
    steps.push({ geo: new THREE.CylinderGeometry(0.055, 0.055, h, 5), color: 0x141618, x: Math.sin(a) * 3.6, y: H + 0.4 + h / 2, z: 2 + Math.cos(a) * 3.6 });
  }
  const body = new THREE.Mesh(mergeParts(steps), vertexMat); body.castShadow = body.receiveShadow = true; g.add(body);
  // Alun-alun: jalur batu bergaris kuning, taman, cincin lampu ungu-jingga saat malam
  const R = 40, plaza = canvasTex(1024, 1024, (c, w) => {
    const m = w / 2, k = w / (2 * R);
    c.fillStyle = '#8f8a82'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#5c7f3a'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.13; c.beginPath(); c.arc(m, m, 35 * k, a, a + 0.52); c.arc(m, m, 25 * k, a + 0.52, a, true); c.fill(); }
    c.strokeStyle = '#7b766f'; c.lineWidth = 1; for (let i = 0; i < w; i += 13) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
    c.strokeStyle = '#d9b84a'; c.lineWidth = 4; for (const r of [23, 37]) { c.beginPath(); c.arc(m, m, r * k, 0, 7); c.stroke(); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.cos(a) * w, m + Math.sin(a) * w); c.stroke(); }
  });
  flatOn(g, new THREE.CircleGeometry(R, 56), paving(0xffffff, plaza), 0, 0.11, 0);
  [[24, 0xa24bff], [36.5, 0xff8a2b]].forEach(([r, hex]) => { const m = mat(0x5a5560, { emissive: hex, emissiveIntensity: 0 }); night.push(m); add(g, new THREE.TorusGeometry(r, 0.14, 5, 72), m, 0, 0.14, 0, false).rotation.x = Math.PI / 2; });
  const spot = mat(0xcfd2cf, { emissive: 0xffe2b0, emissiveIntensity: 0 }); night.push(spot);
  for (const s of [-1, 1]) box(g, spot, 0.12, 0.12, len, s * (T + 0.36), H / 2 + 0.75, (F + 0.5) / 2, false).rotation.x = -tilt;
  scene.add(g);
  const palms = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + 0.3; palms.push([...toWorld(g, Math.cos(a) * 30, Math.sin(a) * 30), 0.8 + (i % 3) * 0.12]); }
  const tri = [[-T, F], [T, F], [W, ZB], [-W, ZB]].flatMap(([x, z]) => toWorld(g, x, z));
  return { polys: [tri], clear: [{ x: L.x, z: L.z, r: R }], palms };
}

// RSUD: gedung IGD hijau bertingkat dengan menara "IGD" merah, kanopi krem melengkung, dan tiang jingga bata.
function buildRsud(scene, net, night) {
  const L = LANDMARKS.rsud, g = new THREE.Group(); g.name = 'rsud'; faceRoad(g, net, L.x, L.z, (r) => r.n === 'Jalan Yos Sudarso');
  const tile = canvasTex(128, 128, (c, w) => { c.fillStyle = '#17905f'; c.fillRect(0, 0, w, w); c.strokeStyle = '#49b586'; c.lineWidth = 3; c.strokeRect(0, 0, w, w); });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const green = mat(0xffffff, { map: tile }), cream = mat(0xf2dfae), white = mat(0xf7f6f0), brick = mat(0xb5652c), blue = mat(0x2d86c9), sky = mat(0xb9dcea);
  const glass = new THREE.MeshStandardMaterial({ color: 0x4e7f7c, roughness: 0.1, metalness: 0.45, emissive: 0xeafff2, emissiveIntensity: 0 }); night.push(glass);
  const tiled = (w, h, d, x, y, z) => { const m = green.clone(); m.map = tile.clone(); m.map.repeat.set(Math.round(w / 1.1), Math.round(h / 1.1)); return box(g, m, w, h, d, x, y, z); };
  const W = 21, D = 14, fz = -D / 2;
  tiled(W, 4.6, D, 0, 2.3, 0); tiled(11, 4.4, 10, -3.2, 6.8, 0.5); tiled(4, 10.5, 1.4, 5, 5.25, fz + 0.9);
  box(g, white, W + 0.6, 0.5, D + 0.6, 0, 4.7, 0); box(g, white, 12.6, 0.5, 11.6, -3.2, 9.1, 0.5); box(g, white, 11.4, 0.35, 10.4, -3.2, 5.2, 0.5);
  for (const x of [-8, -1.6, 2.2, 6, 9]) box(g, glass, 2.6, 3, 0.1, x, 1.7, fz - 0.03, false);
  for (const x of [0.6, -3.2, -7]) box(g, glass, 2.6, 1.5, 0.1, x, 6.5, fz + 2.45, false);
  sign(g, night, ['IGD'], 3.6, 1.5, 5, 9.7, fz + 0.15, { bg: '#c81e24' });
  sign(g, night, ['IGD', 'INSTALASI GAWAT DARURAT'], 9, 1.7, -3.2, 8, fz + 2.4);
  // Kanopi melengkung untuk ambulans
  const s = new THREE.Shape(), cw = 24; s.moveTo(-cw / 2, 4.9); s.lineTo(cw / 2, 4.9); s.lineTo(cw / 2, 3.4);
  for (let i = 2; i >= 0; i--) { const x0 = -cw / 2 + 0.5 + i * (cw - 1) / 3, x1 = x0 + (cw - 1) / 3; s.lineTo(x1, 3.2); s.quadraticCurveTo((x0 + x1) / 2, 4.8, x0, 3.2); }
  s.lineTo(-cw / 2, 3.4); s.closePath();
  for (const z of [fz - 8, fz - 0.6]) add(g, new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 10 }), cream, 0, 0, z);
  box(g, cream, cw + 0.8, 0.35, 8.6, 0, 5.05, fz - 3.9); box(g, white, cw + 1.2, 0.2, 9, 0, 5.3, fz - 3.9);
  for (let i = 0; i < 4; i++) { const x = -cw / 2 + 0.5 + i * (cw - 1) / 3; box(g, brick, 0.8, 3.1, 0.8, x, 1.55, fz - 7.7); box(g, white, 1, 0.25, 1, x, 3.2, fz - 7.7); }
  sign(g, night, ['RUMAH SAKIT UMUM DAERAH MERAUKE'], 16, 0.95, 0, 4.98, fz - 8.35, { fg: '#0b5a3b', bg: '#f2dfae' });
  flatOn(g, new THREE.PlaneGeometry(cw + 4, 12), paving(0xbdb7aa), 0, 0.115, fz - 6);
  // Ambulans putih bergaris merah menunggu di kanopi + gedung lama biru di samping
  const amb = new THREE.Mesh(mergeParts([{ geo: B(1.8, 1.5, 4.6), color: 0xffffff, y: 1.25 }, { geo: B(1.7, 0.7, 1.2), color: 0x26323a, surf: [0.1, 0.4, 0], y: 1.65, z: -1.75 }, { geo: B(1.84, 0.22, 4.62), color: 0xd32f2f, y: 1.05 }, { geo: B(0.9, 0.14, 0.24), color: 0xe53935, surf: [0.3, 0, 1.5], y: 2.08, z: -0.9 },
    ...[-1, 1].flatMap((x) => [-1.4, 1.4].map((z) => ({ geo: new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14), color: 0x16181a, x: x * 0.82, y: 0.36, z, rz: Math.PI / 2 })))]), vertexMat);
  amb.position.set(7.5, 0.12, fz - 4); amb.rotation.y = Math.PI / 2; amb.castShadow = true; g.add(amb);
  scene.add(g);
  const cols = [0, 1, 2, 3].map((i) => rectPoly(g, -cw / 2 + 0.5 + i * (cw - 1) / 3, fz - 7.7, 0.9, 0.9));
  return { polys: [rectPoly(g, 0, 0, W + 0.4, D + 0.4), rectPoly(g, 7.5, fz - 4, 4.6, 1.8), ...cols], clear: [{ x: L.x, z: L.z, r: 14 }] };
}

const HULL = [0x1f7a5a, 0xf4f4f0];
// Kapal di dermaga: lambung meruncing di haluan (+X), anjungan di buritan.
function shipGeo(len, w, hull, deckHouse, crane) {
  const s = new THREE.Shape(); s.moveTo(-len / 2, -w / 2); s.lineTo(len / 2 - w, -w / 2); s.quadraticCurveTo(len / 2 - w * 0.3, -w / 2, len / 2, 0); s.quadraticCurveTo(len / 2 - w * 0.3, w / 2, len / 2 - w, w / 2); s.lineTo(-len / 2, w / 2); s.closePath();
  const slab = (d, k = 1) => { const e = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }); e.rotateX(-Math.PI / 2); e.scale(k, 1, k); return e; };
  const parts = [{ geo: slab(1), color: 0x8c2b22, y: -0.4 }, { geo: slab(4), color: hull, y: 0.6 }, { geo: slab(0.25, 1.015), color: 0xffffff, y: 4.6 }, { geo: slab(0.1, 0.97), color: 0x7d6b52, y: 4.8 }];
  const ferry = deckHouse > 3, x0 = -len / 2 + (ferry ? 9 + len * 0.2 : 9), L = ferry ? 45 : 14; // kapal penumpang: anjungan panjang
  for (let i = 0; i < deckHouse; i++) parts.push({ geo: B(L - i * L * 0.11, 2.6, w - 2 - i * 0.7), color: 0xfbfaf4, x: x0, y: 6.1 + i * 2.6 }, { geo: B(L - i * L * 0.11 - 0.6, 0.8, w - 1.9 - i * 0.7), color: 0x24465c, surf: [0.15, 0.4, 0.9], x: x0, y: 6.5 + i * 2.6 });
  const top = 5 + deckHouse * 2.6;
  parts.push({ geo: new THREE.CylinderGeometry(1.4, 1.7, 4, 14), color: ferry ? 0xf0b429 : 0x1f7a5a, x: x0 - 2, y: top + 1.8 }, { geo: new THREE.CylinderGeometry(0.12, 0.16, 7, 6), color: 0xf2f2f2, x: x0 + 4, y: top + 3.4 });
  if (crane) for (const x of [2, 16]) parts.push({ geo: new THREE.CylinderGeometry(0.35, 0.45, 9, 8), color: 0xf0b429, x, y: 9 }, { geo: B(12, 0.5, 0.5), color: 0xf0b429, x: x - 4, y: 12.5, rz: 0.35 });
  return mergeParts(parts);
}

// Pelabuhan: dermaga beton di Sungai Maro, derek hijau-biru, tumpukan peti kemas, dan dua kapal sandar.
function buildPelabuhan(scene, net, night) {
  const g = new THREE.Group(); g.name = 'pelabuhan';
  // Sumbu dermaga mengikuti jalan dermaga OSM: (-1251,-1691) → (-1525,-1563). −Z lokal = ke sungai.
  g.position.set(-1388, 0, -1627); g.rotation.y = -Math.atan2(-1563 + 1691, -1525 + 1251) + Math.PI;
  const LEN = 306, D0 = -13, D1 = 17; // geladak dari tepi sungai (−Z) ke arah darat
  const conc = canvasTex(256, 256, (c, w) => { c.fillStyle = '#a9a59c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#8b877f'; c.lineWidth = 3; c.strokeRect(0, 0, w, w); c.fillStyle = 'rgba(60,55,48,.13)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse((i * 71) % w, (i * 113) % w, 14 + i * 2, 7 + i, i, 0, 7); c.fill(); } });
  conc.wrapS = conc.wrapT = THREE.RepeatWrapping; conc.repeat.set(LEN / 10, (D1 - D0) / 10);
  flatOn(g, new THREE.PlaneGeometry(LEN, D1 - D0), paving(0xffffff, conc), 0, 0.125, (D0 + D1) / 2);
  const parts = [], containers = [0x2e8b4f, 0x2e8b4f, 0x1f5fa8, 0xb23a2e, 0x2e8b4f, 0xd98a2b, 0x7c8790];
  const stack = (x, z, cols, rows) => { for (let i = 0; i < cols; i++) for (let h = 0; h < rows - (i % 2); h++) { const color = containers[(i * 3 + h * 5 + Math.abs(x)) % containers.length]; parts.push({ geo: B(6.05, 2.55, 2.42), color, x: x + i * 6.4, y: 1.4 + h * 2.6, z }, { geo: B(5.7, 2.1, 2.46), color: new THREE.Color(color).multiplyScalar(0.82).getHex(), x: x + i * 6.4, y: 1.4 + h * 2.6, z }); } };
  stack(28, 13.5, 6, 4); stack(28, 10.8, 6, 3); stack(-82, 13.5, 5, 3); stack(84, 13.5, 5, 2);
  // Kanstin kuning-hitam, bolder, fender, dan tiang pancang
  for (let x = -LEN / 2 + 1; x < LEN / 2; x += 2) parts.push({ geo: B(2, 0.3, 0.35), color: Math.round(x) % 4 ? 0xe8b923 : 0x1c1c1c, x, y: 0.28, z: D0 + 0.2 });
  for (let x = -LEN / 2 + 6; x < LEN / 2; x += 14) parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.2, 0.7, 10), color: 0x222426, x, y: 0.5, z: D0 + 1.1 }, { geo: new THREE.TorusGeometry(0.62, 0.24, 6, 12), color: 0x151515, x: x + 5, y: 0.12, z: D0 - 0.2 });
  const poly = [[28 + 16, 12.2, 39, 5.6], [-82 + 12.8, 13.5, 32.4, 2.8], [84 + 12.8, 13.5, 32.4, 2.8]].map((r) => rectPoly(g, ...r));
  // Derek pelabuhan: kolom biru berteras, rumah mesin hijau, lengan kisi-kisi biru
  const cx = 6, cz = -5.5, BL = 0x1b5fa6, GR = 0x35a354;
  parts.push({ geo: new THREE.CylinderGeometry(1.7, 1.9, 12, 20), color: BL, x: cx, y: 6, z: cz }, { geo: new THREE.CylinderGeometry(5, 4.4, 0.5, 28), color: BL, x: cx, y: 11.6, z: cz }, { geo: new THREE.TorusGeometry(5, 0.07, 5, 32), color: BL, x: cx, y: 12.9, z: cz, rx: Math.PI / 2 },
    ...Array.from({ length: 16 }, (_, i) => ({ geo: B(0.07, 1.2, 0.07), color: BL, x: cx + Math.cos(i * Math.PI / 8) * 5, y: 12.4, z: cz + Math.sin(i * Math.PI / 8) * 5 })),
    { geo: B(6.4, 5.4, 5), color: GR, x: cx, y: 15.6, z: cz }, { geo: B(4.4, 4.6, 3.6), color: GR, x: cx + 0.4, y: 20.4, z: cz }, { geo: B(2, 1.8, 2), color: 0x9fd0dd, surf: [0.1, 0.4, 0.8], x: cx - 3.6, y: 20, z: cz - 1.6 },
    { geo: B(6.6, 0.25, 1), color: BL, x: cx, y: 18.4, z: cz - 2.8 }, { geo: B(0.5, 9, 0.5), color: BL, x: cx + 1.2, y: 26.6, z: cz });
  const boom = 27, tilt = 0.95; // lengan miring ke arah −X
  const along = (t, off, y0 = 21) => ({ x: cx - Math.cos(tilt) * t - Math.sin(tilt) * off, y: y0 + Math.sin(tilt) * t - Math.cos(tilt) * off });
  for (const off of [0, 1.5]) for (const dz of [-0.8, 0.8]) parts.push({ geo: B(boom, 0.22, 0.22), color: BL, ...along(boom / 2, off), z: cz + dz, rz: -tilt });
  for (let t = 0.8; t < boom; t += 1.7) for (const dz of [-0.8, 0.8]) parts.push({ geo: B(2.2, 0.12, 0.12), color: BL, ...along(t, 0.75), z: cz + dz, rz: -tilt + (Math.round(t / 1.7) % 2 ? 0.75 : -0.75) });
  const tip = along(boom, 0); for (const dz of [-0.5, 0.5]) parts.push({ geo: B(0.05, 24, 0.05), color: 0x222426, x: tip.x, y: tip.y - 12, z: cz + dz });
  parts.push({ geo: B(6.4, 0.5, 1.2), color: 0xe8a13a, x: tip.x, y: tip.y - 24, z: cz });
  poly.push(circlePoly(...toWorld(g, cx, cz), 2.2));
  // Gudang di tepi dermaga
  parts.push({ geo: B(40, 6, 12), color: 0xd8d3c4, x: -118, y: 3, z: 9.5 }, ...[-14, 0, 14].map((x) => ({ geo: B(7, 4.4, 0.2), color: 0x3a6f94, x: -118 + x, y: 2.2, z: 3.4 })));
  const roof = add(g, hipRoof(42, 14, 2.6, 41), mat(0x8c5a3c, { side: THREE.DoubleSide }), -118, 6, 9.5); roof.castShadow = true;
  poly.push(rectPoly(g, -118, 9.5, 40, 12));
  sign(g, night, ['PELABUHAN MERAUKE'], 26, 1.5, -118, 5.15, 3.42, { bg: '#123c69' });
  const m = new THREE.Mesh(mergeParts(parts), vertexMat); m.castShadow = m.receiveShadow = true; g.add(m);
  // Kapal barang hijau dan kapal penumpang putih
  const ships = [[shipGeo(62, 12, HULL[0], 3, true), -46, 62, 12], [shipGeo(98, 15, HULL[1], 5, false), 78, 98, 15]].map(([geo, x, len, w]) => {
    const o = new THREE.Mesh(geo, vertexMat); o.position.set(x, 0, D0 - w / 2 - 1.4); o.castShadow = o.receiveShadow = true; g.add(o);
    poly.push(rectPoly(g, x, D0 - w / 2 - 1.4, len, w)); return o;
  });
  // Tiang lampu sorot
  const lamp = mat(0xe8e8e0, { emissive: 0xfff0c8, emissiveIntensity: 0 }); night.push(lamp);
  for (const x of [-140, -60, 20, 72, 140]) { add(g, new THREE.CylinderGeometry(0.14, 0.2, 14, 8), mat(0x8f979c), x, 7, D1 - 1); box(g, lamp, 2.6, 0.5, 0.5, x, 14, D1 - 1.4, false); }
  scene.add(g);
  // Gapura di jalan masuk
  const gate = new THREE.Group(); gate.position.set(-1371, 0, -1548); gate.rotation.y = Math.atan2(-(-1347 + 1371), -(-1494 + 1548));
  for (const x of [-6, 6]) box(gate, mat(0x1b5fa6), 1, 7, 1, x, 3.5, 0);
  box(gate, mat(0xf4f4f0), 14, 2, 0.8, 0, 7.4, 0); sign(gate, night, ['PELABUHAN MERAUKE'], 13, 1.6, 0, 7.4, -0.45, { bg: '#1b5fa6' });
  scene.add(gate);
  let t = 0;
  return {
    polys: [...poly, rectPoly(gate, -6, 0, 1, 1), rectPoly(gate, 6, 0, 1, 1)], clear: [], decks: [rectPoly(g, 0, (D0 + D1) / 2, LEN, D1 - D0)],
    update(dt) { t += dt; ships.forEach((o, i) => { o.position.y = Math.sin(t * 0.7 + i * 2) * 0.12; o.rotation.x = Math.sin(t * 0.5 + i) * 0.006; }); },
  };
}

// Swiss-Belhotel: gedung kaca biru melengkung dengan atap bergelombang, pita merah menyala, dan kanopi lebar.
function buildSwissbel(scene, net, night) {
  const L = LANDMARKS.swissbel, g = new THREE.Group(); g.name = 'swissbel'; faceRoad(g, net, L.x, L.z, isTrunk);
  const RX = 22, RZ = 9.5, N = 48, Y0 = 4.6, top = (x) => 23.5 + 3.4 * Math.sin((x / RX + 0.15) * 1.7) + 1.1 * Math.cos(x / RX * 5); // tinggi atap: naik di kiri
  const at = (i, k = 1) => { const a = i / N * Math.PI * 2; return [Math.sin(a) * RX * k, -Math.cos(a) * RZ * k]; };
  const band = (y0, y1, k = 1, from = 0, to = N, cap = null) => {
    const pos = [], uv = [], push = (p, u, v) => { pos.push(...p); uv.push(u, v); };
    for (let i = from; i < to; i++) {
      const [ax, az] = at(i, k), [bx, bz] = at(i + 1, k), A0 = [ax, y0(ax), az], B0 = [bx, y0(bx), bz], A1 = [ax, y1(ax), az], B1 = [bx, y1(bx), bz];
      for (const [p, u] of [[A0, i], [A1, i], [B0, i + 1], [B0, i + 1], [A1, i], [B1, i + 1]]) push(p, u / 2, p[1] / 3.6);
      if (cap === 'top') { push([0, y1(0), 0], 0, 0); push(B1, 0, 0); push(A1, 0, 0); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); return geo;
  };
  const cell = (draw) => { const t = canvasTex(256, 256, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); return t; }; // 4×4 jendela per ubin
  const pane = cell((c, w) => { for (let i = 0; i < 16; i++) { const k = (i * 7) % 5; c.fillStyle = `rgb(${24 + k * 5},${48 + k * 8},${92 + k * 11})`; c.fillRect((i % 4) * 64, Math.floor(i / 4) * 64, 64, 64); } c.fillStyle = '#9fb3c4'; for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 4, w); c.fillRect(0, i * 64, w, 5); } });
  const lit = cell((c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); for (let i = 0; i < 16; i++) if ((i * 11) % 7 < 3) { c.fillStyle = ['#ffd58a', '#ffe9c0', '#e8a85a'][i % 3]; c.fillRect((i % 4) * 64 + 8, Math.floor(i / 4) * 64 + 10, 50, 46); } });
  const glass = new THREE.MeshStandardMaterial({ map: pane, roughness: 0.16, metalness: 0.45, emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0, side: THREE.DoubleSide }); night.push(glass);
  const violet = mat(0x8d86a3), white = mat(0xf4f3ef), navy = mat(0x1d2b52), dark = mat(0x2a2d38);
  add(g, band(() => Y0, top, 1, 0, N, 'top'), glass, 0, 0, 0);
  add(g, band((x) => top(x) - 0.2, (x) => top(x) + 0.9, 1.02), mat(0xdfe3e8, { side: THREE.DoubleSide }), 0, 0, 0);
  const red = mat(0xd8431f, { emissive: 0xff4a1c, emissiveIntensity: 0, side: THREE.DoubleSide }); night.push(red);
  for (const y of [9.4, 16.6]) add(g, band(() => y, () => y + 0.55, 1.012, -13, 14), red, 0, 0, 0, false); // dua pita menyala di depan
  // Lobi kaca hangat + badan bawah
  const lobby = new THREE.MeshStandardMaterial({ color: 0xc9a56b, roughness: 0.2, metalness: 0.2, emissive: 0xffc06a, emissiveIntensity: 0, side: THREE.DoubleSide }); night.push(lobby);
  add(g, band(() => 0, () => Y0, 0.94), lobby, 0, 0, 0);
  for (let i = -12; i <= 12; i += 2) { const [x, z] = at(i, 0.97); box(g, white, 0.35, Y0, 0.35, x, Y0 / 2, z); }
  // Sirip tegak bertuliskan nama hotel di kiri depan dan sirip gelap di kanan
  box(g, navy, 1.2, 27, 5, 20.5, 13.5, -5.5); box(g, dark, 1, 23, 4.6, -20.5, 11.5, -5);
  const sx = canvasTex(128, 1024, (c, w, h) => { c.fillStyle = '#c8321d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 84px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.fillText('SWISS-BELHOTEL', 0, 4, h * 0.94); });
  const finM = new THREE.MeshLambertMaterial({ map: sx, emissive: 0xffffff, emissiveMap: sx, emissiveIntensity: 0 }); night.push(finM);
  add(g, new THREE.PlaneGeometry(1.9, 15.2), finM, 21.4, 17, -8.05, false).rotation.y = Math.PI;
  box(g, navy, 2.2, 16, 0.3, 21.4, 17, -7.85);
  sign(g, night, ['Swiss-Belhotel', 'MERAUKE'], 11, 3, -4, 19.2, -RZ - 0.75, { fg: '#ffffff' });
  // Kanopi lebar dengan lampu sorot hangat
  const cz = -RZ - 4.6; box(g, violet, 26, 0.7, 11, 0, 4.9, cz); box(g, white, 26.3, 0.2, 11.3, 0, 5.32, cz);
  const down = mat(0xfff1cf, { emissive: 0xffd896, emissiveIntensity: 0 }); night.push(down);
  for (let x = -11; x <= 11; x += 3.6) for (const z of [-3.4, 0, 3.4]) box(g, down, 0.5, 0.06, 0.5, x, 4.53, cz + z, false);
  const posts = [[-11.5, cz - 4.4], [11.5, cz - 4.4]]; for (const [x, z] of posts) box(g, violet, 0.9, 4.6, 0.9, x, 2.3, z);
  sign(g, night, ['Swiss-Belhotel Merauke'], 9, 0.6, 0, 4.92, cz - 5.56);
  flatOn(g, new THREE.PlaneGeometry(50, 15), paving(0xb4aea6), 0, 0.115, -RZ - 6);
  scene.add(g);
  const oval = []; for (let i = 0; i < N; i += 3) oval.push(...toWorld(g, ...at(i, 1.02)));
  return { polys: [oval, rectPoly(g, 21, -5.8, 2.2, 5.4), rectPoly(g, -20.5, -5, 1.4, 5), ...posts.map(([x, z]) => rectPoly(g, x, z, 1, 1))], clear: [{ x: L.x, z: L.z, r: 27 }],
    palms: [[-18, -14.5, 0.8], [-22, -13, 0.95], [18, -14.5, 0.85], [23, -12.5, 0.75]].map(([x, z, k]) => [...toWorld(g, x, z), k]) };
}

// Universitas Musamus (Rektorat): dua lantai krem, atap seng abu-abu, portal batu berlambang, tiang bendera.
function buildUnmus(scene, net, night) {
  const L = LANDMARKS.unmus, g = new THREE.Group(); g.name = 'unmus';
  g.position.set(L.x, 0, L.z); g.rotation.y = Math.atan2(0.63, -0.78); // depan menghadap barat daya (halaman kampus)
  const cream = mat(0xf3e2a0), white = mat(0xf6f3e8), roofM = mat(0x99a3aa, { side: THREE.DoubleSide }), stone = mat(0x6d6a66), dark = mat(0x3c3a38);
  const glass = new THREE.MeshStandardMaterial({ color: 0x3d5a70, roughness: 0.12, metalness: 0.4, emissive: 0xffe2a8, emissiveIntensity: 0 }); night.push(glass);
  const W = 46, D = 15, H = 7.4, fz = -D / 2;
  box(g, cream, W, H, D, 0, H / 2, 0);
  for (const y of [3.7, H]) box(g, y === H ? white : cream, W + 2.4, 0.45, D + 2.4, 0, y, 0); // tritisan tiap lantai
  add(g, hipRoof(W + 2.6, D + 2.6, 4.4, W - 14), roofM, 0, H + 0.2, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (const y of [1.9, 5.6]) {
    const x = s * (7.6 + i * 2.9); box(g, glass, 1.9, 1.7, 0.1, x, y, fz - 0.03, false); box(g, white, 0.35, 3.2, 0.3, x + s * 1.45, y - 0.2, fz - 0.1, false);
  }
  // Portal tengah: gevel krem, pilar batu, lambang
  const s = new THREE.Shape(); s.moveTo(-5.2, 0); s.lineTo(-5.2, 9); s.lineTo(0, 12.6); s.lineTo(5.2, 9); s.lineTo(5.2, 0); s.lineTo(3, 0); s.lineTo(3, 3.6); s.lineTo(-3, 3.6); s.lineTo(-3, 0); s.closePath();
  add(g, new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false }), cream, 0, 0, fz - 4);
  for (const x of [-1, 1]) { box(g, stone, 1.5, 7.2, 0.5, x * 3.9, 3.6, fz - 4.1); box(g, cream, 2.6, 1, 2.4, x * 6.4, 4.2, fz - 1.4); const slope = box(g, roofM, 7.2, 0.3, 6, x * 3, 11.05, fz - 2.2); slope.rotation.z = -x * 0.605; }
  box(g, dark, 5.8, 3.4, 0.2, 0, 1.7, fz - 0.15, false);
  const logo = canvasTex(256, 256, (c, w) => { const m = w / 2; c.fillStyle = '#7d1f22'; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(m + Math.sin(i * 1.2566) * 120, m - Math.cos(i * 1.2566) * 120); c.fill(); c.fillStyle = '#f4c542'; c.beginPath(); c.arc(m, m, 74, 0, 7); c.fill(); c.fillStyle = '#7d1f22'; c.beginPath(); c.moveTo(m, m - 58); c.lineTo(m + 32, m + 46); c.lineTo(m - 32, m + 46); c.fill(); }); // rumah semut musamus
  const logoM = new THREE.MeshLambertMaterial({ map: logo, transparent: true, alphaTest: 0.2, emissive: 0xffffff, emissiveMap: logo, emissiveIntensity: 0 }); night.push(logoM);
  add(g, new THREE.PlaneGeometry(2.6, 2.6), logoM, 0, 7.4, fz - 4.06, false).rotation.y = Math.PI;
  sign(g, night, ['UNIVERSITAS MUSAMUS'], 6, 0.7, 0, 4.5, fz - 4.06, { fg: '#5a1518' });
  // Halaman, kanstin, dan bendera Merah Putih
  flatOn(g, new THREE.PlaneGeometry(W + 10, 24), paving(0x8b8883), 0, 0.115, fz - 13);
  const parts = []; for (let x = -26; x < 26; x += 2) parts.push({ geo: B(2, 0.28, 0.4), color: Math.round(x) % 4 ? 0xf2f2f2 : 0x1c1c1c, x, y: 0.2, z: fz - 25.2 });
  const pz = fz - 15; parts.push({ geo: B(1.8, 0.5, 1.8), color: 0xd8d5cc, y: 0.25, z: pz }, { geo: new THREE.CylinderGeometry(0.06, 0.09, 13, 8), color: 0xf2f2f2, surf: [0.3, 0.5, 0], y: 6.9, z: pz },
    { geo: B(2.7, 0.9, 0.04), color: 0xd01c22, x: -1.4, y: 12.7, z: pz }, { geo: B(2.7, 0.9, 0.04), color: 0xffffff, x: -1.4, y: 11.8, z: pz });
  for (let i = 0; i < 12; i++) parts.push({ geo: new THREE.SphereGeometry(0.55, 7, 5), color: i % 3 ? 0x4d7d35 : 0xb0483f, x: (i < 6 ? -1 : 1) * (7 + (i % 6) * 3), y: 0.5, z: fz - 1.6 });
  // Gerbang "UNIVERSITAS MUSAMUS" merah bata seperti kerucut sarang musamus
  for (const x of [-24, -20, 20, 24]) parts.push({ geo: new THREE.CylinderGeometry(0.7, 1.7, x % 8 ? 6 : 4.6, 4), color: 0x9c2f22, x, y: x % 8 ? 3 : 2.3, z: fz - 27, ry: Math.PI / 4 });
  const m = new THREE.Mesh(mergeParts(parts), vertexMat); m.castShadow = m.receiveShadow = true; g.add(m);
  scene.add(g);
  return { polys: [rectPoly(g, 0, 0, W + 0.4, D + 0.4), rectPoly(g, 0, fz - 2, 10.6, 4.6), rectPoly(g, 0, pz, 1.8, 1.8), ...[-22, 22].map((x) => rectPoly(g, x, fz - 27, 7, 2.6))], clear: [{ x: L.x, z: L.z, r: 30 }],
    palms: [[-15, fz - 9, 0.6], [15, fz - 9, 0.65]].map(([x, z, k]) => [...toWorld(g, x, z), k]) };
}

// Halimbar Pet Shop: ruko dengan rak pakan warna-warni di etalase. Google Maps hanya punya foto dalam toko, jadi tampak depannya perkiraan.
function buildHalimbar(scene, net, night) {
  const L = LANDMARKS.halimbar, g = new THREE.Group(); g.name = 'halimbar'; faceRoad(g, net, L.x, L.z, (r) => r.n === 'Jalan Parakomando');
  const W = 9, D = 8, H = 6.8, fz = -D / 2, wall = mat(0xf5efe2), teal = mat(0x0f8b8d), white = mat(0xffffff);
  box(g, wall, W, H, D, 0, H / 2, 0); box(g, teal, W + 0.3, 0.5, D + 0.3, 0, H + 0.1, 0);
  // Etalase: rak putih penuh kemasan pakan
  const shelf = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#e9e6df'; c.fillRect(0, 0, w, h); const col = ['#e53935', '#8e24aa', '#fb8c00', '#43a047', '#fdd835', '#1e88e5', '#ec407a', '#00acc1'];
    for (let r = 0; r < 4; r++) { for (let i = 0; i < 20; i++) { const k = (i * 5 + r * 3) % 8, ph = 34 + ((i * 7 + r) % 3) * 6; c.fillStyle = col[k]; c.fillRect(8 + i * 25, (r + 1) * 62 - ph, 21, ph); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(12 + i * 25, (r + 1) * 62 - ph + 8, 13, 8); } c.fillStyle = '#fff'; c.fillRect(0, (r + 1) * 62, w, 5); }
  });
  const shop = new THREE.MeshLambertMaterial({ map: shelf, emissive: 0xffffff, emissiveMap: shelf, emissiveIntensity: 0 }); night.push(shop);
  add(g, new THREE.PlaneGeometry(W - 1, 2.6), shop, 0, 1.6, fz - 0.03, false).rotation.y = Math.PI;
  for (const x of [-4.2, -1, 1, 4.2]) box(g, white, 0.18, 3, 0.2, x, 1.5, fz - 0.06, false);
  box(g, mat(0x2b3a3c), 1.8, 2.5, 0.12, 0, 1.25, fz - 0.07, false);
  const glass = new THREE.MeshStandardMaterial({ color: 0x5f8796, roughness: 0.1, metalness: 0.4, emissive: 0xffe2a8, emissiveIntensity: 0 }); night.push(glass);
  for (const x of [-2.9, 0, 2.9]) box(g, glass, 1.7, 1.2, 0.1, x, 5.7, fz - 0.03, false);
  const awn = box(g, teal, W + 0.4, 0.12, 2, 0, 3.05, fz - 0.95); awn.rotation.x = 0.24;
  // Papan nama dengan jejak kaki hewan
  const board = canvasTex(1024, 190, (c, w, h) => {
    c.fillStyle = '#0f8b8d'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd54f';
    const paw = (x, y, k) => { c.beginPath(); c.ellipse(x, y + 14 * k, 26 * k, 21 * k, 0, 0, 7); for (const [dx, dy] of [[-30, -10], [-11, -28], [11, -28], [30, -10]]) { c.moveTo(x + dx * k + 10 * k, y + dy * k); c.ellipse(x + dx * k, y + dy * k, 9 * k, 13 * k, 0, 0, 7); } c.fill(); };
    paw(95, h / 2, 1.5); paw(w - 95, h / 2, 1.5);
    c.fillStyle = '#fff'; c.font = 'bold 92px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HALIMBAR PET SHOP', w / 2, h / 2 + 4, w - 340);
  });
  const boardM = new THREE.MeshLambertMaterial({ map: board, emissive: 0xffffff, emissiveMap: board, emissiveIntensity: 0 }); night.push(boardM);
  box(g, white, W + 0.2, 1.75, 0.25, 0, 4.15, fz - 0.15); add(g, new THREE.PlaneGeometry(W, 1.6), boardM, 0, 4.15, fz - 0.29, false).rotation.y = Math.PI;
  flatOn(g, new THREE.PlaneGeometry(W + 2, 3.4), paving(0xb8b3a8), 0, 0.115, fz - 1.7);
  // Karung pakan di depan toko
  const sacks = []; [[-3.6, 0xe53935], [-2.9, 0x43a047], [2.9, 0xfb8c00], [3.6, 0x1e88e5]].forEach(([x, color], i) => sacks.push({ geo: B(0.6, 0.9 + (i % 2) * 0.25, 0.4), color, x, y: 0.55, z: fz - 0.6 }));
  const m = new THREE.Mesh(mergeParts(sacks), vertexMat); m.castShadow = true; g.add(m);
  scene.add(g);
  return { polys: [rectPoly(g, 0, 0, W + 0.3, D + 0.3)], clear: [{ x: L.x, z: L.z, r: 17 }] };
}

export function buildPlaces(scene, net, night) {
  const all = [buildKapsul, buildRsud, buildPelabuhan, buildSwissbel, buildUnmus, buildHalimbar].map((f) => f(scene, net, night));
  return { polys: all.flatMap((p) => p.polys), clear: all.flatMap((p) => p.clear), palms: all.flatMap((p) => p.palms || []), decks: all.flatMap((p) => p.decks || []), update(dt) { for (const p of all) p.update?.(dt); } };
}
