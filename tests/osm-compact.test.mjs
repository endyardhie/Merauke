import { test } from 'node:test'; import assert from 'node:assert/strict';
import { roadWidth, buildingHeight, compact, tiles, seaFromCoast } from '../tools/osm-compact.mjs';
import { BOUNDS, unproject } from '../src/geo.js';

// helper: node at local x,z (meters)
const N = (id, x, z) => { const [lat, lon] = unproject(x, z); return { type: 'node', id, lat, lon }; };
const W = (id, nodes, tags) => ({ type: 'way', id, nodes, tags });

test('roadWidth', () => {
  assert.equal(roadWidth({ highway: 'primary' }), 12);
  assert.equal(roadWidth({ highway: 'residential', lanes: '3' }), 9.6);
  assert.equal(roadWidth({ highway: 'footway' }), null);
  assert.ok(Math.abs(roadWidth({ highway: 'primary_link' }) - 8.4) < 1e-9);
});

test('buildingHeight deterministic and tagged', () => {
  assert.equal(buildingHeight({ height: '12' }, 1, 50, false), 12);
  assert.equal(buildingHeight({ 'building:levels': '3' }, 1, 50, false), 10.5);
  assert.equal(buildingHeight({}, 42, 50, false), buildingHeight({}, 42, 50, false));
  const h = buildingHeight({}, 42, 50, false); assert.ok(h >= 3.5 && h <= 7);
  const r = buildingHeight({}, 42, 200, true); assert.ok(r >= 7 && r <= 10.5);
  assert.equal(buildingHeight({ building: 'mosque' }, 5, 50, false), 9);
});

test('compact keeps shared node identical', () => {
  const els = [N(1, 500, 500), N(2, 600, 500), N(3, 700, 520),
    W(10, [1, 2], { highway: 'residential' }), W(11, [2, 3], { highway: 'residential', name: 'Jalan X' })];
  const d = compact(els);
  assert.equal(d.roads.length, 2);
  const a = d.roads.find(r => r.id === 10).p, b = d.roads.find(r => r.id === 11).p;
  assert.deepEqual(a.slice(-2), b.slice(0, 2));
  assert.equal(d.roads.find(r => r.id === 11).n, 'Jalan X');
});

test('compact drops tiny buildings and buildings under masjid', () => {
  const sq = (id0, x, z, s) => [N(id0, x, z), N(id0 + 1, x + s, z), N(id0 + 2, x + s, z + s), N(id0 + 3, x, z + s)];
  const els = [...sq(100, 1000, 1000, 3), ...sq(200, -100, 95, 10), ...sq(300, 500, 500, 10),
    W(1, [100, 101, 102, 103, 100], { building: 'yes' }),
    W(2, [200, 201, 202, 203, 200], { building: 'yes' }),
    W(3, [300, 301, 302, 303, 300], { building: 'yes' })];
  const d = compact(els);
  assert.equal(d.buildings.length, 1);
  assert.equal(d.buildings[0].id, 3);
  assert.equal(d.buildings[0].p.length, 8); // closing point removed
});

test('tiles cover bounds with 12 tiles', () => {
  const t = tiles(BOUNDS);
  assert.equal(t.length, 12);
  for (const b of t) assert.ok(b.s < b.n && b.w < b.e);
});

test('seaFromCoast puts sea on the right of the coastline', () => {
  // coastline heading south (+z) along x=0: right side = west (x<0)
  const box = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
  const polys = seaFromCoast([[0, -300, 0, 300]], box);
  assert.equal(polys.length, 1);
  const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  assert.ok(inside(-150, 0, polys[0]));
  assert.ok(!inside(150, 0, polys[0]));
});

test('tugu libra from named node, else roundabout nearest masjid', () => {
  const d1 = compact([{ ...N(1, -40, 110), tags: { name: 'Tugu Libra' } }]);
  assert.deepEqual(d1.pois.tuguLibra.map(Math.round), [-40, 110]);
  const els = [N(1, -30, 100), N(2, -20, 100), N(3, -20, 110), N(4, -30, 110),
    W(9, [1, 2, 3, 4, 1], { highway: 'tertiary', junction: 'roundabout' })];
  assert.deepEqual(compact(els).pois.tuguLibra.map(Math.round), [-25, 105]);
});

test('service roads crossing a landmark area are dropped', () => {
  const els = [N(1, -120, 100), N(2, -70, 100), N(3, 500, 500), N(4, 600, 500),
    W(10, [1, 2], { highway: 'service' }), W(11, [3, 4], { highway: 'service' })];
  assert.deepEqual(compact(els).roads.map((r) => r.id), [11]);
});

test('a river whose bank is split into several ways becomes one clipped polygon', () => {
  const els = [N(1, -9000, -500), N(2, 9000, -500), N(3, 9000, -300), N(4, -9000, -300),
    W(10, [1, 2]), W(11, [4, 3]), W(12, [2, 3]), W(13, [4, 1]), // arah potongan sengaja campur aduk
    { type: 'relation', id: 20, tags: { type: 'multipolygon', natural: 'water', water: 'river' }, members: [10, 11, 12, 13].map((ref) => ({ type: 'way', ref, role: 'outer' })) }];
  const [river, ...rest] = compact(els).water;
  assert.equal(rest.length, 0);
  assert.equal(river.river, 1);
  const xs = river.p.filter((_, i) => i % 2 === 0), zs = river.p.filter((_, i) => i % 2);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [BOUNDS.minX - 600, BOUNDS.maxX + 600]);
  assert.deepEqual([Math.min(...zs), Math.max(...zs)].map(Math.round), [-500, -300]);
});
