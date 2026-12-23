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
import { wallEdges } from '../src/geometry.js';
test('wallEdges orients every wall so triangle (a,b,b+h) faces outward', () => {
  for (const p of [[0, 0, 10, 0, 10, 10, 0, 10], [0, 0, 0, 10, 10, 10, 10, 0]]) {
    for (const [ax, az, bx, bz, nx, nz] of wallEdges(p)) {
      const ex = bx - ax, ez = bz - az, h = 3;
      const gx = -ez * h, gz = ex * h; // (b-a) × (bh-a)
      const mx = (ax + bx) / 2 - 5, mz = (az + bz) / 2 - 5;
      assert.ok(gx * mx + gz * mz > 0, 'geometric normal outward');
      assert.ok(nx * mx + nz * mz > 0, 'shading normal outward');
    }
  }
});
test('ribbon road coords: side -1/1, running length in meters, half width', () => {
  const { road } = ribbon([0, 0, 3, 4, 3, 10], 8);
  assert.deepEqual([...road], [-1, 0, 4, 1, 0, 4, -1, 5, 4, 1, 5, 4, -1, 11, 4, 1, 11, 4]);
});
