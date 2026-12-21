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
test('say waits for voices that load late (Chrome) and speaks', async () => {
  const { createAudio } = await import('../src/audio.js');
  const spoken = [];
  const ss = Object.assign(new EventTarget(), { list: [], getVoices() { return this.list; }, cancel() {}, speak(u) { spoken.push(u.text); u.onend(); } });
  globalThis.speechSynthesis = ss;
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  try {
    const a = createAudio();
    setTimeout(() => { ss.list = [{ lang: 'id-ID', name: 'Google Bahasa Indonesia' }]; ss.dispatchEvent(new Event('voiceschanged')); }, 50);
    await a.say('Selamat datang');
    assert.deepEqual(spoken, ['Selamat datang']);
  } finally { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; }
});
