import { test } from 'node:test'; import assert from 'node:assert/strict';
import { pickHiddenSpots } from '../src/hunt.js';
import { mulberry32 } from '../src/geometry.js';
const grid = []; for (let x = 0; x < 3000; x += 50) for (let z = 0; z < 3000; z += 50) grid.push([x, z]);
test('picks n spots spaced at least minGap apart', () => {
  const s = pickHiddenSpots(grid, 20, 400, mulberry32(9));
  assert.equal(s.length, 20);
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) assert.ok(Math.hypot(s[i][0] - s[j][0], s[i][1] - s[j][1]) >= 400);
});
test('same seed gives the same spots (saves rely on ids)', () => {
  assert.deepEqual(pickHiddenSpots(grid, 20, 400, mulberry32(9)), pickHiddenSpots(grid, 20, 400, mulberry32(9)));
});
test('returns fewer when space runs out', () => {
  assert.ok(pickHiddenSpots([[0, 0], [10, 0], [500, 0]], 5, 400, mulberry32(1)).length === 2);
});
