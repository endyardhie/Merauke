import { test } from 'node:test'; import assert from 'node:assert/strict';
import { reward } from '../src/reward.js';
test('reward base', () => assert.deepEqual(reward(1000, 999, 0), { money: 9000, stars: 5 }));
test('reward fast bonus', () => assert.equal(reward(1000, 60, 0).money, 11500));
test('reward stars drop with hits', () => assert.equal(reward(1000, 999, 5).stars, 3));
test('reward stars floor at 1', () => assert.equal(reward(1000, 999, 50).stars, 1));
