import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { checkPlace, MAPS_RE } from '../src/suggest.js';
const GOOD = ['https://maps.app.goo.gl/AbC123xyz', 'https://goo.gl/maps/AbC123', 'https://www.google.com/maps/place/Toko/@-8.49,140.39,17z?entry=ttu', 'https://maps.google.com/?q=-8.4917,140.3924', 'https://www.google.co.id/maps/@-8.49,140.4,15z'];
const BAD = ['', 'maps', 'http://maps.app.goo.gl/x', 'https://evil.com/maps.app.goo.gl/x', 'https://maps.app.goo.gl.evil.com/x', 'https://www.google.com/search?q=x', 'https://google.com.evil.com/maps', 'javascript:alert(1)'];

test('accepts Google Maps links only, trimmed, with a tidy name', () => {
  for (const link of GOOD) assert.deepEqual(checkPlace('  Toko   Sinar & Jaya ', ` ${link} `), { name: 'Toko Sinar & Jaya', link });
  for (const link of BAD) assert.equal(checkPlace('Toko Sinar', link).field, 'link', link);
});
test('finds the link inside text shared from the Google Maps app', () => {
  assert.equal(checkPlace('Toko', 'Toko Sinar Jaya\nJl. Raya Mandala\nhttps://maps.app.goo.gl/AbC123xyz').link, 'https://maps.app.goo.gl/AbC123xyz');
  assert.equal(checkPlace('Toko', 'Toko Sinar Jayahttps://maps.app.goo.gl/AbC123xyz').link, 'https://maps.app.goo.gl/AbC123xyz'); // kotak isian menghapus baris baru
});
test('name must be 3 to 80 characters', () => {
  assert.equal(checkPlace(' a ', GOOD[0]).field, 'name'); assert.equal(checkPlace(undefined, GOOD[0]).field, 'name');
  assert.equal(checkPlace('x'.repeat(200), GOOD[0]).name.length, 80);
});
test('database rules accept and reject the same links as the form', () => {
  const rule = JSON.parse(readFileSync(new URL('../firebase-rules.json', import.meta.url))).rules.tempat.items.$id.link['.validate'];
  assert.ok(rule.includes(`matches(/${MAPS_RE.source}/)`), rule);
});
