import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Gearbox, IDLE, REDLINE } from '../src/gearbox.js';
import { CarPhysics } from '../src/car-physics.js';
const IN = (o = {}) => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...o });
const drive = (c, sec, i, each) => { for (let k = 0; k < sec * 60; k++) { c.step(1 / 60, i, false); each?.(c.box); } };

test('full throttle climbs through all five gears and revs drop at every upshift', () => {
  const c = new CarPhysics(0, 0, 0), seen = [1], drops = []; let peak = 0;
  drive(c, 10, IN({ throttle: 1 }), (b) => {
    assert.ok(b.rpm >= IDLE - 50 && b.rpm <= REDLINE, String(b.rpm));
    if (b.gear !== seen.at(-1)) { seen.push(b.gear); peak = b.rpm; }
    else if (peak && !b.shifting) { drops.push(peak - b.rpm); peak = 0; }
  });
  assert.deepEqual(seen, [1, 2, 3, 4, 5]);
  assert.ok(drops.length === 4 && drops.every((d) => d > 300), String(drops));
});
test('power is cut while the gear changes', () => {
  const c = new CarPhysics(0, 0, 0); let cut = 0;
  drive(c, 3, IN({ throttle: 1 }), (b) => { if (b.shifting) { cut++; assert.ok(b.pull < 0.5); assert.ok(b.load < 0.5); } });
  assert.ok(cut > 5);
});
test('gentle throttle shifts up earlier than full throttle', () => {
  const at = (t) => { const c = new CarPhysics(0, 0, 0); let v = 0; drive(c, 20, IN({ throttle: t }), (b) => { if (!v && b.gear === 2) v = c.speed; }); return v; };
  assert.ok(at(0.4) > 0 && at(0.4) < at(1));
});
test('steady speed never hunts between gears', () => {
  for (const t of [0, 0.3, 0.6, 1]) for (let v = 1; v <= 25; v += 0.5) {
    const b = new Gearbox(); for (let i = 0; i < 300; i++) b.step(1 / 60, v, t);
    const g = b.gear; let changes = 0;
    for (let i = 0; i < 300; i++) { b.step(1 / 60, v, t); if (b.gear !== g) changes++; }
    assert.equal(changes, 0, `v=${v} t=${t}`);
  }
});
test('braking to a stop returns to first gear at idle; reverse shows R', () => {
  const c = new CarPhysics(0, 0, 0); c.speed = 25; drive(c, 1, IN({ throttle: 1 }));
  drive(c, 2.8, IN({ brake: 1 })); drive(c, 2, IN());
  assert.equal(c.box.label, 'D1'); assert.ok(Math.abs(c.box.rpm - IDLE) < 60, String(c.box.rpm));
  drive(c, 2, IN({ brake: 1 })); assert.equal(c.box.label, 'R'); assert.ok(c.box.rpm > IDLE + 500);
});
