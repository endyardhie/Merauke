// Tekstur prosedural (dibuat saat memuat, tanpa unduhan): aspal, rumput, tanah, beton, atap seng, fasad, daun.
import * as THREE from 'three';
import { mulberry32 } from './geometry.js';

// Derau halus yang bersambung di tepi (tileable), nilai 0..1. `cells` = jumlah gelombang per sisi.
export function tileNoise(size, cells, octaves, seed) {
  const out = new Float32Array(size * size), rnd = mulberry32(seed);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves && cells <= size; o++, cells *= 2, amp /= 2) {
    const g = Float32Array.from({ length: cells * cells }, rnd), k = cells / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * cells, r1 = (y0 + 1) % cells * cells;
      for (let x = 0; x < size; x++) {
        const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
        const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * sx, b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    }
    sum += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

const finish = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
// px(i, x, y) → [r, g, b] 0..1
function dataTex(size, px, srgb = true) {
  const d = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { const c = px(i, i % size, Math.floor(i / size)); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.max(0, Math.min(255, c[k] * 255)); d[i * 4 + 3] = 255; }
  return finish(new THREE.DataTexture(d, size, size), srgb);
}
function normalTex(h, size, strength) {
  const at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  return dataTex(size, (i, x, y) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(dx, dy, 1);
    return [dx / l * 0.5 + 0.5, dy / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5];
  }, false);
}
function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  return finish(new THREE.CanvasTexture(c), srgb);
}

// Derau besar abu-abu, dipakai shader untuk variasi warna skala puluhan meter.
export const macroTex = () => { const n = tileNoise(256, 4, 5, 5), m = tileNoise(256, 16, 4, 6); return dataTex(256, (i) => [n[i], m[i], 0], false); };

export function asphaltTex() {
  const S = 512, grain = tileNoise(S, 128, 3, 11), blot = tileNoise(S, 4, 5, 12), crack = tileNoise(S, 5, 5, 13), rnd = mulberry32(14);
  const h = new Float32Array(S * S);
  const map = dataTex(S, (i) => {
    const line = Math.max(0, 1 - Math.abs(crack[i] - 0.5) / 0.006) * (blot[i] > 0.52 ? 0.45 : 0), stone = rnd();
    h[i] = grain[i] * 0.7 + stone * 0.3 - line;
    const v = (0.62 + (grain[i] - 0.5) * 0.35 + (stone > 0.93 ? 0.22 : (stone - 0.5) * 0.12) + (blot[i] - 0.5) * 0.35) * (1 - line);
    return [v, v, v * 0.985];
  });
  return { map, normalMap: normalTex(h, S, 1.6) };
}

export const dirtTex = () => {
  const S = 512, n = tileNoise(S, 8, 6, 21), f = tileNoise(S, 128, 2, 22), rnd = mulberry32(23);
  return dataTex(S, (i) => { const v = 0.55 + (n[i] - 0.5) * 0.6 + (f[i] - 0.5) * 0.3 + (rnd() > 0.985 ? 0.2 : 0); return [v * 1.02, v * 0.9, v * 0.74]; });
};

export const concreteTex = () => {
  const S = 256, n = tileNoise(S, 4, 6, 31), f = tileNoise(S, 64, 2, 32);
  return dataTex(S, (i) => { const v = 0.78 + (n[i] - 0.5) * 0.5 + (f[i] - 0.5) * 0.12; return [v, v, v * 0.97]; });
};

// Rumput dilihat dari atas: ribuan helai pendek di atas dasar tanah hijau tua.
export const grassTex = () => canvas(512, 512, (g, S) => {
  const r = mulberry32(41);
  g.fillStyle = '#4d5e2a'; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 15000; i++) {
    const x = r() * S, y = r() * S, a = r() * 6.283, L = 5 + r() * 11, dry = r() < 0.16;
    g.strokeStyle = `hsl(${dry ? 48 + r() * 10 : 74 + r() * 26} ${dry ? 34 : 34 + r() * 18}% ${dry ? 40 + r() * 14 : 19 + r() * 24}%)`;
    g.lineWidth = 0.8 + r() * 1.3;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { // sambung di tepi
      if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * L * 0.5 + r() * 2, y + oy + Math.sin(a) * L * 0.5, x + ox + Math.cos(a + 0.35) * L, y + oy + Math.sin(a + 0.35) * L); g.stroke();
    }
  }
});

// Atap seng bergelombang: u melintang gelombang, v searah aliran air. Satu ubin = 1,6 m.
export function zincTex() {
  const S = 256, stain = tileNoise(S, 4, 5, 51), h = new Float32Array(S * S);
  const streak = tileNoise(S, 32, 3, 52);
  const map = dataTex(S, (i, x, y) => {
    const w = Math.sin(x / S * Math.PI * 2 * 12) * 0.5 + 0.5, seam = y < 3 ? 1 : 0;
    h[i] = w - seam * 0.8;
    const s = streak[(Math.floor(y / 6) % S) * S + x], v = 0.72 + w * 0.2 + (stain[i] - 0.5) * 0.35 + (s - 0.5) * 0.18 - seam * 0.25, rust = Math.max(0, stain[i] - 0.62) * 2.2;
    return [v, v * (1 - rust * 0.35), v * (1 - rust * 0.6)];
  });
  return { map, normalMap: normalTex(h, S, 2.4) };
}

