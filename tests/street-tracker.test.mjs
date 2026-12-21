import { test } from 'node:test'; import assert from 'node:assert/strict';
import { StreetTracker } from '../src/street-tracker.js';
test('tracker shows after hold', () => { const t = new StreetTracker(0.7); assert.equal(t.update('Jl. A', 0), null); assert.equal(t.update('Jl. A', 0.8), 'Jl. A'); assert.equal(t.update('Jl. A', 2), null); });
test('tracker ignores flicker', () => { const t = new StreetTracker(0.7); t.update('A', 0); t.update('A', 0.8); assert.equal(t.update('B', 1.0), null); assert.equal(t.update('A', 1.3), null); assert.equal(t.update('A', 3), null); });
test('tracker null does not reset', () => { const t = new StreetTracker(0.7); t.update('C', 2); assert.equal(t.update(null, 2.5), null); assert.equal(t.update('C', 2.8), 'C'); });
