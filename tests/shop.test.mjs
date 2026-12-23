import { test } from 'node:test'; import assert from 'node:assert/strict';
import { SHOP, owns, take, wealth, item } from '../src/shop.js';
import { loadSave } from '../src/save.js';
import { CarPhysics } from '../src/car-physics.js';
const from = (o) => loadSave({ getItem: () => JSON.stringify(o) });

test('buying takes the money once, equips the item, and never charges again', () => {
  const s = from({ money: 50000 }), p = item('vehicle', 'motor').price;
  assert.equal(take(s, 'vehicle', 'motor'), 'beli'); assert.equal(s.money, 50000 - p); assert.equal(s.vehicle, 'motor');
  assert.equal(take(s, 'vehicle', 'pikap'), 'pakai'); assert.equal(s.vehicle, 'pikap');
  assert.equal(take(s, 'vehicle', 'motor'), 'pakai'); assert.equal(s.money, 50000 - p);
});
test('not enough money changes nothing', () => {
  const s = from({ money: 100 }), before = JSON.stringify(s);
  assert.equal(take(s, 'vehicle', 'truk'), 'kurang'); assert.equal(JSON.stringify(s), before);
});
test('each kind has exactly one free starting item and unique ids', () => {
  for (const [kind, list] of Object.entries(SHOP)) { assert.equal(list.filter((i) => i.price === 0).length, 1, kind); assert.equal(new Set(list.map((i) => i.id)).size, list.length); assert.ok(owns(from({}), kind, list.find((i) => !i.price).id)); }
});
test('spending never lowers leaderboard wealth', () => {
  const s = from({ money: 200000 }), w = wealth(s); take(s, 'vehicle', 'truk'); take(s, 'paint', 'merah'); take(s, 'wheel', 'emas');
  assert.ok(s.money < 200000); assert.equal(wealth(s), w);
});
test('tampered or outdated saves fall back safely', () => {
  const s = from({ owned: ['vehicle:motor', 'vehicle:motor', 'vehicle:roket', 5], vehicle: 'truk', paint: 'motor', wheel: 'emas' });
  assert.deepEqual(s.owned, ['vehicle:motor']); assert.equal(s.vehicle, 'pikap'); assert.equal(s.paint, 'perak'); assert.equal(s.wheel, 'standar');
  assert.deepEqual(from({ owned: 'x' }).owned, []);
  const a = loadSave(undefined); a.owned.push('x'); assert.deepEqual(loadSave(undefined).owned, []);
});
test('every vehicle drives: motor quickest, truck slowest, all reach near their top speed in 5th gear', () => {
  const v3 = {};
  for (const spec of SHOP.vehicle) {
    const c = new CarPhysics(0, 0, 0, spec), run = (n) => { for (let i = 0; i < n; i++) c.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: false }, false); };
    run(180); v3[spec.id] = c.speed; run(1200);
    assert.ok(c.speed > spec.max * 0.93 && c.speed <= spec.max + 0.01, spec.id + c.speed); assert.equal(c.box.gear, 5, spec.id);
  }
  assert.ok(v3.motor > v3.pikap && v3.pikap > v3.truk);
});
