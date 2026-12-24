import { test } from 'node:test'; import assert from 'node:assert/strict';
import { loadSave, writeSave } from '../src/save.js';
const DEF = { money: 0, delivered: 0, starsSum: 0, time: 'pagi', muted: false, volume: 0.8, nokens: [], nokenRuns: 0, weather: 'otomatis', owned: [], vehicle: 'pikap', paint: 'perak', wheel: 'standar', album: [] };
test('save defaults on corrupt', () => { const s = { getItem: () => '{bad', setItem() {} }; assert.equal(loadSave(s).money, 0); });
test('save defaults when storage throws', () => { const s = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }; assert.equal(loadSave(s).time, 'pagi'); assert.doesNotThrow(() => writeSave({ money: 1 }, s)); });
test('save merges missing fields', () => { const s = { getItem: () => '{"money":500}' }; assert.deepEqual(loadSave(s), { ...DEF, money: 500 }); });
test('save defaults when storage missing', () => assert.deepEqual(loadSave(undefined), DEF));
test('save roundtrip', () => { const m = new Map(); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; writeSave({ ...DEF, money: 7 }, s); assert.equal(loadSave(s).money, 7); });
test('save ignores wrong types', () => { const s = { getItem: () => '{"money":"lots","time":"siang"}' }; const r = loadSave(s); assert.equal(r.money, 0); assert.equal(r.time, 'pagi'); });
test('save survives a throwing localStorage getter', () => {
  const d = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try { assert.deepEqual(loadSave(), DEF); assert.doesNotThrow(() => writeSave({ money: 1 })); }
  finally { if (d) Object.defineProperty(globalThis, 'localStorage', d); else delete globalThis.localStorage; }
});

test('save keeps found noken ids and rejects bad lists', () => {
  assert.deepEqual(loadSave({ getItem: () => '{"nokens":[0,3,7],"nokenRuns":2}' }).nokens, [0, 3, 7]);
  assert.deepEqual(loadSave({ getItem: () => '{"nokens":[1,"x"]}' }).nokens, []);
  assert.equal(loadSave({ getItem: () => '{"nokenRuns":-1}' }).nokenRuns, 0);
});
test('save default noken list is a fresh array each load', () => {
  const a = loadSave(undefined); a.nokens.push(5);
  assert.deepEqual(loadSave(undefined).nokens, []);
});
