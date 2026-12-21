import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createInput } from '../src/input.js';
test('while paused only pause fires; driving keys ignored', () => {
  const inp = createInput(new EventTarget()), got = [];
  for (const a of ['interact', 'reset', 'pause', 'horn']) inp.on(a, () => got.push(a));
  inp.paused = true;
  inp.press('interact', true); inp.press('reset', true); inp.press('horn', true); inp.press('up', true); inp.press('pause', true);
  inp.update(0.1);
  assert.deepEqual(got, ['pause']);
  assert.equal(inp.state.throttle, 0);
});
test('blur releases the horn and held keys', () => {
  const root = new EventTarget(), inp = createInput(root), horn = [];
  inp.on('horn', (on) => horn.push(on));
  inp.press('horn', true); inp.press('up', true);
  root.dispatchEvent(new Event('blur')); inp.update(0.1);
  assert.deepEqual(horn, [true, false]);
  assert.equal(inp.state.throttle, 0);
});
