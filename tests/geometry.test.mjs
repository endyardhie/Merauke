import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ribbon, pointInPolygon, polygonArea, distToPolyline } from '../src/geometry.js';

test('ribbon straight segment', () => {
  const r = ribbon([0, 0, 10, 0], 4);
  assert.equal(r.positions.length, 4 * 3);
  for (let i = 0; i < 4; i++) { assert.equal(r.positions[i * 3 + 1], 0); assert.ok(Math.abs(Math.abs(r.positions[i * 3 + 2]) - 2) < 1e-6); }
  assert.equal(r.indices.length, 6);
});
test('ribbon faces up (left vertex north when heading east)', () => {
  const r = ribbon([0, 0, 10, 0], 4);
  assert.ok(r.positions[2] < 0); // vertex 0 = kiri = utara (-z)
});
test('ribbon miter capped', () => {
  const r = ribbon([0, 0, 10, 0, 0, 0.1], 4);
  for (let i = 0; i < r.positions.length; i += 3) {
    const d = Math.hypot(r.positions[i] - 10, r.positions[i + 2]);
    if (Math.abs(r.positions[i] - 10) < 9) assert.ok(d <= 8 + 1e-6 || r.positions[i] < 1);
  }
});
test('pointInPolygon', () => {
  assert.ok(pointInPolygon(1, 1, [0, 0, 2, 0, 2, 2, 0, 2]));
  assert.ok(!pointInPolygon(3, 1, [0, 0, 2, 0, 2, 2, 0, 2]));
});
test('polygonArea', () => assert.equal(polygonArea([0, 0, 2, 0, 2, 2, 0, 2]), 4));
test('distToPolyline', () => assert.equal(distToPolyline(5, 3, [0, 0, 10, 0]), 3));
