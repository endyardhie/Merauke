import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createAnnouncer, spokenStreet } from '../src/announcer.js';
const places = [{ x: 0, z: 0, r: 100, text: 'Selamat datang di Pantai Lampu Satu' }];
test('spokenStreet expands Jl. and skips non-names', () => {
  assert.equal(spokenStreet('Jl. Parakomando'), 'Jalan Parakomando');
  assert.equal(spokenStreet('dekat Jl. Mandala'), null);
  assert.equal(spokenStreet('Di luar jalan'), null);
  assert.equal(spokenStreet('Jalan tanpa nama'), null);
});
test('announces a new street once, with a gap between announcements', () => {
  const a = createAnnouncer([], { gap: 5 });
  assert.equal(a.update(0, 1000, 1000, 'Jl. Parakomando'), 'Jalan Parakomando');
  assert.equal(a.update(1, 1000, 1000, 'Jl. Parakomando'), null);
  assert.equal(a.update(2, 1000, 1000, 'Jl. Mandala'), null);        // terlalu cepat
  assert.equal(a.update(6, 1000, 1000, 'Jl. Mandala'), 'Jalan Mandala'); // menyusul setelah jeda
  assert.equal(a.update(20, 1000, 1000, 'Jl. Mandala'), null);
});
test('welcomes on entering a place, not again until leaving 1.5× radius', () => {
  const a = createAnnouncer(places, { gap: 5 });
  assert.equal(a.update(0, 500, 0, null), null);
  assert.equal(a.update(10, 50, 0, null), 'Selamat datang di Pantai Lampu Satu');
  assert.equal(a.update(30, 120, 0, null), null);   // masih dalam 1,5r
  assert.equal(a.update(40, 50, 0, null), null);
  assert.equal(a.update(50, 200, 0, null), null);   // keluar
  assert.equal(a.update(60, 50, 0, null), 'Selamat datang di Pantai Lampu Satu');
});
test('place welcome wins over a street change at the same moment', () => {
  const a = createAnnouncer(places, { gap: 5 });
  assert.equal(a.update(0, 10, 0, 'Jl. Lampu Satu'), 'Selamat datang di Pantai Lampu Satu');
});
