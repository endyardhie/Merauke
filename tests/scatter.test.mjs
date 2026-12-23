import { test } from 'node:test'; import assert from 'node:assert/strict';
import { scatter } from '../src/scatter.js';
import { pointInPolygon, distToPolyline } from '../src/geometry.js';

const d = {
  bounds: { minX: -3200, maxX: 2800, minZ: -2000, maxZ: 4000 },
  roads: [{ id: 1, t: 'residential', w: 6, p: [0, 0, 400, 0] }, { id: 2, t: 'track', w: 2.5, p: [2600, 3800, 2600, 3500] }],
  buildings: [{ id: 5, h: 5, p: [40, 8, 120, 8, 120, 30, 40, 30] }],
  coast: [{ p: [-3000, -2000, -3000, 4000] }],
};
test('scatter avoids roads and buildings', () => {
  const s = scatter(d, 7);
  assert.ok(s.trees.length > 5);
  for (const [x, z] of [...s.trees, ...s.palms, ...s.musamus]) {
    for (const r of d.roads) assert.ok(distToPolyline(x, z, r.p) > r.w / 2 + 1);
    assert.ok(!pointInPolygon(x, z, d.buildings[0].p));
  }
});
test('scatter deterministic', () => { const { free: _a, ...a } = scatter(d, 7), { free: _b, ...b } = scatter(d, 7); assert.deepEqual(a, b); });
test('palms only near coast', () => {
  const dc = { ...d, roads: [...d.roads, { id: 3, t: 'residential', w: 6, p: [-2950, 0, -2950, 400] }] };
  const s = scatter(dc, 3);
  assert.ok(s.palms.length > 0);
  for (const [x] of s.palms) assert.ok(x < -2800);
});
test('musamus near tracks', () => assert.ok(scatter(d, 7).musamus.length > 0));
