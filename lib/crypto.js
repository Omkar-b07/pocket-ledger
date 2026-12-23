// Passcode-based encryption with the Web Crypto API.
// PBKDF2-SHA256 (600,000 iterations) derives an AES-256-GCM key from the passcode.

const te = new TextEncoder();
const td = new TextDecoder();
const AAD = te.encode('pocket-ledger:v1');

export const KDF_ITERATIONS = 600000;

export function bytesToB64(bytes) {
  const b = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function b64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function randomB64(n = 16) {
  return bytesToB64(crypto.getRandomValues(new Uint8Array(n)));
}

export async function deriveKey(passcode, saltB64, iterations = KDF_ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', te.encode(String(passcode).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: b64ToBytes(saltB64), iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    true, // extractable so the unlocked key can be kept in in-memory session storage until auto-lock
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJSON(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, te.encode(JSON.stringify(value)));
  return { iv: bytesToB64(iv), ct: bytesToB64(ct) };
}

/** Throws if the key is wrong or the data was tampered with (GCM authentication). */
export async function decryptJSON(key, { iv, ct }) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(iv), additionalData: AAD }, key, b64ToBytes(ct));
  return JSON.parse(td.decode(pt));
}

export async function exportKeyB64(key) {
  return bytesToB64(await crypto.subtle.exportKey('raw', key));
}

export async function importKeyB64(b64) {
  return crypto.subtle.importKey('raw', b64ToBytes(b64), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}
