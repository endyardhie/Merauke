// Efek suara (Web Audio, tanpa file) dan rekaman suara manusia (assets/voice). Tanpa musik.
import { GUIDE, clipPath } from './voice-lines.js';

export function createAudio() {
  let ctx = null, master = null, fx = null, voiceBus = null, noise = null, engine = null, hornNode = null, skid = null, wind = null;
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
      // mesin: dua gergaji + lowpass
      const eg = ctx.createGain(); eg.gain.value = 0;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = o2.type = 'sawtooth';
      o1.connect(lp); o2.connect(lp); lp.connect(eg).connect(fx); o1.start(); o2.start();
      engine = { eg, lp, o1, o2 };
      hornNode = hornPair(400, 500);
      skid = loopNoise('bandpass', 1900, 1.2);
      wind = loopNoise('bandpass', 420, 0.4);
    },
    setEngine(speedRatio, throttle) {
      if (!ready()) return;
      const t = ctx.currentTime, f = 38 + 120 * Math.min(1, Math.abs(speedRatio)) + 12 * throttle;
      engine.o1.frequency.setTargetAtTime(f, t, 0.08); engine.o2.frequency.setTargetAtTime(f * 1.51, t, 0.08);
      engine.lp.frequency.setTargetAtTime(300 + 600 * throttle + 400 * Math.abs(speedRatio), t, 0.1);
      engine.eg.gain.setTargetAtTime(0.045 + 0.05 * throttle, t, 0.1);
    },
    horn(on) { if (ready()) hornNode.g.gain.setTargetAtTime(on ? 0.12 : 0, ctx.currentTime, 0.015); },
    skid(amount) { if (ready()) skid.gain.setTargetAtTime(Math.min(1, amount) * 0.22, ctx.currentTime, 0.05); },
    wind(speedRatio) { if (ready()) wind.gain.setTargetAtTime(Math.min(1, speedRatio) ** 2 * 0.25, ctx.currentTime, 0.2); },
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
