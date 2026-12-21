import { test } from 'node:test'; import assert from 'node:assert/strict';
import { lanePoint } from '../src/lane.js';
const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
test('heading north, left lane is west', () => assert.ok(close(lanePoint(0, 0, 0, -10, 0.5, 2), [-2, -5])));
test('heading east, left lane is north (-z)', () => assert.ok(close(lanePoint(0, 0, 10, 0, 0, 2), [0, -2])));
test('zero-length segment does not produce NaN', () => assert.ok(lanePoint(1, 1, 1, 1, 0.5, 2).every(Number.isFinite)));
