import { test } from 'node:test'; import assert from 'node:assert/strict';
import { project, unproject, LANDMARKS } from '../src/geo.js';
test('origin maps to 0,0', () => assert.deepEqual(project(-8.4932, 140.4018).map(v => Math.round(v) + 0), [0, 0]));
test('masjid', () => { const [x, z] = project(-8.4941042, 140.4009423); assert.ok(Math.abs(x + 94) < 3 && Math.abs(z - 100) < 3); });
test('mopah', () => { const [x, z] = project(-8.5185771, 140.414917); assert.ok(Math.abs(x - 1444) < 5 && Math.abs(z - 2805) < 5); });
test('north is -z', () => assert.ok(project(-8.48, 140.4018)[1] < 0));
test('roundtrip', () => { const [la, lo] = unproject(...project(-8.51, 140.38)); assert.ok(Math.abs(la + 8.51) < 1e-6 && Math.abs(lo - 140.38) < 1e-6); });
test('landmarks match projection', () => { const [x, z] = project(-8.5110648, 140.3777131); assert.ok(Math.abs(x - LANDMARKS.lampuSatu.x) < 5 && Math.abs(z - LANDMARKS.lampuSatu.z) < 5); });
