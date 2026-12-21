import { test } from 'node:test'; import assert from 'node:assert/strict';
import { CarPhysics, clampToBounds } from '../src/car-physics.js';
const IN = (o = {}) => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...o });
const run = (c, n, i, off = false) => { for (let k = 0; k < n; k++) c.step(1 / 60, i, off); };

test('accelerates to ~90 km/h', () => { const c = new CarPhysics(0, 0, 0); run(c, 600, IN({ throttle: 1 })); assert.ok(c.speed > 24 && c.speed <= 25.01, c.speed); });
test('forward is -z at heading 0', () => { const c = new CarPhysics(0, 0, 0); run(c, 60, IN({ throttle: 1 })); assert.ok(c.z < -1 && Math.abs(c.x) < 0.01); });
test('no rotation when stopped', () => { const c = new CarPhysics(0, 0, 0); c.step(1 / 60, IN({ steer: 1 }), false); assert.equal(c.heading, 0); });
test('brakes from 90 to 0 within 4 s', () => { const c = new CarPhysics(0, 0, 0); c.speed = 25; run(c, 240, IN({ brake: 1 })); assert.ok(c.speed <= 0.01, c.speed); });
test('brake when stopped reverses, capped at 6 m/s', () => { const c = new CarPhysics(0, 0, 0); run(c, 600, IN({ brake: 1 })); assert.ok(c.speed < -5 && c.speed >= -6.01); });
test('offroad caps at 14 m/s', () => { const c = new CarPhysics(0, 0, 0); run(c, 600, IN({ throttle: 1 }), true); assert.ok(c.speed <= 14.01); });
test('handbrake raises slip', () => { const c = new CarPhysics(0, 0, 0); c.speed = 20; run(c, 30, IN({ steer: 1, handbrake: true })); assert.ok(c.slip > 0.3, c.slip); });
test('normal turn keeps slip low', () => { const c = new CarPhysics(0, 0, 0); c.speed = 8; run(c, 30, IN({ steer: 0.5, throttle: 0.3 })); assert.ok(c.slip < 0.2, c.slip); });
test('huge dt is clamped', () => { const c = new CarPhysics(0, 0, 0); c.speed = 25; c.step(10, IN({ throttle: 1 }), false); assert.ok(Math.abs(c.z) < 25 * 0.25 + 1 && Number.isFinite(c.speed)); });
test('hit head-on kills most speed', () => { const c = new CarPhysics(0, 0, 0); c.speed = 20; c.applyHit(0, 1); assert.ok(c.speed < 5); });
test('clampToBounds', () => assert.deepEqual(clampToBounds(9999, -9999), [2780, -1980]));
test('step calls the collision resolver after every substep', () => {
  const c = new CarPhysics(0, 0, 0); c.speed = 25;
  let calls = 0;
  c.step(0.25, { throttle: 1, brake: 0, steer: 0, handbrake: false }, false, (car) => { calls++; if (car.z < -3) car.z = -3; });
  assert.equal(calls, 15);
  assert.ok(c.z >= -3.5, String(c.z)); // wall at z=-3 not tunnelled
});
