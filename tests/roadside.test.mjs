import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { powerLines, nameSigns, stalls } from '../src/roadside-plan.js';
import { scatter } from '../src/scatter.js';
import { distToPolyline } from '../src/geometry.js';

const roads = [{ t: 'residential', n: 'Jalan Biak', w: 6, p: [0, 0, 300, 0] }, { t: 'track', w: 3, p: [0, 50, 300, 50] }, { t: 'trunk', n: 'Jalan Brawijaya', w: 12, p: [0, -200, 0, 200] }];
const free = (x, z) => roads.every((r) => distToPolyline(x, z, r.p) > r.w / 2 + 1.5);

test('poles stand beside roads, never on them, and only neighbours are wired together', () => {
  const { poles, spans } = powerLines(roads, free);
  assert.ok(poles.length >= 10 && spans.length >= 8);
  for (const [x, z] of poles) assert.ok(free(x, z));
  for (const [a, b] of spans) assert.ok(Math.hypot(poles[a][0] - poles[b][0], poles[a][1] - poles[b][1]) < 75);
  assert.ok(!poles.some(([x, z]) => x > 20 && z > 45 && z < 56)); // tanpa tiang di jalan tanah
});
test('every named street gets a sign at its ends', () => {
  const s = nameSigns(roads, free); assert.deepEqual(new Set(s.map((q) => q.name)), new Set(['Jl. Biak', 'Jl. Brawijaya']));
  for (const q of s) assert.ok(free(q.x, q.z));
});
test('stalls keep their distance from each other', () => {
  const real = JSON.parse(readFileSync(new URL('../data/merauke.json', import.meta.url))), { free: clear } = scatter(real, 7), s = stalls(real.roads, (x, z) => clear(x, z, 3), 11);
  assert.ok(s.length > 60 && s.length < 400, String(s.length));
  const near = (x, z) => Math.min(...real.roads.map((r) => distToPolyline(x, z, r.p)));
  const away = s.filter((q) => near(q.x - Math.sin(q.h) * 2, q.z - Math.cos(q.h) * 2) >= near(q.x, q.z)); // di sudut simpang, jalan lain bisa lebih dekat
  assert.ok(away.length < s.length * 0.03, `membelakangi jalan: ${away.length}`);
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) assert.ok(Math.hypot(s[i].x - s[j].x, s[i].z - s[j].z) > 60);
});
