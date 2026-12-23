import { test } from 'node:test'; import assert from 'node:assert/strict';
import { register } from 'node:module';
// 'three' di browser dipetakan lewat importmap; di node arahkan ke berkas vendor yang sama.
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : n(s, c);`));
const { tileNoise } = await import('../src/surface.js');
const { bodyParts, wheelParts, PICKUP } = await import('../src/vehicles.js');
test('tileNoise stays in 0..1 and wraps smoothly at the edges', () => {
  const S = 64, n = tileNoise(S, 4, 3, 1);
  let inner = 0; for (let y = 0; y < S; y++) for (let x = 1; x < S; x++) inner = Math.max(inner, Math.abs(n[y * S + x] - n[y * S + x - 1]));
  for (let y = 0; y < S; y++) assert.ok(Math.abs(n[y * S] - n[y * S + S - 1]) <= inner * 1.5);
  assert.ok(n.every((v) => v >= 0 && v <= 1));
});
test('vehicle body: finite, symmetric, within its length and width', () => {
  for (const { geo } of bodyParts(PICKUP, 0xffffff).parts) assert.ok([...geo.attributes.position.array, ...geo.attributes.normal.array].every(Number.isFinite));
  const g = bodyParts(PICKUP, 0xffffff).parts[0].geo; g.computeBoundingBox(); const b = g.boundingBox;
  assert.ok(Math.abs(b.min.x + b.max.x) < 0.02 && b.max.x <= PICKUP.W / 2 + 0.01 && b.max.z - b.min.z <= PICKUP.L + 0.05);
  assert.equal(wheelParts(0.4, 0.2, 1).length, 10);
});
