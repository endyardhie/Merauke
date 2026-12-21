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
test('typing in a text box sends no game keys (letters like p, e, h stay in the chat)', () => {
  const root = new EventTarget(), inp = createInput(root), got = [];
  for (const a of ['pause', 'interact', 'horn']) inp.on(a, () => got.push(a));
  const key = (code, type = 'text') => { const e = new Event('keydown'); e.code = code; e.preventDefault = () => { e.prevented = true; }; Object.defineProperty(e, 'target', { value: { tagName: 'INPUT', type } }); root.dispatchEvent(e); return e; };
  const p = key('KeyP'); key('KeyE'); key('KeyH'); key('ArrowUp');
  inp.update(0.1);
  assert.deepEqual(got, []); assert.equal(p.prevented, undefined); assert.equal(inp.state.throttle, 0);
  key('KeyP', 'range'); assert.deepEqual(got, ['pause']); // slider volume: P tetap menjeda
});
test('chat module filters rude words and links, trims and caps length', async () => {
  const { cleanMessage, cleanName } = await import('../src/chat-filter.js');
  assert.equal(cleanMessage('  halo   pace  '), 'halo pace');
  assert.equal(cleanMessage('dasar Anjing kau'), 'dasar ****** kau');
  assert.equal(cleanMessage('cek https://spam.example/x ya'), 'cek [link] ya');
  assert.equal(cleanMessage('a'.repeat(300)).length, 200);
  assert.equal(cleanMessage('   '), '');
  assert.equal(cleanName('  Pace   Endy <b> '), 'Pace Endy b');
  assert.equal(cleanName(''), '');
  assert.equal(cleanName('x'.repeat(40)).length, 20);
});
