// Persistence in chrome.storage.local, with optional passcode encryption.
//
// Keys in chrome.storage.local (on this device, in this browser profile only):
//   pl_meta  { encrypted, salt?, iterations?, kdf?, autoLockMinutes, stamp }
//   pl_data  { rev, enc:false, data } or { rev, enc:true, iv, ct }
// Keys in chrome.storage.session (memory only, cleared when the browser closes,
// not readable by web pages or content scripts):
//   pl_key   { key, expiresAt|null }   the unlocked key, until auto-lock
//   pl_fail  { count, until }          wrong-passcode throttling
import { deriveKey, encryptJSON, decryptJSON, randomB64, exportKeyB64, importKeyB64, KDF_ITERATIONS } from './crypto.js';
import { defaultData, migrate } from './model.js';

const K_DATA = 'pl_data';
const K_META = 'pl_meta';
const K_KEY = 'pl_key';
const K_FAIL = 'pl_fail';

const local = () => chrome.storage.local;
const session = () => chrome.storage.session;

let key = null;
let meta = { encrypted: false, autoLockMinutes: 5 };
const ownRevs = new Set();
const ownStamps = new Set();

export class LockoutError extends Error {
  constructor(seconds) {
    super(`Locked out for ${seconds}s`);
    this.name = 'LockoutError';
    this.seconds = seconds;
  }
}

export class WrongPasscodeError extends Error {
  constructor() {
    super('Wrong passcode');
    this.name = 'WrongPasscodeError';
  }
}

export const isEncrypted = () => !!meta.encrypted;
export const autoLockMinutes = () => (Number.isFinite(meta.autoLockMinutes) ? meta.autoLockMinutes : 5);

async function readMeta() {
  const r = await local().get(K_META);
  meta = { encrypted: false, autoLockMinutes: 5, ...(r[K_META] || {}) };
  return meta;
}

async function readRecord() {
  return (await local().get(K_DATA))[K_DATA] || null;
}

async function writeMeta(next, extra = {}) {
  const stamp = randomB64(9);
  ownStamps.add(stamp);
  meta = { ...next, stamp };
  await local().set({ [K_META]: meta, ...extra });
}

async function decodeWith(k, record) {
  if (!record) return defaultData();
  if (record.enc) return migrate(await decryptJSON(k, record));
  return migrate(record.data);
}

async function rememberKey() {
  const minutes = autoLockMinutes();
  if (!key || !meta.encrypted || minutes === 0) {
    await session().remove(K_KEY);
    return;
  }
  const expiresAt = minutes < 0 ? null : Date.now() + minutes * 60000;
  await session().set({ [K_KEY]: { key: await exportKeyB64(key), expiresAt } });
}

/** Extend the auto-lock window after activity. */
export async function touch() {
  if (key && meta.encrypted) await rememberKey();
}

/** @returns {{locked:true} | {locked:false, data:object}} */
export async function load() {
  await readMeta();
  const record = await readRecord();
  if (!meta.encrypted) return { locked: false, data: await decodeWith(null, record) };

  const s = (await session().get(K_KEY))[K_KEY];
  if (s && (s.expiresAt === null || s.expiresAt > Date.now())) {
    try {
      const k = await importKeyB64(s.key);
      const data = await decodeWith(k, record);
      key = k;
      await rememberKey();
      return { locked: false, data };
    } catch {
      await session().remove(K_KEY);
    }
  }
  key = null;
  return { locked: true };
}

async function tryPasscode(passcode) {
  const f = (await session().get(K_FAIL))[K_FAIL] || { count: 0, until: 0 };
  if (f.until > Date.now()) throw new LockoutError(Math.ceil((f.until - Date.now()) / 1000));
  const candidate = await deriveKey(passcode, meta.salt, meta.iterations || KDF_ITERATIONS);
  const record = await readRecord();
  try {
    const data = await decodeWith(candidate, record);
    await session().remove(K_FAIL);
    return { candidate, data };
  } catch {
    const count = f.count + 1;
    const until = count >= 5 ? Date.now() + Math.min(15 * 60000, 30000 * 2 ** (count - 5)) : 0;
    await session().set({ [K_FAIL]: { count, until } });
    throw new WrongPasscodeError();
  }
}

export async function unlock(passcode) {
  await readMeta();
  if (!meta.encrypted) return (await load()).data;
  const { candidate, data } = await tryPasscode(passcode);
  key = candidate;
  await rememberKey();
  return data;
}

function nextRev() {
  const rev = `${Date.now()}-${randomB64(6)}`;
  ownRevs.add(rev);
  return rev;
}

async function encode(data) {
  const rev = nextRev();
  if (meta.encrypted) return { rev, enc: true, ...(await encryptJSON(key, data)) };
  return { rev, enc: false, data };
}

export async function save(data) {
  if (meta.encrypted && !key) throw new Error('Locked');
  await local().set({ [K_DATA]: await encode(data) });
  if (meta.encrypted) rememberKey();
}

export async function setPasscode(data, passcode) {
  const salt = randomB64(16);
  key = await deriveKey(passcode, salt, KDF_ITERATIONS);
  const next = { ...meta, encrypted: true, salt, iterations: KDF_ITERATIONS, kdf: 'PBKDF2-SHA256/AES-256-GCM' };
  const rev = nextRev();
  const record = { rev, enc: true, ...(await encryptJSON(key, data)) };
  await writeMeta(next, { [K_DATA]: record }); // one write: metadata and ciphertext change together
  await rememberKey();
}

export async function changePasscode(current, next, data) {
  await tryPasscode(current);
  await setPasscode(data, next);
}

export async function removePasscode(current, data) {
  await tryPasscode(current);
  const { salt, iterations, kdf, ...rest } = meta;
  const rev = nextRev();
  key = null;
  await writeMeta({ ...rest, encrypted: false }, { [K_DATA]: { rev, enc: false, data } });
  await session().remove(K_KEY);
}

export async function setAutoLock(minutes) {
  await writeMeta({ ...meta, autoLockMinutes: minutes });
  await rememberKey();
}

export async function lockNow() {
  key = null;
  await session().remove(K_KEY);
}

export async function wipeAll() {
  key = null;
  await local().clear();
  await session().clear();
}

/**
 * Keep several open views (popup, full tab) in step.
 * onData(data) when another view saved; onReload() when lock settings changed elsewhere;
 * onLocked() when another view locked.
 */
export function onExternalChange({ onData, onReload, onLocked }) {
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area === 'local') {
      const m = changes[K_META];
      if (m && m.newValue?.stamp && !ownStamps.has(m.newValue.stamp)) return onReload();
      if (m && !m.newValue) return onReload(); // wiped
      const d = changes[K_DATA];
      if (d?.newValue && !ownRevs.has(d.newValue.rev)) {
        if (d.newValue.enc && !key) return;
        try {
          onData(await decodeWith(key, d.newValue));
        } catch {
          onReload();
        }
      }
    } else if (area === 'session') {
      const k = changes[K_KEY];
      if (k && !k.newValue && meta.encrypted && autoLockMinutes() !== 0 && key) {
        key = null;
        onLocked();
      }
    }
  });
}
