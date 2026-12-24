import { test } from 'node:test'; import assert from 'node:assert/strict';
import { PLACES, subject, addPhoto, PHOTO_PAY, ALBUM_BONUS } from '../src/album.js';
import { loadSave } from '../src/save.js';
const P = PLACES.find((p) => p.id === 'kapsul'), at = (dx, dz, fx, fz, half = 0.5) => ({ x: P.x + dx, z: P.z + dz, fx, fz, half });
const from = (o) => loadSave({ getItem: () => JSON.stringify(o) });

test('a landmark counts only when it is close enough and inside the frame', () => {
  assert.equal(subject(at(0, 60, 0, -1))?.id, 'kapsul');
  assert.equal(subject(at(0, 60, 0, 1)), null, 'membelakangi');
  assert.equal(subject(at(0, 60, 1, 0)), null, 'di samping');
  assert.equal(subject(at(0, P.range + 5, 0, -1)), null, 'terlalu jauh');
});
test('narrow portrait frame needs better aim than a wide one', () => {
  const a = 0.35, c = [Math.sin(a), -Math.cos(a)];
  assert.equal(subject(at(0, 60, ...c, 0.6))?.id, 'kapsul'); assert.equal(subject(at(0, 60, ...c, 0.25)), null);
});
test('each place pays once; the bonus comes with the last one', () => {
  const s = from({}), ids = PLACES.map((p) => p.id);
  assert.deepEqual(addPhoto(s, ids[0]), { money: PHOTO_PAY, full: false }); assert.equal(addPhoto(s, ids[0]), null); assert.equal(s.money, PHOTO_PAY);
  for (const id of ids.slice(1, -1)) assert.equal(addPhoto(s, id).full, false);
  assert.deepEqual(addPhoto(s, ids.at(-1)), { money: PHOTO_PAY + ALBUM_BONUS, full: true });
  assert.equal(s.money, PHOTO_PAY * ids.length + ALBUM_BONUS);
});
test('tampered album entries are dropped and the default list is not shared', () => {
  assert.deepEqual(from({ album: ['masjid', 'masjid', 'monas', 5] }).album, ['masjid']); assert.deepEqual(from({ album: 'x' }).album, []);
  const a = from({}); a.album.push('x'); assert.deepEqual(from({}).album, []);
});
