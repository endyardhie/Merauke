import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Weather } from '../src/weather.js';
import { CarPhysics } from '../src/car-physics.js';
import { loadSave } from '../src/save.js';
const run = (w, sec, dt = 0.1) => { const ev = []; for (let t = 0; t < sec; t += dt) { const e = w.update(dt); if (e.turn) ev.push(e.turn); if (e.thunder) ev.push('guntur'); } return ev; };

test('automatic weather starts dry, then showers come and go by themselves', () => {
  const w = new Weather('otomatis', () => 0.5);
  assert.equal(w.rain, 0);
  assert.deepEqual(run(w, 40).filter((e) => e !== 'guntur'), []);
  const turns = run(w, 900).filter((e) => e !== 'guntur');
  assert.deepEqual(turns.slice(0, 3), ['mulai', 'reda', 'mulai']);
});
test('choosing rain or clear holds until changed', () => {
  const w = new Weather('cerah'); run(w, 1200); assert.equal(w.rain, 0);
  w.setMode('hujan'); assert.ok(run(w, 20).includes('mulai')); assert.equal(w.rain, 1);
  run(w, 1200); assert.equal(w.rain, 1);
});
test('road stays wet for a while after the rain, then dries', () => {
  const w = new Weather('hujan'); run(w, 40); assert.equal(w.wet, 1);
  w.setMode('cerah'); run(w, 15); assert.equal(w.rain, 0); assert.ok(w.wet > 0.6, String(w.wet));
  run(w, 90); assert.equal(w.wet, 0);
});
test('thunder follows a flash, and only in heavy rain', () => {
  const w = new Weather('hujan'); let flashAt = null, gap = null;
  for (let t = 0; t < 120 && gap === null; t += 0.1) { const e = w.update(0.1); if (w.flash > 0.5) flashAt ??= t; if (e.thunder) gap = t - flashAt; }
  assert.ok(gap > 0.3 && gap < 5, String(gap));
  const dry = new Weather('cerah'); assert.ok(!run(dry, 600).includes('guntur'));
});

const stop = (wet) => { const c = new CarPhysics(0, 0, 0); c.speed = 20; c.wet = wet; while (c.speed > 0.05) c.step(1 / 60, { throttle: 0, brake: 1, steer: 0, handbrake: false }, false); return -c.z; };
test('wet road needs a longer but still manageable stopping distance', () => { const k = stop(1) / stop(0); assert.ok(k > 1.25 && k < 1.8, String(k)); });
test('tyres slide more in the wet', () => {
  const slide = (wet) => { const c = new CarPhysics(0, 0, 0); c.speed = 20; c.wet = wet; for (let i = 0; i < 40; i++) c.step(1 / 60, { throttle: 1, brake: 0, steer: 1, handbrake: false }, false); return Math.abs(c.lat); };
  assert.ok(slide(1) > slide(0) * 1.3);
});
test('weather choice is saved and bad values fall back to automatic', () => {
  assert.equal(loadSave({ getItem: () => '{"weather":"hujan"}' }).weather, 'hujan');
  assert.equal(loadSave({ getItem: () => '{"weather":"salju"}' }).weather, 'otomatis');
});
