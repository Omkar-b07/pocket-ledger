import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveKey, encryptJSON, decryptJSON, randomB64, exportKeyB64, importKeyB64, bytesToB64, b64ToBytes } from '../lib/crypto.js';

const FAST = 1000; // fewer iterations keeps the tests quick; the app uses 600,000

test('round trip with the right passcode', async () => {
  const salt = randomB64(16);
  const key = await deriveKey('correct horse', salt, FAST);
  const payload = await encryptJSON(key, { entries: [{ amount: 1 }], note: 'héllo' });
  assert.ok(!payload.ct.includes('héllo'));
  const again = await deriveKey('correct horse', salt, FAST);
  assert.deepEqual(await decryptJSON(again, payload), { entries: [{ amount: 1 }], note: 'héllo' });
});

test('wrong passcode fails', async () => {
  const salt = randomB64(16);
  const payload = await encryptJSON(await deriveKey('right', salt, FAST), { a: 1 });
  await assert.rejects(decryptJSON(await deriveKey('wrong', salt, FAST), payload));
});

test('tampering is detected', async () => {
  const salt = randomB64(16);
  const key = await deriveKey('pw', salt, FAST);
  const payload = await encryptJSON(key, { a: 1 });
  const bytes = b64ToBytes(payload.ct);
  bytes[0] ^= 1;
  await assert.rejects(decryptJSON(key, { ...payload, ct: bytesToB64(bytes) }));
});

test('each encryption uses a fresh IV', async () => {
  const key = await deriveKey('pw', randomB64(16), FAST);
  const a = await encryptJSON(key, { a: 1 });
  const b = await encryptJSON(key, { a: 1 });
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
});

test('exported key can be re-imported', async () => {
  const key = await deriveKey('pw', randomB64(16), FAST);
  const payload = await encryptJSON(key, { x: 'y' });
  const copy = await importKeyB64(await exportKeyB64(key));
  assert.deepEqual(await decryptJSON(copy, payload), { x: 'y' });
});
