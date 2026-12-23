import { test } from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { allClips, clipPath, pronounce, askLine, spokenPlace } from '../src/voice-lines.js';
import { LANDMARKS } from '../src/geo.js';
import { createAudio } from '../src/audio.js';

test('every spoken line has a recording', () => {
  const { roads } = JSON.parse(readFileSync(new URL('../data/merauke.json', import.meta.url)));
  const clips = allClips(roads, [...Object.values(LANDMARKS).map((l) => l.name), 'Tugu Libra']);
  assert.ok(clips.length > 300);
  const missing = clips.map((c) => clipPath(c.voice, c.text)).filter((f) => !existsSync(f) || statSync(f).size < 2000);
  assert.deepEqual(missing, []);
});
test('abbreviations and numbers are spelled the way they are said', () => {
  assert.equal(pronounce('Jalan Kaliweda 2 Gang 1'), 'Jalan Kaliweda dua Gang satu.');
  assert.equal(pronounce('Jalan Polder III'), 'Jalan Polder tiga.');
  assert.equal(pronounce('Jalan TMP Trikora'), 'Jalan Te Em Pe Trikora.');
  assert.match(askLine(spokenPlace('Jl. Biak')), /Jalan Biak/);
});

// Web Audio tiruan: tiap rekaman "selesai" saat finish() dipanggil.
function fakeAudio() {
  const started = [], ctx = class {
    state = 'running'; currentTime = 0; sampleRate = 10; destination = {};
    resume() {} suspend() {}
    node = () => { const p = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }); return { gain: p(), frequency: p(), Q: p(), playbackRate: p(), connect: (n) => n, start() {}, stop() {} }; };
    createGain = this.node; createBiquadFilter = this.node; createOscillator = this.node; createWaveShaper = this.node;
    createBuffer() { return { getChannelData: () => new Float32Array(20) }; }
    createBufferSource() { const n = this.node(); n.start = () => { if (n.buffer?.url) started.push(n); }; n.stop = () => n.onended?.(); return n; }
    async decodeAudioData(b) { return b; }
  };
  globalThis.AudioContext = ctx;
  globalThis.fetch = async (url) => ({ ok: true, arrayBuffer: async () => ({ url }) });
  return started;
}
const tick = () => new Promise((r) => setTimeout(r, 5));
const names = (s) => s.map((n) => n.buffer.url.split('/').pop());
test('announcements wait for their turn, newest one wins, and interrupt cuts in', async () => {
  const started = fakeAudio(), a = createAudio(); a.unlock();
  a.say('satu'); await tick();
  a.say('dua', { interrupt: false }); a.say('tiga', { interrupt: false }); await tick();
  assert.deepEqual(names(started), ['satu.mp3']);          // tidak memotong
  started[0].onended(); await tick();
  assert.deepEqual(names(started), ['satu.mp3', 'tiga.mp3']); // tidak hilang, yang terbaru saja
  a.say(['empat', 'lima']); await tick();
  assert.equal(names(started).at(-1), 'empat.mp3');         // langsung menyela
  started.at(-1).onended(); await tick();
  assert.equal(names(started).at(-1), 'lima.mp3');          // kalimat kedua menyambung
  started.at(-1).onended(); await tick();
  a.setMuted(true); a.say('enam'); await tick();
  assert.equal(names(started).at(-1), 'lima.mp3');
});