// Fasad 1 petak (3 m × 1 lantai): plester bernoda + jendela. variant 0 = kaca dua daun, 1 = jalusi/nako.
export function facadeTex(variant) {
  const S = 256, n = tileNoise(S, 4, 6, 61 + variant), f = tileNoise(S, 64, 2, 63), u = S / 64;
  const plaster = document.createElement('canvas'); plaster.width = plaster.height = S;
  const pg = plaster.getContext('2d'), im = pg.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = 255 * Math.min(1, 0.9 + (n[i] - 0.5) * 0.18 + (f[i] - 0.5) * 0.07); im.data.set([v, v * 0.99, v * 0.97, 255], i * 4); }
  pg.putImageData(im, 0, 0);
  const X = 16, Y = 13, W = 32, H = variant ? 26 : 30; // kotak jendela (satuan 1/64)
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x * u, y * u, w * u, h * u); };
  const panes = variant ? [[X + 2, Y + 2, W - 4, H - 4]] : [[X + 2, Y + 2, W / 2 - 3, H - 4], [X + W / 2 + 1, Y + 2, W / 2 - 3, H - 4]];
  const map = canvas(S, S, (g) => {
    g.drawImage(plaster, 0, 0);
    const drip = g.createLinearGradient(0, (Y + H + 2) * u, 0, S); drip.addColorStop(0, 'rgba(70,62,50,.32)'); drip.addColorStop(1, 'rgba(70,62,50,0)');
    g.fillStyle = drip; g.fillRect((X - 1) * u, (Y + H + 2) * u, (W + 2) * u, S);          // noda air di bawah ambang
    rect(g, 'rgba(0,0,0,.35)', X - 1, Y - 1, W + 3, H + 3);                                  // bayangan relung
    rect(g, variant ? '#6d5236' : '#e9e7e0', X, Y, W, H);                                    // kusen
    for (const [x, y, w, h] of panes) {
      const k = g.createLinearGradient(x * u, y * u, (x + w) * u, (y + h) * u); k.addColorStop(0, '#26313a'); k.addColorStop(0.5, '#3d4b55'); k.addColorStop(1, '#1b242b');
      g.fillStyle = k; g.fillRect(x * u, y * u, w * u, h * u);
      if (variant) for (let s = 0; s < h; s += 3) { rect(g, '#8fa0a8', x, y + s, w, 0.6); rect(g, 'rgba(0,0,0,.45)', x, y + s + 0.6, w, 0.7); }
      else { rect(g, 'rgba(226,216,196,.5)', x, y, w * 0.34, h); rect(g, 'rgba(0,0,0,.4)', x, y, w, 1.2); } // tirai + bayangan atas
    }
    rect(g, '#cfcabf', X - 2, Y + H, W + 4, 2.4); rect(g, 'rgba(0,0,0,.4)', X - 2, Y + H + 2.4, W + 4, 1); // ambang
  });
  const glow = canvas(S, S, (g) => {
    rect(g, '#000', 0, 0, 64, 64);
    for (const [x, y, w, h] of panes) { const k = g.createRadialGradient((x + w / 2) * u, (y + h * 0.3) * u, 2, (x + w / 2) * u, (y + h / 2) * u, h * u); k.addColorStop(0, '#fff'); k.addColorStop(1, '#6b5a40'); g.fillStyle = k; g.fillRect(x * u, y * u, w * u, h * u); }
  });
  // G = kekasaran: kaca mengilap memantulkan langit, plester kasar.
  const rough = canvas(S, S, (g) => { rect(g, '#00eb00', 0, 0, 64, 64); for (const p of panes) rect(g, variant ? '#005a00' : '#001400', ...p); }, false);
  return { map, glow, rough };
}

// Atlas pohon 2:1 — kiri: gugus daun (alfa), kanan atas: kulit kayu, kanan bawah: putih polos. Diwarnai lewat warna verteks.
export const leafTex = () => {
  const t = canvas(512, 256, (g) => {
    const r = mulberry32(71);
    for (let i = 0; i < 150; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 98, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, L = 11 + r() * 11, v = 120 + (i / 150) * 105 + r() * 30;
      g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.8);
      g.fillStyle = `rgb(${v},${v},${v * 0.86})`; g.beginPath(); g.ellipse(0, 0, L, L * 0.4, 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(60,60,40,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke();
      g.restore();
    }
    g.fillStyle = '#b9b2a6'; g.fillRect(264, 0, 248, 128);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,30,20' : '235,225,205'},${r() * 0.35})`; g.fillRect(264 + r() * 248, r() * 118, 1 + r() * 4, 10 + r() * 50); }
    g.fillStyle = '#fff'; g.fillRect(264, 128, 248, 128);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};

// Riak air (normal map).
export const waterNormal = () => normalTex(tileNoise(256, 8, 5, 81), 256, 5);

// Bayangan sentuh lembut di bawah kendaraan.
export const blobTex = () => canvas(64, 128, (g, w, h) => {
  g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(12, 14, w - 24, h - 28);
});
export const glowTex = () => canvas(64, 64, (g) => {
  const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.18, 'rgba(255,240,210,.55)'); k.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = k; g.fillRect(0, 0, 64, 64);
});
