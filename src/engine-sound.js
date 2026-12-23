// Suara mesin diesel 4 silinder tanpa file audio. Rekaman pendek ledakan silinder dibuat sekali, lalu diputar
// secepat putaran mesin melewati filter tetap (badan knalpot & ruang mesin), jadi warna suaranya tidak ikut melengking.
import { mulberry32 } from './geometry.js';

const REF = 1500, FIRE = REF / 60 * 2;                     // 4 silinder 4-tak: 2 ledakan per putaran
const CYL = [1, 0.86, 1.08, 0.93], CYCLES = 26;            // tiap silinder sedikit berbeda: bunyi tidak rata seperti mesin asli

function loops(ctx) {
  const sr = ctx.sampleRate, gap = sr / FIRE, n = Math.round(gap * 4 * CYCLES), rnd = mulberry32(5);
  const bufs = [0, 1].map(() => ctx.createBuffer(1, n, sr)), [boom, knock] = bufs.map((b) => b.getChannelData(0)), m = boom.length;
  for (let k = 0; k < 4 * CYCLES; k++) {
    const at = Math.round(k * gap + (rnd() - 0.5) * gap * 0.05), amp = CYL[k % 4] * (0.9 + rnd() * 0.2);
    const T = sr * 0.00115, len = Math.min(m, Math.round(gap * 1.6)); let lp = 0;
    for (let i = 0; i < len; i++) { // tekanan gas buang: naik cepat, turun sambil bergema, ditambah semburan
      const x = i / T, j = (at + i) % m; lp += ((rnd() * 2 - 1) - lp) * 0.22;
      boom[j] += amp * (x * Math.exp(1 - x) - 0.5 * Math.exp(-x / 7) * Math.sin(x * 0.55) + lp * 0.7 * Math.exp(-x / 6));
    }
    for (const [off, a, d] of [[-0.09, 0.3, 0.0009], [0, 1, 0.0021], [0.46, 0.16, 0.0012]]) { // ketukan injeksi awal, utama, dan klep
      const s = Math.round(at + off * gap + m), L = Math.round(sr * d * 6), v = a * amp * (0.75 + rnd() * 0.5);
      for (let i = 0; i < L; i++) knock[(s + i) % m] += v * (rnd() * 2 - 1) * Math.exp(-i / (sr * d));
    }
  }
  let dc = 0; for (const v of boom) dc += v / m; for (let i = 0; i < m; i++) boom[i] -= dc;
  return { boom: bufs[0], knock: bufs[1] };
}

