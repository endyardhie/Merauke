import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Collider, pushCircle } from '../src/collision.js';
import { pointInPolygon } from '../src/geometry.js';
const box = [0, 0, 10, 0, 10, 10, 0, 10];
test('collider pushes out of box', () => { const r = new Collider([box]).resolve(5, 0.5, 1); assert.ok(r.hit && r.z <= -1 + 1e-6, JSON.stringify(r)); assert.ok(Math.abs(r.nz + 1) < 1e-6); });
test('collider pushes circle touching edge', () => { const r = new Collider([box]).resolve(11.5, 5, 1.8); assert.ok(r.hit && Math.abs(r.x - 11.8) < 1e-6); });
test('collider free space', () => { const r = new Collider([box]).resolve(20, 20, 1); assert.ok(!r.hit && r.x === 20 && r.z === 20); });
test('pushCircle separates', () => { const r = pushCircle(0, 0, 1, 1, 0, 1); assert.ok(r.hit && Math.abs(r.x + 1) < 1e-6); });
test('pushCircle apart', () => assert.ok(!pushCircle(0, 0, 1, 5, 0, 1).hit));
test('a big sea polygon pushes a car deep inside back to the coast edge', () => {
  const sea = [-3800, 539, -2719, 1995, 177, 4600, -3800, 4600];
  const c = new Collider([sea]);
  const r = c.resolve(-2900, 2600, 1.6);
  assert.ok(r.hit);
  assert.ok(!pointInPolygon(r.x, r.z, sea));
});
