import { test } from 'node:test'; import assert from 'node:assert/strict';
import { RoadNet } from '../src/roads.js';
// A(0,0)-B(100,0)-C(100,100); D(500,500)-E(600,500) terpisah
const net = new RoadNet([
  { id: 1, t: 'residential', n: 'Jl. Satu', w: 6, p: [0, 0, 100, 0, 100, 100] },
  { id: 2, t: 'residential', n: null, w: 6, p: [500, 500, 600, 500] },
]);
test('nearest on segment', () => { const n = net.nearest(50, 5); assert.ok(Math.abs(n.dist - 5) < 1e-6 && Math.abs(n.px - 50) < 1e-6 && n.road.n === 'Jl. Satu'); });
test('nearest null when far', () => assert.equal(net.nearest(300, 300), null));
test('route follows roads', () => { const r = net.route(0, 0, 100, 100); assert.deepEqual(r.at(-1), [100, 100]); assert.ok(r.some(([x, z]) => x === 100 && z === 0)); });
test('route to disconnected target ends at closest reachable', () => { const r = net.route(0, 0, 550, 500); assert.ok(r.length >= 2); assert.deepEqual(r.at(-1), [100, 100]); });
test('route on same segment is direct', () => { const r = net.route(10, 0, 60, 0); assert.deepEqual(r, [[10, 0], [60, 0]]); });
test('heading along +x segment points along it', () => { const h = net.nearest(50, 1).heading; const fx = -Math.sin(h), fz = -Math.cos(h); assert.ok(Math.abs(Math.abs(fx) - 1) < 1e-6 && Math.abs(fz) < 1e-6); });
test('nearest with filter skips other roads', () => { const n = net.nearest(550, 505, 3000, (r) => r.n === 'Jl. Satu'); assert.equal(n.road.n, 'Jl. Satu'); });
test('route starts on the main network even when an isolated road is nearer', () => {
  const r = net.route(600, 500, 0, 0);
  assert.ok(r[0][0] <= 100, JSON.stringify(r[0]));
  assert.deepEqual(r.at(-1), [0, 0]);
});
test('snap finds a road even 1.5 km away, on the main network, not a service road', () => {
  const n2 = new RoadNet([
    { id: 1, t: 'residential', n: 'Jl. Satu', w: 6, p: [0, 0, 100, 0] },
    { id: 2, t: 'service', n: null, w: 4, p: [1400, 0, 1450, 0] },
  ]);
  const n = n2.snap(1600, 0);
  assert.equal(n.road.n, 'Jl. Satu');
});
test('streetLabel: named road, near a named road, or none', () => {
  assert.equal(net.streetLabel(50, 2), 'Jl. Satu');
  const n2 = new RoadNet([
    { id: 1, t: 'residential', n: 'Jalan Raya Mandala', w: 6, p: [0, 0, 100, 0] },
    { id: 2, t: 'service', n: null, w: 4, p: [50, 60, 50, 120] },
    { id: 3, t: 'track', n: null, w: 3, p: [0, 900, 100, 900] },
  ]);
  assert.equal(n2.streetLabel(50, 2), 'Jl. Raya Mandala');
  assert.equal(n2.streetLabel(50, 100), 'dekat Jl. Raya Mandala');
  assert.equal(n2.streetLabel(50, 900), 'Jalan tanpa nama');
  assert.equal(n2.streetLabel(50, 600), 'Di luar jalan');
});
