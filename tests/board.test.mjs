import { test } from 'node:test'; import assert from 'node:assert/strict';
import { topTen, shouldReport } from '../src/board.js';
test('topTen sorts by score desc, numbers ranks, marks me, cleans names', () => {
  const data = {};
  for (let i = 0; i < 14; i++) data['u' + i] = { name: 'P' + i, score: i * 1000, ts: 1 };
  data.u3.name = 'Anjing <b>';
  const rows = topTen(data, 'u13');
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.slice(0, 2).map((r) => [r.rank, r.name, r.score, r.me]), [[1, 'P13', 13000, true], [2, 'P12', 12000, false]]);
  assert.equal(rows[9].score, 4000);
  assert.equal(topTen({ a: { name: 'Anjing <b>', score: 5, ts: 1 } }, 'x')[0].name, '****** b');
});
test('topTen ignores broken entries and handles empty data', () => {
  assert.deepEqual(topTen(null, 'x'), []);
  assert.equal(topTen({ a: { name: 'A', score: 'banyak' }, b: { name: 'B', score: 10 } }, 'x').length, 1);
});
test('shouldReport: only when joined, score grew, and 15 s since last send', () => {
  assert.equal(shouldReport({ joined: false, score: 5000, sent: 0, now: 99e3, lastAt: 0 }), false);
  assert.equal(shouldReport({ joined: true, score: 5000, sent: 5000, now: 99e3, lastAt: 0 }), false);
  assert.equal(shouldReport({ joined: true, score: 6000, sent: 5000, now: 10e3, lastAt: 0 }), false);
  assert.equal(shouldReport({ joined: true, score: 6000, sent: 5000, now: 16e3, lastAt: 0 }), true);
});
