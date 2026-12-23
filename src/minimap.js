// Minimap yang ikut berputar, dan peta penuh (utara di atas) yang bisa digeser/di-zoom.
const MPP = 4; // meter per piksel pada gambar dasar
// Lencana huruf berwarna (emoji tidak tampil sama di semua perangkat).
const ICON = { masjid: ['M', '#1b7f3b'], mopah: ['B', '#1565c0'], lampuSatu: ['L', '#00838f'], tugu: ['T', '#8d6e00'], noken: ['N', '#f2287a'], kapsul: ['K', '#6a4c93'], rsud: ['+', '#d32f2f'], pelabuhan: ['D', '#0d47a1'], swissbel: ['H', '#bf360c'], unmus: ['U', '#7d1f22'], halimbar: ['P', '#0f8b8d'], lampu: ['', '#263238'], pickup: ['!', '#ff8f00'], target: ['★', '#e64a19'] };
const ROAD_STYLE = (t) => {
  const b = t.replace('_link', '');
  if (['motorway', 'trunk', 'primary', 'secondary'].includes(b)) return ['#ffe9a8', 1];
  if (b === 'track') return ['#c9a77a', 0.6];
  if (b === 'service') return ['#d6d6d6', 0.5];
  return ['#f4f4f4', 0.8];
};

function drawBase(ctx, data, ox, oz, s) {
  const tx = (x) => (x - ox) * s, tz = (z) => (z - oz) * s;
  const poly = (p) => { ctx.beginPath(); ctx.moveTo(tx(p[0]), tz(p[1])); for (let i = 2; i < p.length; i += 2) ctx.lineTo(tx(p[i]), tz(p[i + 1])); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = '#b8c98f'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = '#7fb5d6'; for (const a of data.sea || []) poly(a.p);
  ctx.fillStyle = '#86bddc'; for (const a of data.water || []) poly(a.p);
  ctx.fillStyle = '#c3b9a8'; for (const b of data.buildings) poly(b.p);
  ctx.fillStyle = '#a7a7aa'; for (const a of data.aero || []) if (a.t !== 'runway') poly(a.p);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lines = (list, color, wf) => {
    ctx.strokeStyle = color;
    for (const r of list) {
      ctx.lineWidth = Math.max(1, r.w * s * wf);
      ctx.beginPath(); ctx.moveTo(tx(r.p[0]), tz(r.p[1]));
      for (let i = 2; i < r.p.length; i += 2) ctx.lineTo(tx(r.p[i]), tz(r.p[i + 1]));
      ctx.stroke();
    }
  };
  lines((data.aero || []).filter((a) => a.t === 'runway'), '#6c6c70', 1);
  const sorted = [...data.roads].sort((a, b) => ROAD_STYLE(a.t)[1] - ROAD_STYLE(b.t)[1]);
  for (const r of sorted) lines([r], ROAD_STYLE(r.t)[0], 1.6);
}

// Satu label per nama jalan: titik tengah ruas terpanjangnya.
function labelPoints(roads) {
  const best = new Map();
  for (const r of roads) {
    if (!r.n) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const L = Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]);
      const main = /primary|secondary|trunk|tertiary/.test(r.t) ? 1 : 0;
      const cur = best.get(r.n);
      if (!cur || main > cur.main || (main === cur.main && L > cur.L))
        best.set(r.n, { n: r.n.replace(/^Jalan /, 'Jl. '), x: (r.p[i] + r.p[i + 2]) / 2, z: (r.p[i + 1] + r.p[i + 3]) / 2, L, main });
    }
  }
  return [...best.values()];
}

