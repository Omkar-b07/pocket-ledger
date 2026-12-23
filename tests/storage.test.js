// Storage + lock flow against an in-memory stand-in for chrome.storage.
import test from 'node:test';
import assert from 'node:assert/strict';

function area(name, listeners) {
  const m = {};
  return {
    dump: () => m,
    async get(k) {
      const keys = k == null ? Object.keys(m) : Array.isArray(k) ? k : [k];
      return Object.fromEntries(keys.filter((x) => x in m).map((x) => [x, structuredClone(m[x])]));
    },
    async set(o) {
      const ch = {};
      for (const [k, v] of Object.entries(o)) { ch[k] = { oldValue: m[k], newValue: structuredClone(v) }; m[k] = structuredClone(v); }
      listeners.forEach((f) => f(ch, name));
    },
    async remove(k) { for (const x of [k].flat()) delete m[x]; },
    async clear() { for (const x of Object.keys(m)) delete m[x]; },
  };
}
const listeners = [];
globalThis.chrome = {
  storage: { local: area('local', listeners), session: area('session', listeners), onChanged: { addListener: (f) => listeners.push(f) } },
};

const store = await import('../lib/storage.js');
const entry = { id: 'e1', type: 'expense', amount: 4200, category: 'food', reason: 'secret dinner', date: '2026-12-23', createdAt: 1 };

test('starts empty and unencrypted', async () => {
  const r = await store.load();
  assert.equal(r.locked, false);
  assert.deepEqual(r.data.entries, []);
  assert.equal(store.isEncrypted(), false);
});

test('plain save and reload', async () => {
  const { data } = await store.load();
  data.entries.push(entry);
  await store.save(data);
  const again = await store.load();
  assert.equal(again.data.entries[0].reason, 'secret dinner');
});

test('setting a passcode encrypts what is on disk', async () => {
  const { data } = await store.load();
  await store.setPasscode(data, 'hunter22');
  const raw = JSON.stringify(chrome.storage.local.dump());
  assert.ok(!raw.includes('secret dinner'), 'plaintext must not be stored');
  assert.ok(chrome.storage.local.dump().pl_data.enc);
  assert.equal(store.isEncrypted(), true);
});

test('locking requires the passcode again', async () => {
  await store.lockNow();
  const r = await store.load();
  assert.equal(r.locked, true);
  await assert.rejects(store.unlock('wrong'), { name: 'WrongPasscodeError' });
  const data = await store.unlock('hunter22');
  assert.equal(data.entries[0].reason, 'secret dinner');
});

test('unlocked key is reused until auto-lock', async () => {
  const r = await store.load();
  assert.equal(r.locked, false, 'still unlocked within the auto-lock window');
  await store.setAutoLock(0);
  const r2 = await store.load();
  assert.equal(r2.locked, true, 'auto-lock 0 never keeps the key');
  await store.unlock('hunter22');
  await store.setAutoLock(5);
});

test('changing and removing the passcode', async () => {
  const data = await store.unlock('hunter22');
  await assert.rejects(store.changePasscode('nope', 'newpass1', data), { name: 'WrongPasscodeError' });
  await store.changePasscode('hunter22', 'newpass1', data);
  await store.lockNow();
  await assert.rejects(store.unlock('hunter22'));
  const d2 = await store.unlock('newpass1');
  await store.removePasscode('newpass1', d2);
  assert.equal(store.isEncrypted(), false);
  assert.ok(JSON.stringify(chrome.storage.local.dump()).includes('secret dinner'));
});

test('repeated wrong passcodes are throttled', async () => {
  const { data } = await store.load();
  await store.setPasscode(data, 'abcd');
  await store.lockNow();
  await chrome.storage.session.remove('pl_fail');
  for (let i = 0; i < 5; i++) await assert.rejects(store.unlock(`bad${i}`), { name: 'WrongPasscodeError' });
  await assert.rejects(store.unlock('abcd'), { name: 'LockoutError' });
});

test('wipe removes everything', async () => {
  await store.wipeAll();
  assert.deepEqual(chrome.storage.local.dump(), {});
  const r = await store.load();
  assert.equal(r.locked, false);
  assert.deepEqual(r.data.entries, []);
});
