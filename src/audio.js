// Efek suara (Web Audio, tanpa file) dan rekaman suara manusia (assets/voice). Tanpa musik.
import { GUIDE, clipPath } from './voice-lines.js';
import { createEngine, createPassers } from './engine-sound.js';

export function createAudio() {
  let ctx = null, master = null, fx = null, voiceBus = null, noise = null, engine = null, passers = null, hornNode = null, skid = null, wind = null, tyre = null, dirt = null, surf = null, leaves = null, crickets = null, hiss = null, patter = null, roof = null, wetTyre = null, wiper = null;
  let clock = 0, birdAt = 3;
  let muted = false, volume = 0.8;

  const loopNoise = (type, freq, q) => {
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(fx); src.start();
    return g;
  };
  const env = (g, peak, attack, decay, t = ctx.currentTime) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };
  const tone = (type, freq, peak, attack, decay, when = 0) => {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.connect(g).connect(fx);
    env(g, peak, attack, decay, t); o.start(t); o.stop(t + attack + decay + 0.05);
  };
  const hornPair = (f1, f2, gainVal) => {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const os = [f1, f2].map((f) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    g.gain.value = 0; lp.connect(g).connect(fx);
    return { g, os, gainVal };
  };
  const cricketLoop = () => { // beberapa jangkrik bersahutan, 4 detik berulang
    const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 4, sr), d = b.getChannelData(0), g = ctx.createGain(), s = ctx.createBufferSource();
    for (const [f, every, off, a] of [[4350, 0.5, 0.05, 1], [4780, 0.8, 0.31, 0.6], [3920, 1, 0.62, 0.45]])
      for (let c = off; c < 4; c += every) for (let p = 0; p < 4; p++) for (let i = 0, n = sr * 0.022, o = Math.round((c + p * 0.034) * sr); i < n; i++) d[(o + i) % d.length] += a * Math.sin(i / sr * f * 6.2832) * Math.sin(i / n * Math.PI) ** 2;
    s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(fx); s.start(); return g;
  };
  // Rintik: ribuan tetes acak, 3 detik berulang. low = ketukan di atap seng mobil, selain itu tetes di aspal dan daun.
  const dropLoop = (low) => {
    const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 3, sr), d = b.getChannelData(0), g = ctx.createGain(), s = ctx.createBufferSource();
    for (let k = 0; k < (low ? 420 : 1500); k++) {
      const o = Math.floor(Math.random() * d.length), f = low ? 260 + Math.random() * 900 : 1400 + Math.random() * 4200, a = Math.random() ** 3 * 0.9 + 0.08, tau = low ? 0.009 : 0.0035, n = Math.floor(sr * tau * 6);
      for (let i = 0; i < n; i++) d[(o + i) % d.length] += a * Math.exp(-i / sr / tau) * (Math.sin(i / sr * f * 6.2832) * 0.7 + (Math.random() - 0.5) * 0.6);
    }
    s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(fx); s.start(); return g;
  };
  const bird = (peak) => { // kicau pendek dari satu sisi
    const base = 2300 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5 ? 1.22 : 0.8, pan = ctx.createStereoPanner?.(), v = peak * (0.35 + Math.random() * 0.65);
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(fx); }
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * 0.15, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * up, t + 0.05); o.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.1);
      o.connect(g).connect(pan || fx); env(g, v, 0.012, 0.09, t); o.start(t); o.stop(t + 0.14);
    }
  };
  const ready = () => ctx && ctx.state === 'running';
  let paused = false;

  // Rekaman suara: diunduh sekali lalu disimpan; diputar bergantian supaya tidak saling memotong.
  const clips = new Map(), queue = [];
  let playing = null, turn = 0;
  const load = (url) => {
    if (!clips.has(url)) clips.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch((e) => { clips.delete(url); console.warn('suara', url, e); return null; }));
    return clips.get(url);
  };
  const stopVoice = () => {
    turn++; fx.gain.setTargetAtTime(1, ctx.currentTime, 0.25);
    if (playing) { const { src, g } = playing; g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); src.stop(ctx.currentTime + 0.15); playing = null; }
    for (const q of queue.splice(0)) q.resolve();
  };
  const next = async () => {
    if (playing || !queue.length) return;
    const item = queue[0], mine = turn, bufs = await Promise.all(item.urls.map(load));
    if (mine !== turn || playing || queue[0] !== item) return; // sudah dipotong ucapan lain
    queue.shift();
    const parts = bufs.filter(Boolean);
    if (!parts.length) { item.resolve(); return next(); }
    fx.gain.setTargetAtTime(0.45, ctx.currentTime, 0.08); // suara mesin mengecil saat ada yang bicara
    for (const b of parts) {
      await new Promise((r) => {
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.connect(g).connect(voiceBus);
        playing = { src, g }; src.onended = r; src.start();
      });
      if (mine !== turn) return item.resolve();
    }
    playing = null; item.resolve();
    if (!queue.length) fx.gain.setTargetAtTime(1, ctx.currentTime, 0.25);
    next();
  };

  return {
    get muted() { return muted; },
    unlock() {
      if (ctx) { if (!paused) ctx.resume(); return; }
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
      fx = ctx.createGain(); fx.connect(master);
      voiceBus = ctx.createGain(); voiceBus.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      engine = createEngine(ctx, fx, noise); passers = createPassers(ctx, fx, engine.boom);
      hornNode = hornPair(400, 500);
      skid = loopNoise('bandpass', 1900, 1.2);
      wind = loopNoise('bandpass', 420, 0.4);
      tyre = loopNoise('lowpass', 210, 0.5); dirt = loopNoise('bandpass', 1050, 0.5);
      surf = loopNoise('lowpass', 620, 0.3); leaves = loopNoise('bandpass', 2600, 0.3);
      crickets = cricketLoop();
      hiss = loopNoise('bandpass', 3400, 0.25); patter = dropLoop(false); roof = dropLoop(true); wetTyre = loopNoise('bandpass', 2300, 0.4); wiper = loopNoise('bandpass', 760, 1.4);
    },
    crank() { if (ctx) engine.crank(); }, // starter, lalu mesin hidup
    // Suara berkendara tiap frame. v: m/s.
    drive(dt, box, v, slip, offRoad, wet, sound) {
      if (!ready()) return;
      const t = ctx.currentTime, k = Math.min(1, Math.abs(v) / 25);
      engine.set(box, dt, sound);
      skid.gain.setTargetAtTime(Math.min(1, slip) * (offRoad ? 0.05 : 0.22) * (1 - 0.75 * wet), t, 0.05); // ban di jalan basah hampir tidak berdecit
      wetTyre.gain.setTargetAtTime(offRoad ? 0 : wet * k ** 1.3 * 0.2, t, 0.12); // desis air tergilas
      wind.gain.setTargetAtTime(k ** 2 * 0.2, t, 0.2);
      tyre.gain.setTargetAtTime(offRoad ? k * 0.35 : k * 0.5, t, 0.1);
      dirt.gain.setTargetAtTime(offRoad ? Math.min(1, k * 2.2) * (0.05 + Math.random() * 0.09) : 0, t, 0.04); // kerikil dan rumput tergilas
    },
    traffic(agents, car) { if (ready()) passers(agents, car); },
    // Hujan. cabin: terdengar dari dalam mobil (ketukan di atap); wipe 0..1: kecepatan wiper.
    rain(rain, cabin, wipe) {
      if (!ready()) return;
      const t = ctx.currentTime;
      hiss.gain.setTargetAtTime(rain ** 1.4 * (cabin ? 0.022 : 0.05), t, 0.4); patter.gain.setTargetAtTime(rain * (cabin ? 0.05 : 0.13), t, 0.4);
      roof.gain.setTargetAtTime(rain * (cabin ? 0.2 : 0.035), t, 0.3); wiper.gain.setTargetAtTime(cabin ? wipe ** 2 * 0.045 : 0, t, 0.03);
    },
    // near 0..1: 1 = petir dekat. Gemuruh panjang yang makin berat, dengan beberapa gelombang.
    thunder(near) {
      if (!ready()) return;
      const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = 5.5 - near * 1.5, v = 0.16 + 0.34 * near;
      src.buffer = noise; src.loop = true; src.playbackRate.value = 0.6; f.type = 'lowpass'; f.frequency.setValueAtTime(300 + 1500 * near, t); f.frequency.exponentialRampToValueAtTime(110, t + len * 0.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.05 + 0.3 * (1 - near));
      for (let k = 1; k < 5; k++) g.gain.exponentialRampToValueAtTime(v * (0.75 - k * 0.14) * (0.45 + Math.random() * 0.75), t + len * k * 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len); src.connect(f).connect(g).connect(fx); src.start(t); src.stop(t + len + 0.1);
    },
    // Suara sekitar: burung saat terang, jangkrik saat gelap, ombak di dekat air. night 0..1, shore: jarak ke air (m).
    ambience(dt, night, shore, v, rain = 0) { // hujan: burung dan jangkrik diam, daun lebih berisik
      if (!ready()) return;
      const t = ctx.currentTime, calm = 1 - 0.7 * Math.min(1, Math.abs(v) / 14); clock += dt;
      crickets.gain.setTargetAtTime(Math.max(0, night - 0.2) * 0.05 * calm * (1 - Math.min(1, rain * 1.5)), t, 0.5);
      leaves.gain.setTargetAtTime((0.006 + 0.004 * Math.sin(clock * 0.37) + 0.012 * rain) * calm, t, 0.5);
      const swell = 0.5 + 0.5 * Math.sin(clock * 0.75 + Math.sin(clock * 0.21) * 1.5);
      surf.gain.setTargetAtTime(Math.max(0, 1 - shore / 160) ** 2 * (0.05 + 0.2 * swell ** 2) * calm, t, 0.25);
      if (night < 0.5 && rain < 0.15 && clock > birdAt) { birdAt = clock + 2.5 + Math.random() * 7; bird(0.028 * calm); }
    },
    horn(on) { if (ready()) hornNode.g.gain.setTargetAtTime(on ? 0.12 : 0, ctx.currentTime, 0.015); },
    crash(strength) {
      if (!ready()) return;
      const s = Math.min(1, strength), src = ctx.createBufferSource(); src.buffer = noise;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = ctx.createGain(); src.connect(f).connect(g).connect(fx);
      env(g, 0.5 * s + 0.05, 0.005, 0.35); src.start(); src.stop(ctx.currentTime + 0.4);
      tone('sine', 55, 0.4 * s + 0.05, 0.005, 0.3);
    },
    bell() { if (ready()) { tone('sine', 880, 0.25, 0.005, 1.4); tone('sine', 1760, 0.06, 0.005, 0.8); tone('sine', 659, 0.22, 0.005, 1.6, 0.35); tone('sine', 1318, 0.05, 0.005, 0.9, 0.35); } },
    chime() { if (ready()) { tone('triangle', 784, 0.18, 0.005, 0.35); tone('triangle', 1047, 0.18, 0.005, 0.5, 0.12); } },
    npcHorn(dist) {
      if (!ready() || dist > 120) return;
      const h = hornPair(350, 440), t = ctx.currentTime, v = 0.09 * (1 - dist / 120);
      h.g.gain.setValueAtTime(0, t); h.g.gain.linearRampToValueAtTime(v, t + 0.02);
      h.g.gain.setValueAtTime(v, t + 0.35); h.g.gain.linearRampToValueAtTime(0, t + 0.4);
      h.os.forEach((o) => o.stop(t + 0.45));
    },
    // text: satu kalimat atau beberapa yang diucapkan bersambung. interrupt=false: menunggu giliran,
    // dan hanya pengumuman terbaru yang disimpan supaya tidak menumpuk.
    say(text, { voice = GUIDE, interrupt = true } = {}) {
      return new Promise((resolve) => {
        if (!ctx || muted) return resolve();
        if (interrupt) stopVoice(); else for (const q of queue.splice(playing ? 0 : 1)) q.resolve();
        queue.push({ urls: [].concat(text).map((t) => clipPath(voice, t)), resolve });
        next();
      });
    },
    setPaused(on) {
      paused = on;
      if (ctx) on ? ctx.suspend() : ctx.resume();
    },
    setMuted(b) { muted = b; if (master) master.gain.value = b ? 0 : volume; if (b && ctx) stopVoice(); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master && !muted) master.gain.value = volume; },
  };
}