export function createMinimap(canvas, data) {
  const { minX, maxX, minZ, maxZ } = data.bounds, pad = 400;
  const ox = minX - pad, oz = minZ - pad;
  const base = document.createElement('canvas');
  base.width = Math.ceil((maxX - minX + 2 * pad) / MPP); base.height = Math.ceil((maxZ - minZ + 2 * pad) / MPP);
  drawBase(base.getContext('2d'), data, ox, oz, 1 / MPP);
  const labels = labelPoints(data.roads);
  const ctx = canvas.getContext('2d');
  let full = false, view = { cx: 0, cz: 0, scale: 0.35 }, last = null;

  const fit = () => {
    const dpr = Math.min(devicePixelRatio, 2), r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  };

  // Gambar peta: pusat (cx,cz), skala px/m, rotasi (rad), lalu ikon & label tegak.
  function render(cx, cz, scale, rot, car, route, markers, labelMin) {
    const W = canvas.width, H = canvas.height;
    ctx.save();
    ctx.fillStyle = '#b8c98f'; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); ctx.rotate(rot); ctx.scale(scale * MPP, scale * MPP);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(base, -(cx - ox) / MPP, -(cz - oz) / MPP);
    if (route && route.length > 1) {
      ctx.strokeStyle = '#1e88ff'; ctx.lineWidth = 7 / (scale * MPP) * (W / 200 > 1.5 ? 1.5 : 1); ctx.lineJoin = 'round';
      ctx.beginPath();
      route.forEach(([x, z], i) => { const px = (x - cx) / MPP, pz = (z - cz) / MPP; i ? ctx.lineTo(px, pz) : ctx.moveTo(px, pz); });
      ctx.stroke();
    }
    ctx.restore();
    const c = Math.cos(rot), s = Math.sin(rot);
    const toScreen = (x, z) => { const dx = (x - cx) * scale, dz = (z - cz) * scale; return [W / 2 + dx * c - dz * s, H / 2 + dx * s + dz * c]; };
    const k = W / 200 > 1.5 ? 1.6 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(11 * k)}px system-ui, sans-serif`;
    ctx.lineWidth = 3 * k; ctx.strokeStyle = '#fffd'; ctx.fillStyle = '#233';
    for (const l of labels) {
      if (!l.main && scale < labelMin) continue;
      const [x, y] = toScreen(l.x, l.z);
      if (x < -40 || y < 0 || x > W + 40 || y > H) continue;
      ctx.strokeText(l.n, x, y); ctx.fillText(l.n, x, y);
    }
    ctx.font = `bold ${Math.round(11 * k)}px system-ui, sans-serif`;
    for (const m of markers) {
      let [x, y] = toScreen(m.x, m.z);
      if (!full) { // tempel ikon di tepi minimap bila di luar jangkauan
        const r = W / 2 - 14 * k, dx = x - W / 2, dy = y - H / 2, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d > r) { if (m.kind !== 'target') continue; x = W / 2 + dx / d * r; y = H / 2 + dy / d * r; }
      }
      const [txt, col] = ICON[m.kind] || ['•', '#333'];
      if (m.kind === 'lampu') { // lampu merah kecil
        ctx.fillStyle = col; ctx.fillRect(x - 3 * k, y - 7 * k, 6 * k, 14 * k);
        ['#ff3b30', '#ffcc00', '#34c759'].forEach((c, i) => { ctx.beginPath(); ctx.arc(x, y + (i - 1) * 4.2 * k, 1.8 * k, 0, 7); ctx.fillStyle = c; ctx.fill(); });
        continue;
      }
      ctx.beginPath(); ctx.arc(x, y, 8 * k, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = 2 * k; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + 0.5);
    }
    // mobil: segitiga ke arah hadap
    const [px, py] = toScreen(car.x, car.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(rot - car.heading); // segitiga "atas" = arah depan mobil
    ctx.fillStyle = '#e53935'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.moveTo(0, -9 * k); ctx.lineTo(6 * k, 7 * k); ctx.lineTo(0, 4 * k); ctx.lineTo(-6 * k, 7 * k); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // Peta penuh: geser dengan drag, zoom dengan roda/cubit.
  const pointers = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { if (full) { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); } });
  canvas.addEventListener('pointerup', (e) => { pointers.delete(e.pointerId); pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    if (!full || !pointers.has(e.pointerId)) return;
    const [lx, ly] = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const dpr = canvas.width / canvas.getBoundingClientRect().width;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) view.scale = Math.min(3, Math.max(0.08, view.scale * d / pinch));
      pinch = d; return;
    }
    view.cx -= (e.clientX - lx) * dpr / view.scale; view.cz -= (e.clientY - ly) * dpr / view.scale;
  });
  canvas.addEventListener('wheel', (e) => { if (full) { e.preventDefault(); view.scale = Math.min(3, Math.max(0.08, view.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); } }, { passive: false });

  fit(); addEventListener('resize', fit);
  return {
    get isFull() { return full; },
    setFull(on) {
      full = on; canvas.classList.toggle('full', on); fit();
      if (on && last) { view.cx = last.x; view.cz = last.z; view.scale = 0.35 * canvas.width / canvas.getBoundingClientRect().width; }
    },
    draw(car, route = null, markers = []) {
      last = car;
      if (full) render(view.cx, view.cz, view.scale, 0, car, route, markers, 0.6);
      else render(car.x, car.z, canvas.width / 2 / 400, car.heading, car, route, markers, 99);
    },
  };
}
