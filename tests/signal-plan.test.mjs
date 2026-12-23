import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { approaches, lightAt, stopDistance, CYCLE } from '../src/signal-plan.js';
import { SIGNALS } from '../src/geo.js';
import { RoadNet } from '../src/roads.js';

const road = (p, extra = {}) => ({ t: 'secondary', n: null, w: 10, ow: 0, p, ...extra });
const cross = () => new RoadNet([road([-100, 0, 0, 0]), road([0, 0, 100, 0]), road([0, -100, 0, 0], { ow: 1 }), road([0, 0, 0, 100], { ow: 1 })]);

test('every road entering a junction gets a stop point, but not the exit of a one-way road', () => {
  const a = approaches(cross(), { x: 0, z: 0, r: 15 });
  assert.deepEqual(a.map((p) => [p.x, p.z]).sort((p, q) => p[0] - q[0]), [[-15, 0], [0, -15], [15, 0]]);
  const south = a.find((p) => p.z === -15);
  assert.deepEqual([Math.abs(south.dx), south.dz], [0, 1]);
  assert.notEqual(south.group, a.find((p) => p.x === -15).group);           // arah melintang: fase lain
  assert.equal(a.find((p) => p.x === 15).group, a.find((p) => p.x === -15).group); // berhadapan: fase sama
});

test('crossing directions are never both allowed, and each direction gets green', () => {
  const seen = [new Set(), new Set()];
  for (let t = 0; t < CYCLE; t += 0.1) {
    const s = [lightAt(t, 0), lightAt(t, 1)];
    assert.ok(s.includes('red'), `t=${t}: ${s}`);
    s.forEach((c, i) => seen[i].add(c));
  }
  for (const s of seen) assert.deepEqual([...s].sort(), ['green', 'red', 'yellow']);
});

test('only vehicles before the line and heading into the junction have to stop', () => {
  const p = { x: 0, z: 15, dx: 0, dz: -1, w: 10 };
  assert.equal(stopDistance(p, -2.5, 30, 0, -1), 15);   // mendekat di lajur kiri
  assert.equal(stopDistance(p, -2.5, 10, 0, -1), null); // sudah lewat garis: jalan terus
  assert.equal(stopDistance(p, 2.5, 30, 0, 1), null);   // arah menjauh
  assert.equal(stopDistance(p, 40, 30, 0, -1), null);   // jalan lain
});

test('every signal sits on a real junction', () => {
  const net = new RoadNet(JSON.parse(readFileSync(new URL('../data/merauke.json', import.meta.url))).roads);
  for (const s of SIGNALS) {
    const a = approaches(net, s);
    assert.ok(a.length >= 3 && a.length <= 5, `${s.name}: ${a.length} arah`);
    assert.equal(new Set(a.map((p) => p.group)).size, 2, s.name);
  }
});
