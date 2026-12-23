import { test } from 'node:test'; import assert from 'node:assert/strict';
import { lanePoint, yields } from '../src/lane.js';
const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
test('heading north, left lane is west', () => assert.ok(close(lanePoint(0, 0, 0, -10, 0.5, 2), [-2, -5])));
test('heading east, left lane is north (-z)', () => assert.ok(close(lanePoint(0, 0, 10, 0, 0, 2), [0, -2])));
test('zero-length segment does not produce NaN', () => assert.ok(lanePoint(1, 1, 1, 1, 0.5, 2).every(Number.isFinite)));

test('vehicles queue behind each other but never wait for one another forever', () => {
  const at = (x, z, h) => ({ x, z, h }), N = 0, E = -Math.PI / 2, S = Math.PI;
  assert.ok(yields(at(0, 0, N), at(0, -8, N), false));                       // ikut antre di belakang yang searah
  assert.ok(!yields(at(0, 0, N), at(1, -8, S), true));                       // berpapasan di lajur lain
  const a = at(0, 2, N), b = at(-2, 0, E);                                  // saling melihat di persilangan
  assert.deepEqual([yields(a, b, true), yields(b, a, false)], [true, false]);
  const c = at(0, 0, 0.4), d = at(2, -1, -0.4);                              // dua jalan menyatu
  assert.ok(!(yields(c, d, true) && yields(d, c, false)));
});