export function createEngine(ctx, out, noise) {
  const { boom, knock } = loops(ctx);
  const filt = (type, freq, q = 0.7, gain = 0) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; if (gain) f.gain.value = gain; return f; };
  const amp = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const loop = (buffer, at = 0) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(0, at); return s; };
  const chain = (...n) => n.reduce((a, b) => (a.connect(b), b));

  const drive = ctx.createWaveShaper(), curve = new Float32Array(257);
  for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 1.8 + 0.12) - Math.tanh(0.12); }
  drive.curve = curve;
  const bus = amp(1), lpEx = filt('lowpass', 500, 0.6), gEx = amp(), gKn = amp(), gIn = amp(), gTu = amp(), fIn = filt('bandpass', 500, 0.6);
  const sEx = loop(boom), sKn = loop(knock), sIn = loop(noise), turbo = ctx.createOscillator();
  chain(sEx, amp(0.6), filt('highpass', 60, 0.6), filt('peaking', 240, 1.3, 6), filt('peaking', 520, 1.4, 7), filt('peaking', 980, 1.6, 5), drive, lpEx, gEx, bus); // knalpot
  chain(sKn, filt('peaking', 1150, 1.4, 7), filt('bandpass', 1900, 0.55), gKn, bus);                                                       // ketukan mesin
  chain(sIn, fIn, gIn, bus);                                                                                                               // udara masuk
  turbo.type = 'sine'; chain(turbo, gTu, bus); turbo.start();
  bus.connect(out);

  let boost = 0, load = 0, last = 1;
  const puff = (freq, peak, dur, type = 'highpass') => { // desis katup turbo / hentakan halus gigi
    const t = ctx.currentTime, s = loop(noise, Math.random()), g = amp(0);
    chain(s, filt(type, freq, 0.7), g, bus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.stop(t + dur + 0.05);
  };
  return {
    // box: Gearbox (rpm, load, gear, shifting); sound: watak mesin dari shop.js
    set(box, dt, { pitch, knock: tick, turbo: spool }) {
      const t = ctx.currentTime, r = box.rpm / REF, k = Math.min(1, box.rpm / 3600), was = boost;
      load += (box.load - load) * (1 - Math.exp(-dt * 11));
      boost += (box.load * Math.max(0, k - 0.3) * 1.45 - boost) * (1 - Math.exp(-dt * (box.load > 0.2 ? 2.2 : 7)));
      const wob = 1 + (Math.random() - 0.5) * 0.012 * (1.3 - k); // putaran langsam sedikit goyah
      for (const s of [sEx, sKn]) s.playbackRate.setTargetAtTime(r * pitch * wob, t, 0.025);
      lpEx.frequency.setTargetAtTime(520 + 500 * k + 2300 * load * (0.35 + k), t, 0.05);
      gEx.gain.setTargetAtTime(0.125 + 0.05 * k + 0.13 * load, t, 0.05);
      gKn.gain.setTargetAtTime((0.12 + 0.03 * k + 0.13 * load) * tick, t, 0.05);
      fIn.frequency.setTargetAtTime(280 + box.rpm * 0.22, t, 0.05); gIn.gain.setTargetAtTime(0.006 + 0.09 * load * k, t, 0.06);
      turbo.frequency.setTargetAtTime(1500 + 3600 * boost, t, 0.06); gTu.gain.setTargetAtTime(0.0055 * boost * boost * spool, t, 0.06);
      if (box.gear !== last) { const up = box.gear > last; last = box.gear; puff(150, up ? 0.16 : 0.09, 0.13, 'lowpass'); if (up && spool && was > 0.35) puff(2600, 0.03 * was, 0.22); }
    },
    // Dinyalakan: starter berputar, lalu mesin hidup.
    crank() {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = amp(0), f = filt('bandpass', 900, 0.8);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(205, t + 0.7);
      chain(o, f, g, out); o.start(t);
      for (let i = 0; i < 6; i++) { g.gain.setTargetAtTime(0.2, t + i * 0.115, 0.012); g.gain.setTargetAtTime(0.07, t + i * 0.115 + 0.06, 0.02); }
      g.gain.setTargetAtTime(0, t + 0.7, 0.03); o.stop(t + 1);
      bus.gain.setValueAtTime(0, t); bus.gain.setValueAtTime(0, t + 0.62); bus.gain.linearRampToValueAtTime(1.7, t + 0.8); bus.gain.setTargetAtTime(1, t + 0.95, 0.25);
    },
    boom,
  };
}

// Kendaraan lain yang lewat: tiga terdekat terdengar dari arahnya, dengan nada naik-turun saat mendekat dan menjauh.
export function createPassers(ctx, out, boom) {
  const RANGE = 55, voices = Array.from({ length: 3 }, () => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.() ?? null;
    s.buffer = boom; s.loop = true; f.type = 'lowpass'; g.gain.value = 0;
    s.connect(f).connect(g); if (p) g.connect(p).connect(out); else g.connect(out);
    s.start(0, Math.random()); return { s, f, g, p, ag: null };
  });
  const near = [];
  return (agents, car) => {
    near.length = 0;
    for (const a of agents) if (a.alive && !a.kind.edge) { a.far = Math.hypot(a.x - car.x, a.z - car.z); if (a.far < RANGE) near.push(a); }
    near.sort((a, b) => a.far - b.far); near.length = Math.min(near.length, voices.length);
    const t = ctx.currentTime, c = Math.cos(car.heading), sn = Math.sin(car.heading);
    for (const v of voices) if (v.ag && !near.includes(v.ag)) v.ag = null;
    for (const a of near) if (!voices.some((v) => v.ag === a)) { const v = voices.find((q) => !q.ag); if (v) v.ag = a; }
    for (const { s, f, g, p, ag } of voices) {
      if (!ag) { g.gain.setTargetAtTime(0, t, 0.08); continue; }
      const dx = (ag.x - car.x) / (ag.far || 1), dz = (ag.z - car.z) / (ag.far || 1), size = ag.r > 2.5 ? 0.62 : 1;
      const away = (-Math.sin(ag.h) * ag.v + sn * car.speed) * dx + (-Math.cos(ag.h) * ag.v + c * car.speed) * dz; // m/s menjauh
      s.playbackRate.setTargetAtTime((ag.bike ? 1.5 + ag.v * 0.16 : (0.62 + ag.v * 0.075) * size) * 340 / (340 + away), t, 0.06);
      f.frequency.setTargetAtTime((ag.bike ? 2600 : 900) * (1 - 0.6 * ag.far / RANGE), t, 0.1);
      g.gain.setTargetAtTime((ag.bike ? 0.13 : 0.17) * (1 - ag.far / RANGE) ** 2 * (0.45 + Math.min(1, ag.v / 8) * 0.55), t, 0.08);
      p?.pan.setTargetAtTime((dx * c - dz * sn) * 0.75, t, 0.08);
    }
  };
}
