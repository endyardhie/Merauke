import { test } from 'node:test'; import assert from 'node:assert/strict';
import { reward } from '../src/reward.js';
test('reward base', () => assert.deepEqual(reward(1000, 999, 0), { money: 9000, stars: 5 }));
test('reward fast bonus', () => assert.equal(reward(1000, 60, 0).money, 11500));
test('reward stars drop with hits', () => assert.equal(reward(1000, 999, 5).stars, 3));
test('reward stars floor at 1', () => assert.equal(reward(1000, 999, 50).stars, 1));

import { nokenDeadline, nokenReward } from '../src/reward.js';
test('noken deadline: 8 m/s pace plus 25 s grace, rounded to 5 s', () => {
  assert.equal(nokenDeadline(1000), 150);
  assert.equal(nokenDeadline(0), 25);
});
test('noken reward: intact & early pays more than late & damaged', () => {
  const good = nokenReward(1000, 60, 1), bad = nokenReward(1000, 2, 0.4);
  assert.ok(good.money > bad.money);
  assert.equal(good.stars, 5);
  assert.ok(bad.stars < good.stars);
  assert.equal(good.money % 500, 0);
});
test('noken reward: broken package still pays a little, stars floor 1', () => {
  const r = nokenReward(1000, 0, 0);
  assert.ok(r.money >= 2000); assert.equal(r.stars, 1);
});
