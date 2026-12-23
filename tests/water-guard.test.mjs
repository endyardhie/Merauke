import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createWaterGuard } from '../src/water-guard.js';
import { CarPhysics } from '../src/car-physics.js';
import { RoadNet } from '../src/roads.js';

const river = { p: [-100, -100, 100, -100, 100, 0, -100, 0], river: 1 };
const net = new RoadNet([{ t: 'service', w: 4, ow: 0, n: null, p: [50, 20, 50, -60] }]);
const drive = (x, water = [river], decks = []) => {
  const car = new CarPhysics(x, 10, 0), keepDry = createWaterGuard({ water }, net, decks); // menghadap −z = ke sungai
  for (let i = 0; i < 240; i++) car.step(1 / 60, { throttle: 1, brake: 0, steer: 0, handbrake: 0 }, false, keepDry);
  return car;
};
test('the car stops at the river bank but can drive out on a pier, a deck, or a pond', () => {
  const bank = drive(0);
  assert.ok(bank.z >= -0.5 && bank.z < 3 && bank.speed < 3, `${bank.z} ${bank.speed}`);
  assert.ok(drive(50).z < -20);
  assert.ok(drive(0, [river], [[-10, -90, 10, -90, 10, 1, -10, 1]]).z < -20);
  assert.ok(drive(0, [{ p: river.p }]).z < -20);
});
test('the car can always reverse away from the bank', () => {
  const car = drive(0), keepDry = createWaterGuard({ water: [river] }, net);
  for (let i = 0; i < 180; i++) car.step(1 / 60, { throttle: 0, brake: 1, steer: 0, handbrake: 0 }, false, keepDry);
  assert.ok(car.z > 5);
});
