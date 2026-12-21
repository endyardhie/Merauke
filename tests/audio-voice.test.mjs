import { test } from 'node:test'; import assert from 'node:assert/strict';
import { pickVoice } from '../src/audio.js';
test('prefers id-ID Google voice', () => {
  const v = pickVoice([{ lang: 'en-US', name: 'Google US English' }, { lang: 'id-ID', name: 'Microsoft Andika' }, { lang: 'id-ID', name: 'Google Bahasa Indonesia' }]);
  assert.equal(v.name, 'Google Bahasa Indonesia');
});
test('empty list gives null', () => assert.equal(pickVoice([]), null));
test('english only gives null', () => assert.equal(pickVoice([{ lang: 'en-US', name: 'Alex' }]), null));
test('accepts in-ID and id_ID', () => { assert.equal(pickVoice([{ lang: 'in-ID', name: 'x' }]).name, 'x'); assert.equal(pickVoice([{ lang: 'id_ID', name: 'y' }]).name, 'y'); });
test('undefined list gives null', () => assert.equal(pickVoice(undefined), null));
